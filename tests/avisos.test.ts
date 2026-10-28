import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createBackup } from '@/db/backup';
import { getAvisosConfig, setAvisoTime } from '@/db/settings';
import * as tickets from '@/db/tickets';
import type { TicketInput } from '@/db/types';
import {
  AVISOS_DAYS,
  oneAtATime,
  planAvisos,
  summarizeDays,
  type AvisoDay,
} from '@/lib/avisos';
import { createTestDb } from './sqlite';

const BASE: TicketInput = {
  last_name: 'Pérez',
  first_name: 'Juan',
  dni: '30123456',
  phone: '',
  nationality: 'Argentina',
  sex: 'M',
  departure_date: '2026-10-28',
  departure_time: '16:00',
  company: 'Flecha Bus',
  origin: 'Buenos Aires',
  destination: 'Jujuy',
  seat: '',
  price: 45000,
  notes: '',
};
const PAID = [{ amount: 45000, method: 'efectivo' as const, paid_on: '2026-10-20' }];
const SENA = [{ amount: 10000, method: 'efectivo' as const, paid_on: '2026-10-20' }];

/** Hora local, como la del teléfono. */
const local = (iso: string, time: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};

const day = (over: Partial<AvisoDay>): AvisoDay => ({
  date: '2026-10-28',
  passengers: 2,
  trips: 1,
  owingCount: 1,
  owingAmount: 35000,
  ...over,
});

const ON = { resumen: '08:00', saldos: '21:00' };

describe('avisos: qué se programa', () => {
  it('resumen del día a la hora elegida, con viajes y lo que falta cobrar', () => {
    const plan = planAvisos(local('2026-10-27', '10:00'), { ...ON, saldos: null }, [day({})]);
    assert.equal(plan.length, 1);
    assert.deepEqual(plan[0].at, local('2026-10-28', '08:00'));
    assert.equal(plan[0].title, 'Hoy viajan 2 pasajeros');
    assert.equal(plan[0].body, '1 viaje · $ 35.000 por cobrar (1 pasajero)');
    assert.equal(plan[0].date, '2026-10-28');
  });

  it('resumen con todos pagos', () => {
    const plan = planAvisos(local('2026-10-27', '10:00'), { ...ON, saldos: null }, [
      day({ passengers: 1, trips: 2, owingCount: 0, owingAmount: 0 }),
    ]);
    assert.equal(plan[0].title, 'Hoy viaja 1 pasajero');
    assert.equal(plan[0].body, '2 viajes · todos pagaron');
  });

  it('saldos de mañana: la noche anterior, solo si alguien debe', () => {
    const plan = planAvisos(local('2026-10-27', '10:00'), { ...ON, resumen: null }, [
      day({ owingCount: 3, owingAmount: 105000 }),
      day({ date: '2026-10-29', owingCount: 0, owingAmount: 0 }),
    ]);
    assert.equal(plan.length, 1);
    assert.deepEqual(plan[0].at, local('2026-10-27', '21:00'));
    assert.equal(plan[0].title, 'Mañana: 3 pasajeros con saldo');
    assert.equal(plan[0].body, '$ 105.000 por cobrar. Tocá para ver la lista.');
    assert.equal(plan[0].date, '2026-10-28');
  });

  it('lo que ya pasó no se programa', () => {
    // 28/10 a las 9: el resumen de las 8 ya pasó y los saldos del 27 a las 21 también.
    const plan = planAvisos(local('2026-10-28', '09:00'), ON, [
      day({}),
      day({ date: '2026-10-29' }),
    ]);
    assert.deepEqual(
      plan.map((p) => [p.title.split(' ')[0], p.date, p.at.getHours()]),
      [
        ['Mañana:', '2026-10-29', 21],
        ['Hoy', '2026-10-29', 8],
      ],
    );
  });

  it(`solo los próximos ${AVISOS_DAYS} días, ordenados por hora`, () => {
    const plan = planAvisos(local('2026-10-28', '07:00'), ON, [
      day({}),
      day({ date: '2026-11-10' }), // día 14: entra
      day({ date: '2026-11-11' }), // día 15: solo el aviso de saldos de la noche del 10
      day({ date: '2026-11-12' }), // afuera
    ]);
    const last = plan[plan.length - 1];
    assert.equal(last.date, '2026-11-11');
    assert.deepEqual(last.at, local('2026-11-10', '21:00'));
    assert.ok(plan.every((p, i) => i === 0 || p.at >= plan[i - 1].at));
    assert.ok(!plan.some((p) => p.date === '2026-11-12'));
  });

  it('cada aviso tiene un id fijo por tipo y día (reprogramarlo lo reemplaza)', () => {
    const now = local('2026-10-27', '10:00');
    const plan = planAvisos(now, ON, [day({}), day({ date: '2026-10-29' })]);
    assert.deepEqual(plan.map((p) => p.id).sort(), [
      'resumen-2026-10-28',
      'resumen-2026-10-29',
      'saldos-2026-10-28',
      'saldos-2026-10-29',
    ]);
    const again = planAvisos(now, ON, [day({}), day({ date: '2026-10-29' })]);
    assert.deepEqual(again.map((p) => p.id), plan.map((p) => p.id));
  });

  it('apagados no programan nada; días pasados se ignoran', () => {
    assert.equal(planAvisos(local('2026-10-27', '10:00'), { resumen: null, saldos: null }, [day({})]).length, 0);
    assert.equal(planAvisos(local('2026-10-30', '07:00'), ON, [day({})]).length, 0);
  });
});

describe('avisos: reprogramar de a una', () => {
  const tick = () => new Promise((r) => setTimeout(r, 5));

  it('dos llamadas juntas no se cruzan: la segunda espera a la primera', async () => {
    const log: string[] = [];
    const run = oneAtATime(async (name: string) => {
      log.push(`borra ${name}`);
      await tick();
      log.push(`programa ${name}`);
    });
    await Promise.all([run('a'), run('b')]);
    assert.deepEqual(log, ['borra a', 'programa a', 'borra b', 'programa b']);
  });

  it('si una falla, avisa el error y las siguientes igual corren', async () => {
    const log: string[] = [];
    const run = oneAtATime(async (name: string) => {
      await tick();
      if (name === 'mal') throw new Error('falló');
      log.push(name);
    });
    const [first, second] = await Promise.allSettled([run('mal'), run('bien')]);
    assert.equal(first.status, 'rejected');
    assert.equal(second.status, 'fulfilled');
    assert.deepEqual(log, ['bien']);
  });
});

describe('avisos: datos de la base', () => {
  it('configuración: encendidos por defecto, se cambian, se apagan y no viajan en el respaldo', async () => {
    const db = await createTestDb();
    assert.deepEqual(await getAvisosConfig(db), { resumen: '08:00', saldos: '21:00' });
    await setAvisoTime(db, 'resumen', '07:30');
    await setAvisoTime(db, 'saldos', null);
    assert.deepEqual(await getAvisosConfig(db), { resumen: '07:30', saldos: null });
    const backup = await createBackup(db, new Date());
    assert.ok(!JSON.stringify(backup).includes('aviso_'));
  });

  it('resume por día: pasajeros, viajes y saldos; sin anulados', async () => {
    const db = await createTestDb();
    await tickets.createTicket(db, BASE, PAID);
    await tickets.createTicket(db, { ...BASE, dni: '25423284', last_name: 'Ortega' }, SENA);
    await tickets.createTicket(
      db,
      { ...BASE, dni: '20111222', last_name: 'Gómez', departure_time: '22:00', destination: 'Salta' },
      [],
    );
    const anulado = await tickets.createTicket(db, { ...BASE, dni: '20333444' }, []);
    await tickets.voidTicket(db, anulado);
    await tickets.createTicket(db, { ...BASE, dni: '20555666', departure_date: '2026-11-30' }, []);

    const days = summarizeDays(await tickets.listTicketsBetween(db, '2026-10-28', '2026-11-11'));
    assert.deepEqual(days, [
      { date: '2026-10-28', passengers: 3, trips: 2, owingCount: 2, owingAmount: 35000 + 45000 },
    ]);
  });
});

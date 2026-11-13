import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getPendingBalance, listPaymentsBetween } from '@/db/caja';
import * as tickets from '@/db/tickets';
import type { TicketInput } from '@/db/types';
import { periodRange, periodTitle, totalsByMethod } from '@/lib/caja';
import { createTestDb } from './sqlite';

const BASE: TicketInput = {
  last_name: 'Pérez',
  first_name: 'Juan',
  dni: '30123456',
  phone: '',
  sex: 'M',
  departure_date: '2026-11-08',
  departure_time: '21:30',
  company: 'Andesmar',
  origin: 'Buenos Aires',
  destination: 'Jujuy',
  seat: '22',
  price: 81000,
  notes: '',
};

let db: SQLiteDatabase;
beforeEach(async () => {
  db = await createTestDb();
});

describe('caja: cobros por período', () => {
  it('lista los pagos del período con los datos del boleto, el más nuevo primero', async () => {
    const a = await tickets.createTicket(db, BASE, [
      { amount: 40000, method: 'efectivo', paid_on: '2026-11-05' },
    ]);
    await tickets.createTicket(db, { ...BASE, last_name: 'Quispe', dni: '32418907' }, [
      { amount: 81000, method: 'transferencia', paid_on: '2026-11-07' },
    ]);
    await tickets.createTicket(db, { ...BASE, last_name: 'Mamani', dni: '28551204' }, [
      { amount: 20000, method: 'mercadopago', paid_on: '2026-10-30' },
    ]);

    const rows = await listPaymentsBetween(db, '2026-11-01', '2026-11-07');
    assert.deepEqual(
      rows.map((r) => [r.last_name, r.amount, r.method, r.paid_on]),
      [
        ['Quispe', 81000, 'transferencia', '2026-11-07'],
        ['Pérez', 40000, 'efectivo', '2026-11-05'],
      ],
    );
    assert.equal(rows[1].ticket_id, a);
    assert.equal(rows[1].number, 1);
    assert.equal(rows[1].departure_date, '2026-11-08');
  });

  it('los pagos de un boleto anulado no cuentan; al restaurarlo vuelven', async () => {
    const id = await tickets.createTicket(db, BASE, [
      { amount: 81000, method: 'efectivo', paid_on: '2026-11-07' },
    ]);
    await tickets.voidTicket(db, id);
    assert.equal((await listPaymentsBetween(db, '2026-11-07', '2026-11-07')).length, 0);
    await tickets.restoreTicket(db, id);
    assert.equal((await listPaymentsBetween(db, '2026-11-07', '2026-11-07')).length, 1);
  });

  it('suma por medio de pago, total y cantidad', () => {
    const t = totalsByMethod([
      { amount: 40000, method: 'efectivo' },
      { amount: 81000, method: 'efectivo' },
      { amount: 46000, method: 'transferencia' },
      { amount: 76000, method: 'mercadopago' },
    ]);
    assert.deepEqual(t, {
      efectivo: 121000,
      transferencia: 46000,
      mercadopago: 76000,
      total: 243000,
      count: 4,
    });
    assert.deepEqual(totalsByMethod([]), {
      efectivo: 0,
      transferencia: 0,
      mercadopago: 0,
      total: 0,
      count: 0,
    });
  });
});

describe('caja: por cobrar', () => {
  it('suma los saldos de los boletos que salen desde hoy, sin anulados ni pagados', async () => {
    await tickets.createTicket(db, BASE, [
      { amount: 40000, method: 'efectivo', paid_on: '2026-11-05' },
    ]); // debe 41.000
    await tickets.createTicket(db, { ...BASE, dni: '32418907' }, []); // debe 81.000
    await tickets.createTicket(db, { ...BASE, dni: '28551204' }, [
      { amount: 81000, method: 'efectivo', paid_on: '2026-11-05' },
    ]); // pagado
    await tickets.createTicket(db, { ...BASE, dni: '17904330', departure_date: '2026-11-01' }, []); // ya viajó
    const anulado = await tickets.createTicket(db, { ...BASE, dni: '40112876' }, []);
    await tickets.voidTicket(db, anulado);

    assert.deepEqual(await getPendingBalance(db, '2026-11-07'), { amount: 122000, tickets: 2 });
    assert.deepEqual(await getPendingBalance(db, '2026-11-09'), { amount: 0, tickets: 0 });
  });
});

describe('caja: períodos', () => {
  it('hoy, semana desde el lunes y mes desde el día 1', () => {
    // 2026-11-07 es sábado.
    assert.deepEqual(periodRange('hoy', '2026-11-07'), { from: '2026-11-07', to: '2026-11-07' });
    assert.deepEqual(periodRange('semana', '2026-11-07'), {
      from: '2026-11-02',
      to: '2026-11-07',
    });
    assert.deepEqual(periodRange('mes', '2026-11-07'), { from: '2026-11-01', to: '2026-11-07' });
    // Domingo: la semana empezó el lunes anterior. Lunes: empieza ese día.
    assert.equal(periodRange('semana', '2026-11-08').from, '2026-11-02');
    assert.equal(periodRange('semana', '2026-11-09').from, '2026-11-09');
    // La semana puede empezar en el mes anterior.
    assert.equal(periodRange('semana', '2026-11-01').from, '2026-10-26');
  });

  it('títulos de la tarjeta de total', () => {
    assert.equal(periodTitle('hoy', '2026-11-07'), 'Cobrado hoy · sábado 7 de noviembre');
    assert.equal(periodTitle('semana', '2026-11-07'), 'Cobrado esta semana');
    assert.equal(periodTitle('mes', '2026-11-07'), 'Cobrado en noviembre');
  });
});

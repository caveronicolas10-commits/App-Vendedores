import assert from 'node:assert/strict';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, it } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  BackupError,
  backupFileName,
  createBackup,
  parseBackup,
  restoreBackup,
  restoreImpact,
  summarizeBackup,
  type Backup,
} from '@/db/backup';
import { getProfile, saveProfile } from '@/db/profile';
import { MIGRATIONS } from '@/db/schema';
import * as tickets from '@/db/tickets';
import type { Profile, TicketInput } from '@/db/types';
import { createTestDb } from './sqlite';

const PROFILE: Profile = {
  business_name: 'Camila Viajes',
  seller_name: 'Camila',
  phone: '1161060670',
  payment_alias: 'camila.mp',
  logo: 'data:image/png;base64,iVBORw0KGgo=',
  primary_color: '#0066FF',
  document_title: 'Boleto',
  footer_text: 'El equipaje se abona aparte.',
  tagline: 'Servicio de transporte',
  routes: 'Buenos Aires – Jujuy',
};

const BASE: TicketInput = {
  last_name: 'Pérez',
  first_name: 'Juan',
  dni: '30123456',
  phone: '1123456789',
  sex: 'M',
  departure_date: '2026-10-25',
  departure_time: '22:30',
  company: 'Flecha Bus',
  origin: 'Retiro',
  destination: 'Jujuy',
  seat: '12',
  price: 45000,
  notes: 'Ventanilla',
};
const pay = (amount: number) => [{ amount, method: 'efectivo' as const, paid_on: '2026-10-21' }];

/** Teléfono con datos: perfil, 4 boletos (3 activos en 2 viajes, 1 en la papelera), pagos. */
async function phoneWithData() {
  const db = await createTestDb();
  await saveProfile(db, PROFILE);
  await tickets.createTicket(db, BASE, pay(15000));
  await tickets.createTicket(db, { ...BASE, last_name: 'Gómez', dni: '28999111' }, pay(45000));
  await tickets.createTicket(
    db,
    { ...BASE, last_name: 'Ruiz', dni: '33444555', departure_time: '08:00' },
    [],
  );
  const anulado = await tickets.createTicket(
    db,
    { ...BASE, last_name: 'Sosa', dni: '35111222' },
    pay(5000),
  );
  await tickets.voidTicket(db, anulado);
  return db;
}

/** Exporta todo menos la fecha del respaldo, para comparar dos bases. */
async function snapshot(db: SQLiteDatabase) {
  return (await createBackup(db)).tables;
}

let source: SQLiteDatabase;
beforeEach(async () => {
  source = await phoneWithData();
});

describe('crear respaldo', () => {
  it('incluye todas las tablas, la papelera, los pagos y el logo', async () => {
    const b = await createBackup(source, new Date('2026-10-27T22:35:00.000Z'));
    assert.equal(b.app, 'mis-pasajeros');
    assert.equal(b.schema_version, MIGRATIONS.length);
    assert.equal(b.created_at, '2026-10-27T22:35:00.000Z');
    assert.equal(b.tables.profile.length, 1);
    assert.equal(b.tables.profile[0].logo, PROFILE.logo);
    assert.equal(b.tables.tickets.length, 4);
    assert.equal(b.tables.payments.length, 3);
    assert.equal(b.tables.clients.length, 4);
    assert.ok(b.tables.meta.some((m) => m.key === 'next_ticket_number' && m.value === '5'));
  });

  it('lee todas las tablas desde la misma transacción aislada', async () => {
    const isolated = Object.create(source) as SQLiteDatabase;
    isolated.getAllAsync = async () => {
      throw new Error('Lectura fuera de la transacción');
    };
    assert.deepEqual(await snapshot(isolated), await snapshot(source));
  });

  it('una venta concurrente queda completa en la siguiente copia y no rompe la anterior', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mis-pasajeros-'));
    const path = join(dir, 'test.db');
    const reader = new DatabaseSync(path);
    const writer = new DatabaseSync(path);
    try {
      const reading = await createTestDb({ raw: reader });
      const selling = await createTestDb({ raw: writer });
      await saveProfile(reading, PROFILE);
      const read = reading.getAllAsync.bind(reading);
      reading.getAllAsync = async <T>(sql: string) => {
        const rows = await read<T>(sql);
        if (sql.startsWith('SELECT * FROM tickets ')) {
          await tickets.createTicket(selling, BASE, pay(12000));
        }
        return rows;
      };
      const during = await createBackup(reading);
      const after = await createBackup(selling);
      assert.equal(during.tables.tickets.length, 0);
      assert.equal(during.tables.payments.length, 0);
      assert.equal(after.tables.tickets.length, 1);
      assert.equal(after.tables.payments[0].amount, 12000);
      await restoreBackup(await createTestDb(), during);
      await restoreBackup(await createTestDb(), after);
    } finally {
      writer.close();
      reader.close();
      unlinkSync(path);
      rmdirSync(dir);
    }
  });

  it('resumen: pasajeros, viajes, clientes y papelera', async () => {
    const s = summarizeBackup(await createBackup(source));
    assert.deepEqual(
      { ...s, createdAt: '' },
      {
        createdAt: '',
        businessName: 'Camila Viajes',
        passengers: 3,
        trips: 2,
        clients: 4,
        trash: 1,
      },
    );
  });

  it('nombre del archivo con la fecha', () => {
    assert.equal(
      backupFileName(new Date(2026, 9, 27, 19, 35).toISOString()),
      'respaldo-mis-pasajeros-2026-10-27.json',
    );
  });
});

describe('restaurar respaldo', () => {
  it('ida y vuelta por archivo: el otro teléfono queda idéntico', async () => {
    const text = JSON.stringify(await createBackup(source));
    const target = await createTestDb();
    await restoreBackup(target, parseBackup(text));
    assert.deepEqual(await snapshot(target), await snapshot(source));
  });

  it('reemplaza todo lo que había en el teléfono', async () => {
    const target = await createTestDb();
    await saveProfile(target, { ...PROFILE, business_name: 'Otro negocio' });
    for (let i = 0; i < 6; i++) {
      await tickets.createTicket(target, { ...BASE, dni: `4000000${i}` }, pay(1000));
    }
    await restoreBackup(target, await createBackup(source));
    assert.equal((await getProfile(target))?.business_name, 'Camila Viajes');
    const expected = await snapshot(source);
    // Los seis boletos ya entregados en este teléfono reservan sus números.
    expected.meta[0].value = '7';
    assert.deepEqual(await snapshot(target), expected);
  });

  it('una copia anterior no permite volver a emitir un número ya entregado', async () => {
    const old = await createBackup(source);
    await tickets.createTicket(source, BASE, []);
    await restoreBackup(source, old);
    const id = await tickets.createTicket(source, BASE, []);
    assert.equal((await tickets.getTicket(source, id))?.number, 6);
  });

  it('rechaza filas incompletas, referencias rotas e importes inválidos sin tocar la base', async () => {
    const before = await snapshot(source);
    const corruptions: ((tables: Backup['tables']) => void)[] = [
      (t) => { t.profile = [{}]; },
      (t) => { t.profile[0].business_name = ' '; },
      (t) => { t.clients[0] = {}; },
      (t) => { t.tickets[0].price = 0; },
      (t) => { t.tickets[0].client_id = 999; },
      (t) => { t.tickets[0].departure_date = '2026-02-30'; },
      (t) => { t.payments[0].amount = 1.5; },
      (t) => { t.payments[0].amount = 50000; },
      (t) => { t.payments[0].ticket_id = 999; },
    ];
    for (const corrupt of corruptions) {
      const b = await createBackup(source);
      corrupt(b.tables);
      assert.throws(() => parseBackup(JSON.stringify(b)), BackupError);
      await assert.rejects(restoreBackup(source, b), BackupError);
      assert.deepEqual(await snapshot(source), before);
    }
  });

  it('después de restaurar, la numeración sigue sin repetir', async () => {
    const target = await createTestDb();
    await restoreBackup(target, await createBackup(source));
    const id = await tickets.createTicket(target, BASE, []);
    assert.equal((await tickets.getTicket(target, id))?.number, 5);
  });

  it('corrige un contador de numeración atrasado en el archivo', async () => {
    const b = await createBackup(source);
    b.tables.meta = b.tables.meta.map((m) =>
      m.key === 'next_ticket_number' ? { ...m, value: '2' } : m,
    );
    const target = await createTestDb();
    await restoreBackup(target, b);
    const id = await tickets.createTicket(target, BASE, []);
    assert.equal((await tickets.getTicket(target, id))?.number, 5);
  });

  it('un contador dañado en el archivo (no es número) no traba la emisión', async () => {
    for (const value of ['abc', '', '4.5']) {
      const b = await createBackup(source);
      b.tables.meta = b.tables.meta.map((m) =>
        m.key === 'next_ticket_number' ? { ...m, value } : m,
      );
      const target = await createTestDb();
      await restoreBackup(target, b);
      const id = await tickets.createTicket(target, BASE, []);
      assert.equal((await tickets.getTicket(target, id))?.number, 5, `contador "${value}"`);
    }
  });

  it('restaurado: búsqueda, calendario, papelera y pagos funcionan', async () => {
    const target = await createTestDb();
    await restoreBackup(target, await createBackup(source));
    assert.equal((await tickets.searchTickets(target, 'gomez')).length, 1);
    const [day] = await tickets.getDaySummaries(target, '2026-10-25', '2026-10-25');
    assert.deepEqual({ ...day }, { date: '2026-10-25', passengers: 3, paid: 1, owing: 2 });
    assert.equal(await tickets.countTrash(target), 1);
    const perez = (await tickets.searchTickets(target, 'perez'))[0];
    assert.equal(perez.paid, 15000);
  });

  it('si el archivo está dañado no se toca nada (todo o nada)', async () => {
    const b = await createBackup(source);
    // Un pago que apunta a un boleto que no existe: falla al insertar.
    b.tables.payments.push({
      id: 999,
      ticket_id: 999,
      amount: 100,
      paid_on: '2026-10-21',
      method: 'efectivo',
      created_at: '2026-10-21',
    });
    const target = await phoneWithData();
    await tickets.createTicket(target, { ...BASE, last_name: 'Propio' }, []);
    const before = await snapshot(target);
    await assert.rejects(restoreBackup(target, b));
    assert.deepEqual(await snapshot(target), before);
  });

  it('respaldo de la versión 1 de la base (APK v1.0.0) se restaura con los campos nuevos vacíos', async () => {
    const b = await createBackup(source);
    b.schema_version = 1;
    b.tables.profile = b.tables.profile.map(({ tagline: _t, routes: _r, ...rest }) => rest);
    const target = await createTestDb();
    await restoreBackup(target, parseBackup(JSON.stringify(b)));
    const p = await getProfile(target);
    assert.equal(p?.business_name, 'Camila Viajes');
    assert.equal(p?.tagline, '');
    assert.equal(p?.routes, '');
  });

  it('restaura un archivo de la versión 2 después de agregar los índices', async () => {
    const backup = await createBackup(source);
    backup.schema_version = 2;
    const target = await createTestDb();
    await restoreBackup(target, parseBackup(JSON.stringify(backup)));
    assert.deepEqual(await snapshot(target), await snapshot(source));
  });

  it('ignora columnas desconocidas en el archivo', async () => {
    const b = await createBackup(source);
    b.tables.tickets = b.tables.tickets.map((t) => ({ ...t, columna_rara: 'x' }));
    const target = await createTestDb();
    await restoreBackup(target, b);
    assert.equal((await tickets.searchTickets(target, '')).length, 3);
  });
});

describe('aviso de datos que se pierden', () => {
  it('advierte sobre pagos nuevos y corregidos aunque el número siga en la copia', async () => {
    const b = await createBackup(source);
    const [first] = await tickets.listPayments(source, 1);
    await tickets.updateTicket(source, 1, BASE, [
      { ...first, method: 'transferencia' },
      ...pay(5000),
    ]);
    const impact = await restoreImpact(source, b);
    assert.equal(impact.missing, 0);
    assert.equal(impact.payments, 2);
    assert.equal(impact.amount, 20000);
    assert.deepEqual(impact.numbers, [1]);
  });

  it('detecta cambios de pasajero con el mismo número y sin pagos', async () => {
    const b = await createBackup(source);
    b.tables.tickets[2].last_name = 'Otro';
    const impact = await restoreImpact(source, b);
    assert.equal(impact.modified, 1);
    assert.equal(impact.payments, 0);
    assert.deepEqual(impact.numbers, [3]);
  });

  it('si dos señas son idénticas y la copia solo tiene una, avisa por la otra', async () => {
    const b = await createBackup(source);
    await tickets.updateTicket(source, 1, BASE, [...pay(15000), ...pay(15000)]);
    const impact = await restoreImpact(source, b);
    assert.equal(impact.payments, 1);
    assert.equal(impact.amount, 15000);
  });

  it('cuenta los boletos del teléfono que no están en el respaldo', async () => {
    const b = await createBackup(source);
    await tickets.createTicket(source, { ...BASE, last_name: 'Nuevo' }, []);
    await tickets.createTicket(source, { ...BASE, last_name: 'Otro' }, []);
    assert.equal((await restoreImpact(source, b)).missing, 2);
  });

  it('teléfono vacío o igual al respaldo: no se pierde nada', async () => {
    const b = await createBackup(source);
    assert.equal((await restoreImpact(source, b)).missing, 0);
    assert.equal((await restoreImpact(await createTestDb(), b)).missing, 0);
  });
});

describe('archivos que no sirven', () => {
  const valid = async () => createBackup(source);
  const fails = (text: string, message: RegExp) =>
    assert.throws(
      () => parseBackup(text),
      (e: unknown) => e instanceof BackupError && message.test(e.message),
    );

  it('no es JSON o es de otra app', () => {
    fails('hola', /no es un respaldo/);
    fails('', /no es un respaldo/);
    fails('null', /no es un respaldo/);
    fails(JSON.stringify({ app: 'otra', tables: {} }), /no es un respaldo/);
  });

  it('de una versión más nueva de la app', async () => {
    const b: Backup = await valid();
    fails(JSON.stringify({ ...b, format: 99 }), /versión más nueva/);
    fails(JSON.stringify({ ...b, schema_version: MIGRATIONS.length + 1 }), /versión más nueva/);
  });

  it('incompleto o dañado', async () => {
    const b = await valid();
    fails(JSON.stringify({ ...b, tables: { ...b.tables, tickets: 'x' } }), /incompleto/);
    fails(JSON.stringify({ ...b, tables: { ...b.tables, profile: [] } }), /perfil/);
    fails(JSON.stringify({ ...b, created_at: 'ayer' }), /incompleto/);
  });

  it('un respaldo válido pasa la validación', async () => {
    const text = JSON.stringify(await valid());
    assert.equal(JSON.stringify(parseBackup(text)), text);
  });
});

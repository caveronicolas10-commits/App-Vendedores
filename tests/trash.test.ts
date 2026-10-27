import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getClient } from '@/db/clients';
import * as tickets from '@/db/tickets';
import type { TicketInput } from '@/db/types';
import { trashDaysLeft } from '@/lib/trash';
import { createTestDb } from './sqlite';

const BASE: TicketInput = {
  last_name: 'Pérez',
  first_name: 'Juan',
  dni: '30123456',
  phone: '',
  nationality: 'Argentina',
  sex: 'M',
  departure_date: '2026-10-25',
  departure_time: '22:30',
  company: 'Flecha Bus',
  origin: 'Retiro',
  destination: 'Córdoba',
  seat: '',
  price: 45000,
  notes: '',
};
const PAY = [{ amount: 10000, method: 'efectivo' as const, paid_on: '2026-10-21' }];

const day = (iso: string) => new Date(`${iso}T12:00:00.000Z`);

let db: SQLiteDatabase;
let id: number;
beforeEach(async () => {
  db = await createTestDb();
  id = await tickets.createTicket(db, BASE, PAY);
});

describe('papelera', () => {
  it('anular lo saca de búsqueda, calendario, día, cliente y avisos de DNI', async () => {
    await tickets.voidTicket(db, id);
    assert.equal((await tickets.searchTickets(db, '')).length, 0);
    assert.equal((await tickets.searchTickets(db, 'perez')).length, 0);
    assert.equal((await tickets.getDaySummaries(db, '2026-10-01', '2026-10-31')).length, 0);
    assert.equal((await tickets.listTicketsByDate(db, '2026-10-25')).length, 0);
    const t = (await tickets.getTicket(db, id))!;
    assert.ok(t.voided_at);
    assert.equal((await getClient(db, t.client_id!))?.ticket_count, 0);
    const m = await tickets.findDniMatch(db, '30123456', '2026-10-25');
    assert.equal(m.client, null);
    assert.equal(m.sameDay.length, 0);
  });

  it('la papelera lista los anulados, el último primero', async () => {
    const otro = await tickets.createTicket(db, { ...BASE, last_name: 'Gómez' }, []);
    await tickets.voidTicket(db, id, day('2026-10-20'));
    await tickets.voidTicket(db, otro, day('2026-10-22'));
    assert.deepEqual(
      (await tickets.listTrash(db)).map((t) => t.last_name),
      ['Gómez', 'Pérez'],
    );
    assert.equal(await tickets.countTrash(db), 2);
  });

  it('restaurar lo devuelve con sus pagos y su número', async () => {
    await tickets.voidTicket(db, id);
    await tickets.restoreTicket(db, id);
    const t = (await tickets.getTicket(db, id))!;
    assert.equal(t.voided_at, null);
    assert.equal(t.number, 1);
    assert.equal(t.paid, 10000);
    assert.equal((await tickets.searchTickets(db, '')).length, 1);
    assert.equal(await tickets.countTrash(db), 0);
  });

  it('a los 30 días se borra definitivamente, con sus pagos', async () => {
    await tickets.voidTicket(db, id, day('2026-10-01'));
    assert.equal(await tickets.purgeExpiredTrash(db, day('2026-10-30')), 0);
    assert.ok(await tickets.getTicket(db, id));
    assert.equal(await tickets.purgeExpiredTrash(db, day('2026-10-31')), 1);
    assert.equal(await tickets.getTicket(db, id), null);
    const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM payments');
    assert.equal(row?.n, 0);
  });

  it('el borrado no toca boletos activos', async () => {
    await tickets.purgeExpiredTrash(db, day('2030-01-01'));
    assert.ok(await tickets.getTicket(db, id));
  });

  it('el número del boleto borrado no se reutiliza', async () => {
    await tickets.voidTicket(db, id, day('2026-10-01'));
    await tickets.purgeExpiredTrash(db, day('2026-12-01'));
    const nuevo = await tickets.createTicket(db, BASE, []);
    assert.equal((await tickets.getTicket(db, nuevo))?.number, 2);
  });

  it('días que le quedan', () => {
    const voided = '2026-10-01T15:00:00.000Z';
    assert.equal(trashDaysLeft(voided, new Date('2026-10-01T15:00:00.000Z')), 30);
    assert.equal(trashDaysLeft(voided, new Date('2026-10-02T10:00:00.000Z')), 30);
    assert.equal(trashDaysLeft(voided, new Date('2026-10-30T16:00:00.000Z')), 1);
    assert.equal(trashDaysLeft(voided, new Date('2026-10-31T15:00:00.000Z')), 0);
  });
});

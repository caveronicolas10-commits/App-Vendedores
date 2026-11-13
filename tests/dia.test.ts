import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as tickets from '@/db/tickets';
import type { TicketInput } from '@/db/types';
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
  seat: '',
  price: 81000,
  notes: '',
};

describe('lista del día: flechas', () => {
  it('va al día con pasajeros anterior y siguiente, salteando días vacíos y anulados', async () => {
    const db = await createTestDb();
    await tickets.createTicket(db, { ...BASE, departure_date: '2026-11-01' }, []);
    await tickets.createTicket(db, { ...BASE, dni: '32418907', departure_date: '2026-11-08' }, []);
    await tickets.createTicket(db, { ...BASE, dni: '28551204', departure_date: '2026-11-13' }, []);
    const anulado = await tickets.createTicket(
      db,
      { ...BASE, dni: '17904330', departure_date: '2026-11-11' },
      [],
    );
    await tickets.voidTicket(db, anulado);

    assert.equal(await tickets.findAdjacentTripDate(db, '2026-11-08', 'next'), '2026-11-13');
    assert.equal(await tickets.findAdjacentTripDate(db, '2026-11-08', 'prev'), '2026-11-01');
    // Desde un día vacío también funciona.
    assert.equal(await tickets.findAdjacentTripDate(db, '2026-11-10', 'prev'), '2026-11-08');
    assert.equal(await tickets.findAdjacentTripDate(db, '2026-11-13', 'next'), null);
    assert.equal(await tickets.findAdjacentTripDate(db, '2026-11-01', 'prev'), null);
  });
});

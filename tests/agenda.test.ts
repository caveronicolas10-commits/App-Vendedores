import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Ticket } from '@/db/types';
import { addMonths, monthGrid, monthLabel } from '@/lib/calendar';
import { whatsAppNumber } from '@/lib/phone';
import { dayListText, groupTrips, matchesQuery, payStatus } from '@/lib/trips';

describe('calendario', () => {
  it('octubre 2026: arranca el jueves 1, semanas de lunes a domingo', () => {
    const grid = monthGrid(2026, 9);
    assert.equal(grid.length, 5);
    assert.deepEqual(
      grid[0].map((d) => d.day),
      [28, 29, 30, 1, 2, 3, 4],
    );
    assert.equal(grid[0][0].inMonth, false);
    assert.equal(grid[0][3].iso, '2026-10-01');
    assert.equal(grid[4][6].iso, '2026-11-01');
    assert.equal(grid[4][6].inMonth, false);
  });

  it('febrero 2027 empieza lunes: 4 semanas justas', () => {
    const grid = monthGrid(2027, 1);
    assert.equal(grid.length, 4);
    assert.equal(grid[0][0].iso, '2027-02-01');
  });

  it('nombre del mes y cambio de año', () => {
    assert.equal(monthLabel(2026, 9), 'Octubre 2026');
    assert.deepEqual(addMonths(2026, 11, 1), { year: 2027, month: 0 });
    assert.deepEqual(addMonths(2026, 0, -1), { year: 2025, month: 11 });
  });
});

const ticket = (over: Partial<Ticket>): Ticket => ({
  id: 1,
  number: 1,
  client_id: 1,
  last_name: 'Pérez',
  first_name: 'Juan',
  dni: '30123456',
  phone: '',
  nationality: 'Argentina',
  sex: 'M',
  departure_date: '2026-10-25',
  departure_time: '22:30',
  company: 'Flecha',
  origin: 'Retiro',
  destination: 'Córdoba',
  seat: null,
  price: 1000,
  notes: '',
  created_at: '',
  updated_at: '',
  voided_at: null,
  paid: 0,
  ...over,
});

describe('viajes del día', () => {
  it('estado de pago', () => {
    assert.equal(payStatus({ price: 1000, paid: 1000 }), 'paid');
    assert.equal(payStatus({ price: 1000, paid: 300 }), 'partial');
    assert.equal(payStatus({ price: 1000, paid: 0 }), 'unpaid');
  });

  it('agrupa por hora + origen + destino, sin importar mayúsculas ni tildes', () => {
    const trips = groupTrips([
      ticket({ id: 1 }),
      ticket({ id: 2, origin: 'retiro', destination: 'cordoba' }),
      ticket({ id: 3, departure_time: '23:00' }),
    ]);
    assert.equal(trips.length, 2);
    assert.equal(trips[0].tickets.length, 2);
    assert.equal(trips[0].origin, 'Retiro');
  });

  it('filtra por nombre, DNI o número de boleto', () => {
    const t = ticket({ number: 12, first_name: 'María José', last_name: 'Núñez' });
    assert.ok(matchesQuery(t, 'maria nun') === false);
    assert.ok(matchesQuery(t, 'maría josé'));
    assert.ok(matchesQuery(t, 'nunez'));
    assert.ok(matchesQuery(t, '30.123'));
    assert.ok(matchesQuery(t, '#12'));
    assert.ok(matchesQuery(t, '0012'));
    assert.ok(!matchesQuery(t, 'gomez'));
  });

  it('"Lista del día": APELLIDO NOMBRE DNI en mayúsculas, uno por línea', () => {
    const text = dayListText([
      ticket({ last_name: 'Núñez', first_name: 'María José', dni: '30123456' }),
      ticket({ last_name: ' de la  Fuente ', first_name: 'juan', dni: 'ab123456' }),
      ticket({ last_name: 'Pérez', first_name: 'Juan', dni: '25423284', departure_time: '23:00' }),
    ]);
    assert.equal(
      text,
      'NÚÑEZ MARÍA JOSÉ 30123456\nDE LA FUENTE JUAN AB123456\nPÉREZ JUAN 25423284',
    );
    assert.equal(dayListText([]), '');
  });
});

describe('celular para WhatsApp', () => {
  it('números argentinos en distintos formatos', () => {
    assert.equal(whatsAppNumber('11 2345-6789'), '5491123456789');
    assert.equal(whatsAppNumber('011 15 2345-6789'), '5491123456789');
    assert.equal(whatsAppNumber('0388 15 412-3456'), '5493884123456');
    assert.equal(whatsAppNumber('0221 15 412-3456'), '5492214123456');
    assert.equal(whatsAppNumber('3884123456'), '5493884123456');
    assert.equal(whatsAppNumber('+54 9 11 2345 6789'), '5491123456789');
    assert.equal(whatsAppNumber('+54 11 2345 6789'), '5491123456789');
    assert.equal(whatsAppNumber('5491123456789'), '5491123456789');
  });

  it('extranjeros con código de país', () => {
    assert.equal(whatsAppNumber('+595 981 123456'), '595981123456');
    assert.equal(whatsAppNumber('00591 71234567'), '59171234567');
  });

  it('incompletos o vacíos: null (se elige el contacto a mano)', () => {
    assert.equal(whatsAppNumber(''), null);
    assert.equal(whatsAppNumber('2345-6789'), null);
    assert.equal(whatsAppNumber('15 2345 6789'), null);
  });
});

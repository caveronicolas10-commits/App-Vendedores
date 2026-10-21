import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';

import { createTicket, findDniMatch } from '@/db/tickets';
import type { TicketInput } from '@/db/types';
import { classifyDni, sameName } from '@/lib/dni-check';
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

const ALL = { checkClient: true, checkSameDay: true };
const JUAN = { last_name: 'perez', first_name: 'JUAN' };

let db: SQLiteDatabase;
let firstId: number;
beforeEach(async () => {
  db = await createTestDb();
  firstId = await createTicket(db, BASE, []);
});

describe('avisos de DNI repetido', () => {
  it('DNI nuevo: sin aviso', async () => {
    assert.equal(classifyDni(await findDniMatch(db, '99999999', '2026-10-25'), JUAN, ALL), null);
  });

  it('cliente que vuelve (mismo nombre, otra fecha): solo informa', async () => {
    const n = classifyDni(await findDniMatch(db, '30.123.456', '2026-12-01'), JUAN, ALL);
    assert.equal(n?.tone, 'info');
    assert.match(n!.message, /^Cliente frecuente: PÉREZ, Juan · 1 boleto anterior/);
  });

  it('mismo DNI con otro nombre: pide confirmar', async () => {
    const n = classifyDni(
      await findDniMatch(db, '30123456', '2026-12-01'),
      { last_name: 'Gómez', first_name: 'Ana' },
      ALL,
    );
    assert.equal(n?.tone, 'warn');
    assert.match(n!.message, /registrado a nombre de PÉREZ, Juan/);
  });

  it('mismo DNI y misma fecha: pide confirmar', async () => {
    const n = classifyDni(await findDniMatch(db, '30123456', '2026-10-25'), JUAN, ALL);
    assert.equal(n?.tone, 'warn');
    assert.match(n!.message, /Ya tiene un boleto para ese día: N° 0001/);
  });

  it('todavía sin apellido ni nombre: informa a nombre de quién está', async () => {
    const n = classifyDni(
      await findDniMatch(db, '30123456', '2026-12-01'),
      { last_name: '', first_name: '' },
      ALL,
    );
    assert.equal(n?.tone, 'info');
    assert.match(n!.message, /ya está registrado a nombre de PÉREZ, Juan/);
  });

  it('al editar el mismo boleto no se avisa de sí mismo', async () => {
    const m = await findDniMatch(db, '30123456', '2026-10-25', firstId);
    assert.equal(m.client, null);
    assert.equal(m.sameDay.length, 0);
  });

  it('al editar sin cambiar DNI ni fecha: sin aviso', async () => {
    const m = await findDniMatch(db, '30123456', '2026-10-25');
    assert.equal(classifyDni(m, JUAN, { checkClient: false, checkSameDay: false }), null);
  });
});

describe('comparación de nombres', () => {
  it('ignora mayúsculas, tildes y espacios; acepta segundo nombre', () => {
    assert.ok(sameName('Pérez', 'Juan Carlos', 'PEREZ', 'juan'));
    assert.ok(sameName('de la  Cruz', 'Ana', 'De La Cruz', 'Ana'));
  });

  it('distingue nombres distintos', () => {
    assert.ok(!sameName('Pérez', 'Juana', 'Perez', 'Juan'));
    assert.ok(!sameName('Pereira', 'Juan', 'Perez', 'Juan'));
  });
});

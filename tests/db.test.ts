import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';

import * as clients from '@/db/clients';
import { getProfile, saveProfile } from '@/db/profile';
import { MIGRATIONS, migrateDb } from '@/db/schema';
import * as tickets from '@/db/tickets';
import type { PaymentMethod, TicketInput } from '@/db/types';
import { matchesQuery } from '@/lib/trips';
import { createTestDb } from './sqlite';

const BASE: TicketInput = {
  last_name: 'Pérez',
  first_name: 'Juan',
  dni: '30.123.456',
  phone: '11 2345 6789',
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

const pay = (amount: number, method: PaymentMethod = 'efectivo') => [
  { amount, method, paid_on: '2026-10-21' },
];

let db: SQLiteDatabase;
beforeEach(async () => {
  db = await createTestDb();
});

describe('base y perfil', () => {
  it('las migraciones se pueden correr dos veces sin romper', async () => {
    await migrateDb(db);
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    assert.ok(row && row.user_version >= 1);
  });

  it('el perfil se crea y se edita', async () => {
    assert.equal(await getProfile(db), null);
    const p = {
      business_name: 'Pasajes X',
      seller_name: 'Ana',
      phone: '1123456789',
      payment_alias: '',
      logo: null,
      primary_color: '#1E6FD9',
      document_title: 'Boleto',
      footer_text: '',
      tagline: 'Servicio de transporte',
      routes: 'Buenos Aires – Jujuy',
    };
    await saveProfile(db, p);
    await saveProfile(db, { ...p, seller_name: 'Ana B', routes: 'Salta – Orán' });
    const saved = await getProfile(db);
    assert.equal(saved?.seller_name, 'Ana B');
    assert.equal(saved?.tagline, 'Servicio de transporte');
    assert.equal(saved?.routes, 'Salta – Orán');
  });

  it('actualizar desde la base del APK v1.0.0 conserva perfil, boletos y pagos', async () => {
    // Teléfono con la versión 1 de la base (la del primer APK) y datos cargados.
    const old = await createTestDb({ migrate: false });
    await MIGRATIONS[0](old);
    await old.execAsync('PRAGMA user_version = 1');
    await old.runAsync(
      `INSERT INTO profile (id, business_name, seller_name, phone, primary_color, updated_at)
       VALUES (1, 'Camila Viajes', 'Camila', '1161060670', '#1E6FD9', '2026-10-21')`,
    );
    const id = await tickets.createTicket(old, BASE, pay(15000));

    await migrateDb(old); // la app nueva arranca encima

    const row = await old.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    assert.equal(row?.user_version, MIGRATIONS.length);
    const p = await getProfile(old);
    assert.equal(p?.business_name, 'Camila Viajes');
    assert.equal(p?.tagline, '');
    assert.equal(p?.routes, '');
    const t = await tickets.getTicket(old, id);
    assert.equal(t?.number, 1);
    assert.equal(t?.paid, 15000);
  });

  it('la migración de índices preserva registros activos, anulados y pagos de la versión 2', async () => {
    const old = await createTestDb({ migrate: false });
    await MIGRATIONS[0](old);
    await MIGRATIONS[1](old);
    await old.execAsync('PRAGMA user_version = 2');
    const id = await tickets.createTicket(old, BASE, pay(12000));
    const voided = await tickets.createTicket(old, BASE, pay(1000));
    await tickets.voidTicket(old, voided);
    const active = await tickets.getTicket(old, id);
    const trash = await tickets.listTrash(old);
    await migrateDb(old);
    await migrateDb(old);
    assert.deepEqual(await tickets.getTicket(old, id), active);
    assert.deepEqual(await tickets.listTrash(old), trash);
    assert.equal((await clients.searchClients(old, ''))[0].ticket_count, 1);
    const indexes = await old.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index'",
    );
    const names = indexes.map((row) => row.name);
    for (const name of ['idx_payments_date', 'idx_payments_ticket_amount', 'idx_clients_name', 'idx_tickets_trash']) {
      assert.ok(names.includes(name));
    }
  });

  it('la nacionalidad cargada con versiones anteriores queda en la base al editar', async () => {
    // El campo se quitó de la app; las columnas siguen y lo guardado antes no se pisa.
    const db = await createTestDb();
    const id = await tickets.createTicket(db, BASE, []);
    await db.runAsync(`UPDATE tickets SET nationality = 'Paraguaya' WHERE id = ?`, id);
    await db.runAsync(`UPDATE clients SET nationality = 'Paraguaya'`);

    await tickets.updateTicket(db, id, { ...BASE, price: 50000 }, []);
    const [c] = await clients.searchClients(db, '');
    await clients.updateClient(db, c.id, { ...c, notes: 'Viaja seguido' });
    await tickets.createTicket(db, BASE, []); // otro boleto del mismo DNI actualiza la ficha

    const ticket = await db.getFirstAsync<{ nationality: string }>(
      'SELECT nationality FROM tickets WHERE id = ?',
      id,
    );
    const client = await db.getFirstAsync<{ nationality: string }>(
      'SELECT nationality FROM clients WHERE id = ?',
      c.id,
    );
    assert.equal(ticket?.nationality, 'Paraguaya');
    assert.equal(client?.nationality, 'Paraguaya');
  });
});

describe('boletos', () => {
  it('numeración correlativa desde 1, que nunca se reutiliza', async () => {
    const a = await tickets.createTicket(db, BASE, []);
    const b = await tickets.createTicket(db, BASE, []);
    assert.equal((await tickets.getTicket(db, a))?.number, 1);
    assert.equal((await tickets.getTicket(db, b))?.number, 2);
    await db.runAsync('DELETE FROM tickets WHERE id = ?', b);
    const c = await tickets.createTicket(db, BASE, []);
    assert.equal((await tickets.getTicket(db, c))?.number, 3);
  });

  it('limpia DNI y celular; asiento vacío no se guarda', async () => {
    const t = (await tickets.getTicket(db, await tickets.createTicket(db, BASE, [])))!;
    assert.equal(t.dni, '30123456');
    assert.equal(t.phone, '1123456789');
    assert.equal(t.seat, null);
  });

  it('editar conserva número y pagos', async () => {
    const id = await tickets.createTicket(db, BASE, pay(10000));
    await tickets.updateTicket(
      db,
      id,
      { ...BASE, price: 50000 },
      await tickets.listPayments(db, id),
    );
    const t = (await tickets.getTicket(db, id))!;
    assert.equal(t.number, 1);
    assert.equal(t.price, 50000);
    assert.equal(t.paid, 10000);
  });
});

describe('pagos', () => {
  it('cobrar o cambiar un asiento conserva la ficha corregida y su vínculo', async () => {
    const id = await tickets.createTicket(db, BASE, []);
    const [client] = await clients.searchClients(db, '');
    await clients.updateClient(db, client.id, { ...client, dni: 'AR98765', phone: '1199998888' });
    await tickets.updateTicket(db, id, { ...BASE, seat: '8' }, pay(15000));
    const after = await clients.searchClients(db, '');
    assert.equal(after.length, 1);
    assert.equal(after[0].phone, '1199998888');
    assert.equal((await tickets.getTicket(db, id))?.client_id, client.id);
    assert.equal((await tickets.getTicket(db, id))?.paid, 15000);
  });

  it('impide montos no enteros y sobrepagos incluso fuera del formulario', async () => {
    await assert.rejects(tickets.createTicket(db, BASE, pay(45001)));
    await assert.rejects(tickets.createTicket(db, { ...BASE, price: 2.5 }, []));
    const id = await tickets.createTicket(db, BASE, pay(5000));
    await assert.rejects(tickets.updateTicket(db, id, BASE, [...pay(30000), ...pay(20000)]));
    assert.equal((await tickets.getTicket(db, id))?.paid, 5000);
    assert.equal((await tickets.getTicket(db, id))?.number, 1);
  });

  it('corregir, agregar y borrar pagos', async () => {
    const id = await tickets.createTicket(db, BASE, pay(10000));
    const [first] = await tickets.listPayments(db, id);

    await tickets.updateTicket(db, id, BASE, [
      { ...first, amount: 8000 },
      ...pay(2000, 'transferencia'),
    ]);
    const after = await tickets.listPayments(db, id);
    assert.equal(after.length, 2);
    assert.equal(after[0].id, first.id);
    assert.equal(after[0].amount, 8000);
    assert.equal((await tickets.getTicket(db, id))?.paid, 10000);

    await tickets.updateTicket(db, id, BASE, [after[1]]);
    assert.equal((await tickets.getTicket(db, id))?.paid, 2000);

    await tickets.updateTicket(db, id, BASE, []);
    assert.equal((await tickets.getTicket(db, id))?.paid, 0);
  });

  it('al borrar un boleto se borran sus pagos', async () => {
    const id = await tickets.createTicket(db, BASE, pay(5000));
    await db.runAsync('DELETE FROM tickets WHERE id = ?', id);
    const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM payments');
    assert.equal(row?.n, 0);
  });
});

describe('clientes', () => {
  it('mismo DNI: una sola ficha, con los últimos datos', async () => {
    const a = await tickets.createTicket(db, BASE, []);
    await tickets.createTicket(db, { ...BASE, phone: '1199998888' }, []);
    const t = (await tickets.getTicket(db, a))!;
    const c = (await clients.getClient(db, t.client_id!))!;
    assert.equal(c.ticket_count, 2);
    assert.equal(c.phone, '1199998888');
  });

  it('editar la ficha no cambia los boletos emitidos', async () => {
    const id = await tickets.createTicket(db, BASE, []);
    const t = (await tickets.getTicket(db, id))!;
    const c = (await clients.getClient(db, t.client_id!))!;
    await clients.updateClient(db, c.id, { ...c, last_name: 'Pérez Soto' });
    assert.equal((await tickets.getTicket(db, id))?.last_name, 'Pérez');
    assert.equal((await clients.searchClients(db, 'soto')).length, 1);
  });

  it('editar solo el apellido del pasajero conserva el teléfono actualizado de la ficha', async () => {
    const id = await tickets.createTicket(db, BASE, []);
    const [client] = await clients.searchClients(db, '');
    await clients.updateClient(db, client.id, { ...client, phone: '1199998888' });
    await tickets.updateTicket(db, id, { ...BASE, last_name: 'Sánchez' }, []);
    const [corrected] = await clients.searchClients(db, 'sanchez');
    assert.equal(corrected.phone, '1199998888');
    assert.equal(corrected.id, client.id);
    await tickets.updateTicket(db, id, { ...BASE, dni: 'AR23456' }, []);
    const [other] = await clients.searchClients(db, 'AR23456');
    assert.notEqual(other.id, client.id);
    assert.equal((await tickets.getTicket(db, id))?.client_id, other.id);
  });

  it('detecta DNI de otro cliente', async () => {
    const id = await tickets.createTicket(db, BASE, []);
    await tickets.createTicket(db, { ...BASE, dni: '28999111' }, []);
    const t = (await tickets.getTicket(db, id))!;
    assert.ok(await clients.dniTakenByOther(db, '28999111', t.client_id!));
  });
});

describe('agenda', () => {
  it('resumen por día: pasajeros, pagados y con saldo', async () => {
    await tickets.createTicket(db, BASE, pay(45000));
    await tickets.createTicket(db, BASE, pay(10000));
    await tickets.createTicket(db, BASE, []);
    await tickets.createTicket(db, { ...BASE, departure_date: '2026-10-30' }, pay(45000));
    await tickets.createTicket(db, { ...BASE, departure_date: '2026-12-01' }, []);
    const days = await tickets.getDaySummaries(db, '2026-10-01', '2026-10-31');
    assert.deepEqual(
      days.map((d) => ({ ...d })),
      [
        { date: '2026-10-25', passengers: 3, paid: 1, owing: 2 },
        { date: '2026-10-30', passengers: 1, paid: 1, owing: 0 },
      ],
    );
  });

  it('el calendario cuenta al pasajero una vez aunque tenga varias señas', async () => {
    await tickets.createTicket(db, BASE, [...pay(25000), ...pay(20000)]);
    await tickets.createTicket(db, BASE, [...pay(25000), ...pay(10000)]);
    const [day] = await tickets.getDaySummaries(db, '2026-10-25', '2026-10-25');
    assert.deepEqual({ ...day }, { date: '2026-10-25', passengers: 2, paid: 1, owing: 1 });
  });

  it('lista del día ordenada por hora y apellido', async () => {
    await tickets.createTicket(db, { ...BASE, last_name: 'Zárate', departure_time: '08:00' }, []);
    await tickets.createTicket(db, { ...BASE, last_name: 'Álvarez' }, []);
    await tickets.createTicket(db, { ...BASE, last_name: 'Benítez', departure_time: '08:00' }, []);
    await tickets.createTicket(db, { ...BASE, departure_date: '2026-10-26' }, []);
    const list = await tickets.listTicketsByDate(db, '2026-10-25');
    assert.deepEqual(
      list.map((t) => t.last_name),
      ['Benítez', 'Zárate', 'Álvarez'],
    );
  });
});

describe('búsqueda', () => {
  it('encuentra documentos alfanuméricos en boletos, clientes y lista del día', async () => {
    const id = await tickets.createTicket(db, { ...BASE, dni: 'AR12345' }, []);
    for (const q of ['ar-12345', 'AR12', '12345']) {
      assert.ok((await tickets.searchTickets(db, q)).some((t) => t.id === id));
      assert.ok((await clients.searchClients(db, q)).some((c) => c.dni === 'AR12345'));
      assert.ok(matchesQuery((await tickets.getTicket(db, id))!, q));
    }
  });

  beforeEach(async () => {
    await tickets.createTicket(db, BASE, []);
    await tickets.createTicket(db, { ...BASE, seat: '12' }, []);
    await tickets.createTicket(
      db,
      { ...BASE, last_name: 'Gómez', dni: '28999111', departure_date: '2026-11-02' },
      [],
    );
  });

  it('accede a más de 300 resultados sin saltos aunque coincidan los nombres', async () => {
    for (let i = 0; i < 305; i++) {
      await tickets.createTicket(db, { ...BASE, last_name: 'Prueba', dni: 'AB' + (10000 + i) }, []);
    }
    const found = [];
    const people = [];
    for (let offset = 0; offset < 305; offset += 60) {
      found.push(...(await tickets.searchTickets(db, 'prueba', offset, 60)));
      people.push(...(await clients.searchClients(db, 'AB', offset, 60)));
    }
    assert.equal(found.length, 305);
    assert.equal(people.length, 305);
    assert.equal(new Set(found.map((t) => t.id)).size, 305);
    assert.equal(new Set(people.map((c) => c.id)).size, 305);
    assert.equal(found[304].dni, 'AB10000');
    assert.equal(people[304].dni, 'AB10304');
  });

  it('aplica el límite después del filtro y trata % y _ como texto', async () => {
    for (const query of ['25/10', '25/10/2026', 'perez', '30123']) {
      const [row] = await tickets.searchTickets(db, query, 1, 1);
      assert.equal(row.number, 1);
    }
    for (const symbol of ['%', '_']) {
      assert.deepEqual(await tickets.searchTickets(db, symbol), []);
      assert.deepEqual(await clients.searchClients(db, symbol), []);
    }
  });

  it('por apellido, sin tildes y parcial', async () => {
    assert.equal((await tickets.searchTickets(db, 'perez')).length, 2);
    assert.equal((await tickets.searchTickets(db, 'GOM')).length, 1);
  });

  it('por DNI desde 1 número', async () => {
    assert.equal((await tickets.searchTickets(db, '30.123')).length, 2);
    assert.equal((await tickets.searchTickets(db, '3')).length, 2);
    assert.equal((await tickets.searchTickets(db, '2')).length, 3);
  });

  it('por fecha dd/mm o d/mm/aaaa', async () => {
    assert.equal((await tickets.searchTickets(db, '25/10')).length, 2);
    assert.equal((await tickets.searchTickets(db, '2/11/2026')).length, 1);
  });

  it('sin texto: últimos emitidos primero', async () => {
    const all = await tickets.searchTickets(db, '');
    assert.deepEqual(
      all.map((t) => t.number),
      [3, 2, 1],
    );
  });
});

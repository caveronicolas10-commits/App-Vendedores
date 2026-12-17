import type { SQLiteDatabase } from 'expo-sqlite';

import { normalize, nowIso } from '@/lib/format';
import { trashCutoff } from '@/lib/trash';
import { cleanDni, cleanPhone } from '@/lib/validate';
import type { Payment, PaymentMethod, Ticket, TicketInput } from './types';

// Las columnas `nationality` de tickets y clients (migración 1) ya no se usan: el campo se
// quitó de la app. Lo cargado antes queda en la base y en los respaldos, sin mostrarse.
const TICKET_COLUMNS = `
  t.id, t.number, t.client_id, t.last_name, t.first_name, t.dni, t.phone, t.sex,
  t.departure_date, t.departure_time, t.company, t.origin, t.destination, t.seat, t.price,
  t.notes, t.created_at, t.updated_at, t.voided_at,
  COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.ticket_id = t.id), 0) AS paid`;

function clean(input: TicketInput): TicketInput {
  const seat = input.seat?.trim() ?? '';
  return {
    ...input,
    last_name: input.last_name.trim(),
    first_name: input.first_name.trim(),
    dni: cleanDni(input.dni),
    phone: cleanPhone(input.phone),
    company: input.company.trim(),
    origin: input.origin.trim(),
    destination: input.destination.trim(),
    seat: seat === '' ? null : seat,
    notes: input.notes.trim(),
  };
}

/** Crea o actualiza la ficha del cliente con los últimos datos escritos. Devuelve su id. */
async function upsertClient(db: SQLiteDatabase, t: TicketInput): Promise<number> {
  const now = nowIso();
  const row = await db.getFirstAsync<{ id: number }>(
    `INSERT INTO clients (dni, last_name, first_name, last_name_norm, phone, sex,
                          created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (dni) DO UPDATE SET
       last_name = excluded.last_name,
       first_name = excluded.first_name,
       last_name_norm = excluded.last_name_norm,
       phone = excluded.phone,
       sex = excluded.sex,
       updated_at = excluded.updated_at
     RETURNING id`,
    t.dni,
    t.last_name,
    t.first_name,
    normalize(t.last_name),
    t.phone,
    t.sex,
    now,
    now,
  );
  if (!row) throw new Error('No se pudo guardar el cliente');
  return row.id;
}

/** Pago tal como está en el formulario; sin id es nuevo. */
export type PaymentDraft = { id?: number; amount: number; paid_on: string; method: PaymentMethod };

function validateAmounts(price: number, payments: PaymentDraft[]) {
  if (!Number.isSafeInteger(price) || price <= 0) throw new Error('Precio inválido.');
  let balance = price;
  const ids = new Set<number>();
  for (const p of payments) {
    if (!Number.isSafeInteger(p.amount) || p.amount <= 0 || p.amount > balance) {
      throw new Error('Revisá el monto de los pagos y el saldo del boleto.');
    }
    if (p.id !== undefined) {
      if (!Number.isSafeInteger(p.id) || p.id <= 0 || ids.has(p.id)) {
        throw new Error('Pago inválido o repetido.');
      }
      ids.add(p.id);
    }
    balance -= p.amount;
  }
}

/** Deja los pagos del boleto exactamente como la lista: borra, actualiza e inserta. */
async function syncPayments(db: SQLiteDatabase, ticketId: number, payments: PaymentDraft[]) {
  const keep = payments.filter((p) => p.id).map((p) => p.id as number);
  if (keep.length) {
    await db.runAsync(
      `DELETE FROM payments WHERE ticket_id = ? AND id NOT IN (${keep.map(() => '?').join(',')})`,
      ticketId,
      ...keep,
    );
  } else {
    await db.runAsync(`DELETE FROM payments WHERE ticket_id = ?`, ticketId);
  }
  const now = nowIso();
  for (const p of payments) {
    if (p.id) {
      const result = await db.runAsync(
        `UPDATE payments SET amount = ?, paid_on = ?, method = ? WHERE id = ? AND ticket_id = ?`,
        p.amount,
        p.paid_on,
        p.method,
        p.id,
        ticketId,
      );
      if (!result.changes) throw new Error('El pago ya no pertenece al boleto.');
    } else {
      await db.runAsync(
        `INSERT INTO payments (ticket_id, amount, paid_on, method, created_at) VALUES (?, ?, ?, ?, ?)`,
        ticketId,
        p.amount,
        p.paid_on,
        p.method,
        now,
      );
    }
  }
}

export async function listPayments(db: SQLiteDatabase, ticketId: number): Promise<Payment[]> {
  return db.getAllAsync<Payment>(
    `SELECT id, ticket_id, amount, paid_on, method, created_at FROM payments
      WHERE ticket_id = ? ORDER BY paid_on, id`,
    ticketId,
  );
}

export async function createTicket(
  db: SQLiteDatabase,
  raw: TicketInput,
  payments: PaymentDraft[],
): Promise<number> {
  const t = clean(raw);
  validateAmounts(t.price, payments);
  let ticketId = 0;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const counter = await txn.getFirstAsync<{ value: string }>(
      `SELECT value FROM meta WHERE key = 'next_ticket_number'`,
    );
    const number = Number(counter?.value);
    if (!Number.isSafeInteger(number) || number < 1 || number >= Number.MAX_SAFE_INTEGER) {
      throw new Error('Revisá el contador de boletos antes de emitir.');
    }
    await txn.runAsync(
      `UPDATE meta SET value = ? WHERE key = 'next_ticket_number'`,
      String(number + 1),
    );

    const clientId = await upsertClient(txn, t);
    const now = nowIso();
    const result = await txn.runAsync(
      `INSERT INTO tickets (number, client_id, last_name, first_name, last_name_norm, dni, phone,
                            sex, departure_date, departure_time, company, origin,
                            destination, seat, price, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      number,
      clientId,
      t.last_name,
      t.first_name,
      normalize(t.last_name),
      t.dni,
      t.phone,
      t.sex,
      t.departure_date,
      t.departure_time,
      t.company,
      t.origin,
      t.destination,
      t.seat,
      t.price,
      t.notes,
      now,
      now,
    );
    ticketId = result.lastInsertRowId;
    await syncPayments(txn, ticketId, payments);
  });
  return ticketId;
}

export async function updateTicket(
  db: SQLiteDatabase,
  id: number,
  raw: TicketInput,
  payments: PaymentDraft[],
) {
  const t = clean(raw);
  validateAmounts(t.price, payments);
  await db.withExclusiveTransactionAsync(async (txn) => {
    const previous = await getTicket(txn, id);
    if (!previous || previous.voided_at) throw new Error('El boleto ya no está activo.');
    let clientId = previous.client_id;
    if (previous.dni !== t.dni) {
      clientId = await upsertClient(txn, t);
    } else if (clientId !== null) {
      // El boleto es una copia histórica. Solo trasladar las correcciones explícitas.
      const fields = (['last_name', 'first_name', 'phone', 'sex'] as const).filter(
        (field) => t[field] !== previous[field],
      );
      if (fields.length) {
        const assignments = fields.map((field) => `${field} = ?`);
        const values: string[] = fields.map((field) => t[field]);
        if (fields.includes('last_name')) {
          assignments.push('last_name_norm = ?');
          values.push(normalize(t.last_name));
        }
        await txn.runAsync(
          `UPDATE clients SET ${assignments.join(', ')}, updated_at = ? WHERE id = ? AND dni = ?`,
          ...values,
          nowIso(),
          clientId,
          t.dni,
        );
      }
    }
    await txn.runAsync(
      `UPDATE tickets SET
         client_id = ?, last_name = ?, first_name = ?, last_name_norm = ?, dni = ?, phone = ?,
         sex = ?, departure_date = ?, departure_time = ?, company = ?,
         origin = ?, destination = ?, seat = ?, price = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      clientId,
      t.last_name,
      t.first_name,
      normalize(t.last_name),
      t.dni,
      t.phone,
      t.sex,
      t.departure_date,
      t.departure_time,
      t.company,
      t.origin,
      t.destination,
      t.seat,
      t.price,
      t.notes,
      nowIso(),
      id,
    );
    await syncPayments(txn, id, payments);
  });
}

export type DniMatch = {
  client: { last_name: string; first_name: string; ticket_count: number } | null;
  /** Boletos de ese DNI con la misma fecha de salida (posible duplicado). */
  sameDay: Ticket[];
};

/** Para avisar si ya existe un pasajero con ese DNI. excludeTicketId: el boleto que se edita. */
export async function findDniMatch(
  db: SQLiteDatabase,
  rawDni: string,
  date: string | null,
  excludeTicketId?: number,
): Promise<DniMatch> {
  const dni = cleanDni(rawDni);
  const client = await db.getFirstAsync<DniMatch['client'] & {}>(
    `SELECT c.last_name, c.first_name,
            (SELECT COUNT(*) FROM tickets t
              WHERE t.client_id = c.id AND t.voided_at IS NULL AND t.id <> ?) AS ticket_count
       FROM clients c WHERE c.dni = ?`,
    excludeTicketId ?? 0,
    dni,
  );
  const sameDay = date
    ? await db.getAllAsync<Ticket>(
        `SELECT ${TICKET_COLUMNS} FROM tickets t
          WHERE t.dni = ? AND t.departure_date = ? AND t.voided_at IS NULL AND t.id <> ?`,
        dni,
        date,
        excludeTicketId ?? 0,
      )
    : [];
  return { client: client && client.ticket_count > 0 ? client : null, sameDay };
}

export async function getTicket(db: SQLiteDatabase, id: number): Promise<Ticket | null> {
  return db.getFirstAsync<Ticket>(`SELECT ${TICKET_COLUMNS} FROM tickets t WHERE t.id = ?`, id);
}

/**
 * Busca por apellido, DNI o fecha de salida ("21/10" o "21/10/2026").
 * Sin texto devuelve los últimos emitidos.
 */
export async function searchTickets(
  db: SQLiteDatabase,
  query: string,
  offset = 0,
  limit = 300,
): Promise<Ticket[]> {
  const q = query.trim();
  const base = `SELECT ${TICKET_COLUMNS} FROM tickets t WHERE t.voided_at IS NULL`;
  const select = (filter = '', ...params: (string | null)[]) =>
    db.getAllAsync<Ticket>(
      `${base} ${filter} ORDER BY t.number DESC LIMIT ? OFFSET ?`,
      ...params,
      limit,
      offset,
    );

  if (!q) return select();

  const date = q.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?$/);
  if (date) {
    const dd = date[1].padStart(2, '0');
    const mm = date[2].padStart(2, '0');
    if (date[3]) {
      const yyyy = date[3].length === 2 ? `20${date[3]}` : date[3];
      return select('AND t.departure_date = ?', `${yyyy}-${mm}-${dd}`);
    }
    return select('AND substr(t.departure_date, 6) = ?', `${mm}-${dd}`);
  }

  const dni = cleanDni(q);
  if (/^\d+$/.test(dni)) {
    return select('AND instr(t.dni, ?) > 0', dni);
  }

  return select(
    'AND (instr(t.last_name_norm, ?) > 0 OR instr(t.dni, ?) > 0)',
    normalize(q),
    dni || null,
  );
}

/** Anula el boleto: va a la papelera con sus pagos. El número no se reutiliza nunca. */
export async function voidTicket(db: SQLiteDatabase, id: number, now: Date = new Date()) {
  await db.runAsync(
    `UPDATE tickets SET voided_at = ?, updated_at = ? WHERE id = ? AND voided_at IS NULL`,
    now.toISOString(),
    now.toISOString(),
    id,
  );
}

/** Saca el boleto de la papelera, con sus pagos como estaban. */
export async function restoreTicket(db: SQLiteDatabase, id: number) {
  await db.runAsync(
    `UPDATE tickets SET voided_at = NULL, updated_at = ? WHERE id = ?`,
    nowIso(),
    id,
  );
}

/** Boletos en la papelera, los anulados más recientemente primero. */
export async function listTrash(db: SQLiteDatabase): Promise<Ticket[]> {
  return db.getAllAsync<Ticket>(
    `SELECT ${TICKET_COLUMNS} FROM tickets t
      WHERE t.voided_at IS NOT NULL
      ORDER BY t.voided_at DESC`,
  );
}

export async function countTrash(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM tickets WHERE voided_at IS NOT NULL`,
  );
  return row?.n ?? 0;
}

/**
 * Borra definitivamente los anulados hace más de 30 días (sus pagos se borran en cascada).
 * Se corre cada vez que se abre la app. Devuelve cuántos borró.
 */
export async function purgeExpiredTrash(db: SQLiteDatabase, now: Date = new Date()) {
  const result = await db.runAsync(
    `DELETE FROM tickets WHERE voided_at IS NOT NULL AND voided_at <= ?`,
    trashCutoff(now),
  );
  return result.changes;
}

export type DaySummary = {
  date: string;
  passengers: number;
  /** Boletos sin saldo. */
  paid: number;
  /** Boletos con saldo por cobrar. */
  owing: number;
};

/** Resumen por día de salida entre dos fechas (inclusive), para los puntos del calendario. */
export async function getDaySummaries(
  db: SQLiteDatabase,
  from: string,
  to: string,
): Promise<DaySummary[]> {
  // SQLite puede repetir la subconsulta por cada uso de paid. Contar un solo estado.
  const rows = await db.getAllAsync<Omit<DaySummary, 'paid'>>(
    `SELECT departure_date AS date,
            COUNT(*) AS passengers,
            SUM(CASE WHEN price - paid > 0 THEN 1 ELSE 0 END) AS owing
       FROM (SELECT t.departure_date, t.price,
                    COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.ticket_id = t.id), 0) AS paid
               FROM tickets t
              WHERE t.voided_at IS NULL AND t.departure_date BETWEEN ? AND ?)
      GROUP BY departure_date`,
    from,
    to,
  );
  return rows.map(({ date, passengers, owing }) => ({
    date, passengers, paid: passengers - owing, owing,
  }));
}

/** Boletos activos con salida entre dos fechas (inclusive), para programar los avisos. */
export async function listTicketsBetween(
  db: SQLiteDatabase,
  from: string,
  to: string,
): Promise<Ticket[]> {
  return db.getAllAsync<Ticket>(
    `SELECT ${TICKET_COLUMNS} FROM tickets t
      WHERE t.departure_date BETWEEN ? AND ? AND t.voided_at IS NULL
      ORDER BY t.departure_date, t.departure_time`,
    from,
    to,
  );
}

/**
 * Fecha de salida con pasajeros más cercana antes ('prev') o después ('next') de `date`, para
 * las flechas de la lista del día. Sin anulados. null si no hay.
 */
export async function findAdjacentTripDate(
  db: SQLiteDatabase,
  date: string,
  direction: 'prev' | 'next',
): Promise<string | null> {
  const row = await db.getFirstAsync<{ date: string }>(
    direction === 'next'
      ? `SELECT departure_date AS date FROM tickets
          WHERE voided_at IS NULL AND departure_date > ? ORDER BY departure_date ASC LIMIT 1`
      : `SELECT departure_date AS date FROM tickets
          WHERE voided_at IS NULL AND departure_date < ? ORDER BY departure_date DESC LIMIT 1`,
    date,
  );
  return row?.date ?? null;
}

/** Pasajeros de un día, ordenados por viaje (hora, origen, destino) y apellido. */
export async function listTicketsByDate(db: SQLiteDatabase, date: string): Promise<Ticket[]> {
  return db.getAllAsync<Ticket>(
    `SELECT ${TICKET_COLUMNS} FROM tickets t
      WHERE t.departure_date = ? AND t.voided_at IS NULL
      ORDER BY t.departure_time, t.origin, t.destination, t.last_name_norm, t.first_name`,
    date,
  );
}

export async function listTicketsByClient(db: SQLiteDatabase, clientId: number) {
  return db.getAllAsync<Ticket>(
    `SELECT ${TICKET_COLUMNS} FROM tickets t
      WHERE t.client_id = ? AND t.voided_at IS NULL
      ORDER BY t.departure_date DESC, t.number DESC`,
    clientId,
  );
}

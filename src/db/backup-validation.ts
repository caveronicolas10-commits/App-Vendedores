import type { Backup } from './backup';
import { PAYMENT_METHOD_LABELS } from './types';

export class BackupError extends Error {}

const damaged = 'El respaldo está incompleto o dañado.';

function check(condition: unknown): asserts condition {
  if (!condition) throw new BackupError(damaged);
}

function positive(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
}

function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

type Row = Backup['tables']['tickets'][number];

function required(row: Row, fields: string[]) {
  for (const key of fields) {
    const value = row[key];
    check(typeof value === 'string' && value.trim().length > 0);
  }
}

function checkId(row: Row, ids: Set<number>) {
  check(positive(row.id) && !ids.has(row.id));
  ids.add(row.id);
}

/** Comprueba las relaciones también en conexiones SQLite sin claves foráneas activas. */
export function validateRows({ tables, schema_version }: Backup) {
  const { profile, tickets, clients, payments } = tables;
  if (profile.length !== 1 || profile[0].id !== 1) {
    throw new BackupError('El respaldo está incompleto: no tiene el perfil del negocio.');
  }
  const p = profile[0];
  required(p, ['business_name', 'seller_name', 'phone', 'document_title', 'primary_color', 'updated_at']);
  check(/^#[0-9a-f]{6}$/i.test(String(p.primary_color)));
  if (schema_version >= 2) check(typeof p.tagline === 'string' && typeof p.routes === 'string');

  const clientIds = new Set<number>();
  const passenger = ['first_name', 'last_name', 'last_name_norm', 'dni', 'created_at', 'updated_at'];
  for (const c of clients) {
    checkId(c, clientIds);
    required(c, passenger);
  }

  const numbers = new Set<number>();
  const remaining = new Map<number, number>();
  for (const t of tickets) {
    required(t, [...passenger, 'origin', 'destination', 'company']);
    check(positive(t.id) && !remaining.has(t.id));
    check(positive(t.number) && t.number < Number.MAX_SAFE_INTEGER && !numbers.has(t.number));
    check(t.client_id === null || (positive(t.client_id) && clientIds.has(t.client_id)));
    check(date(t.departure_date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t.departure_time)));
    check(positive(t.price));
    numbers.add(t.number);
    remaining.set(t.id, t.price);
  }

  const paymentIds = new Set<number>();
  for (const payment of payments) {
    checkId(payment, paymentIds);
    required(payment, ['created_at', 'method']);
    check(Object.hasOwn(PAYMENT_METHOD_LABELS, String(payment.method)));
    check(date(payment.paid_on) && positive(payment.ticket_id) && positive(payment.amount));
    const balance = remaining.get(payment.ticket_id);
    check(balance !== undefined && payment.amount <= balance);
    remaining.set(payment.ticket_id, balance - payment.amount);
  }
}

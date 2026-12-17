import type { SQLiteDatabase } from 'expo-sqlite';

import { toIsoDate, toTime } from '@/lib/format';
import { tripKey } from '@/lib/trips';
import { BackupError, validateRows } from './backup-validation';
import { MIGRATIONS } from './schema';
import { DATA_META_KEYS } from './settings';

/**
 * Respaldo = un archivo JSON con todas las tablas. Sin contraseña (pedido del plan), para
 * compartirlo por WhatsApp o mail. Restaurar reemplaza todos los datos del teléfono.
 */

const BACKUP_APP = 'mis-pasajeros';
/** Versión del formato del archivo (no de la base). Subirla solo si cambia la estructura. */
const BACKUP_FORMAT = 1;

/** Orden de inserción: respeta las referencias (clientes → boletos → pagos). */
const TABLES = ['meta', 'profile', 'clients', 'tickets', 'payments'] as const;
type TableName = (typeof TABLES)[number];
type Row = Record<string, string | number | null>;

export type Backup = {
  app: typeof BACKUP_APP;
  format: number;
  /** PRAGMA user_version de la base que lo generó. */
  schema_version: number;
  created_at: string;
  tables: Record<TableName, Row[]>;
};

export type BackupSummary = {
  createdAt: string;
  businessName: string;
  /** Boletos activos (un pasajero por boleto). */
  passengers: number;
  /** Viajes distintos (fecha + hora + origen + destino) de los boletos activos. */
  trips: number;
  clients: number;
  /** Boletos en la papelera. */
  trash: number;
};

/** Lee todas las tablas de la base. */
export async function createBackup(db: SQLiteDatabase, now: Date = new Date()): Promise<Backup> {
  let version = 0;
  const tables = {} as Record<TableName, Row[]>;
  // La venta y su pago deben pertenecer al mismo instante, incluso al respaldar en segundo plano.
  await db.withExclusiveTransactionAsync(async (txn) => {
    const row = await txn.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    version = row?.user_version ?? 0;
    for (const table of TABLES) {
      tables[table] = await txn.getAllAsync<Row>(`SELECT * FROM ${table} ORDER BY rowid`);
    }
  });
  // De `meta` solo viajan los datos del negocio, no la configuración de este teléfono.
  tables.meta = tables.meta.filter((m) => isDataMetaKey(m.key));
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schema_version: version,
    created_at: now.toISOString(),
    tables,
  };
}

const isDataMetaKey = (key: unknown) => (DATA_META_KEYS as readonly unknown[]).includes(key);

/**
 * "respaldo-mis-pasajeros-2026-10-27.json" (fecha local). Con hora para Drive, donde se guardan
 * varios: "respaldo-mis-pasajeros-2026-10-27-1935.json".
 */
export function backupFileName(createdAt: string, withTime = false): string {
  const d = new Date(createdAt);
  const time = withTime ? `-${toTime(d).replace(':', '')}` : '';
  return `respaldo-mis-pasajeros-${toIsoDate(d)}${time}.json`;
}

export { BackupError };

const NOT_A_BACKUP = 'El archivo no es un respaldo de Mis Pasajeros.';

/**
 * Lee el texto de un archivo de respaldo y lo valida. Tira BackupError con un mensaje para el
 * usuario si el archivo no sirve.
 */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError(NOT_A_BACKUP);
  }
  return validateBackup(data);
}

function validateBackup(data: unknown): Backup {
  if (!data || typeof data !== 'object') throw new BackupError(NOT_A_BACKUP);
  const b = data as Partial<Backup>;
  if (b.app !== BACKUP_APP || typeof b.tables !== 'object' || b.tables === null) {
    throw new BackupError(NOT_A_BACKUP);
  }
  if (
    typeof b.format !== 'number' ||
    b.format > BACKUP_FORMAT ||
    typeof b.schema_version !== 'number' ||
    b.schema_version > MIGRATIONS.length
  ) {
    throw new BackupError(
      'Este respaldo es de una versión más nueva de la app. Actualizá Mis Pasajeros y probá de nuevo.',
    );
  }
  if (b.format !== BACKUP_FORMAT || !Number.isInteger(b.schema_version) || b.schema_version < 1) {
    throw new BackupError('El respaldo tiene una versión inválida.');
  }
  for (const table of TABLES) {
    const rows = b.tables[table];
    if (!Array.isArray(rows) || rows.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) {
      throw new BackupError('El respaldo está incompleto o dañado.');
    }
  }
  validateRows(b as Backup);
  if (typeof b.created_at !== 'string' || isNaN(new Date(b.created_at).getTime())) {
    throw new BackupError('El respaldo está incompleto o dañado.');
  }
  return b as Backup;
}

export function summarizeBackup(b: Backup): BackupSummary {
  const active = b.tables.tickets.filter((t) => t.voided_at === null || t.voided_at === undefined);
  const trips = new Set(
    active.map(
      (t) =>
        `${t.departure_date}|${tripKey({
          departure_time: String(t.departure_time),
          origin: String(t.origin ?? ''),
          destination: String(t.destination ?? ''),
        })}`,
    ),
  );
  return {
    createdAt: b.created_at,
    businessName: String(b.tables.profile[0]?.business_name ?? ''),
    passengers: active.length,
    trips: trips.size,
    clients: b.tables.clients.length,
    trash: b.tables.tickets.length - active.length,
  };
}

/** Compara los datos visibles del boleto, sin depender de los ids internos de cada teléfono. */
const ticketFields = [
  'dni', 'first_name', 'last_name', 'phone', 'sex', 'departure_date', 'departure_time',
  'origin', 'destination', 'company', 'seat', 'price', 'notes', 'voided_at',
];

function paymentKey(p: Row, number: number) {
  return JSON.stringify([number, p.paid_on, p.method, p.amount]);
}

/** Cada pago actual se compara una sola vez, incluso si hay dos señas idénticas. */
export async function restoreImpact(db: SQLiteDatabase, backup: Backup) {
  const current = (await createBackup(db)).tables;
  const saved = backup.tables;
  const byNumber = new Map(saved.tickets.map((t) => [t.number, t]));
  const oldNumbers = new Map(saved.tickets.map((t) => [t.id, Number(t.number)]));
  const currentNumbers = new Map(current.tickets.map((t) => [t.id, Number(t.number)]));
  const available = new Map<string, number>();
  for (const p of saved.payments) {
    const key = paymentKey(p, oldNumbers.get(p.ticket_id)!);
    available.set(key, (available.get(key) ?? 0) + 1);
  }

  let missing = 0;
  let modified = 0;
  let payments = 0;
  let amount = 0;
  const affected = new Set<number>();
  for (const t of current.tickets) {
    const other = byNumber.get(t.number);
    if (!other) missing++;
    else if (ticketFields.some((k) => (t[k] ?? null) !== (other[k] ?? null))) modified++;
    else continue;
    affected.add(Number(t.number));
  }
  for (const p of current.payments) {
    const number = currentNumbers.get(p.ticket_id)!;
    const key = paymentKey(p, number);
    const count = available.get(key) ?? 0;
    if (count > 0) {
      available.set(key, count - 1);
    } else {
      payments++;
      amount += Number(p.amount);
      affected.add(number);
    }
  }
  return { missing, modified, payments, amount, numbers: [...affected].sort((a, b) => a - b) };
}

function safeCounter(value: unknown) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 && n < Number.MAX_SAFE_INTEGER ? n : 1;
}

/**
 * Reemplaza todos los datos por los del respaldo, en una sola transacción: si algo falla no se
 * toca nada. Respaldos de versiones anteriores de la base cargan sus columnas y las nuevas
 * quedan con su valor por defecto.
 */
export async function restoreBackup(db: SQLiteDatabase, b: Backup): Promise<void> {
  validateBackup(b);
  await db.withExclusiveTransactionAsync(async (txn) => {
    // El archivo puede ser anterior a comprobantes que ya se enviaron desde este teléfono.
    const local = await txn.getFirstAsync<{ value: string }>(
      `SELECT value FROM meta WHERE key = 'next_ticket_number'`,
    );
    const dataKeys = DATA_META_KEYS.map(() => '?').join(', ');
    for (const table of [...TABLES].reverse()) {
      // La configuración de este teléfono (Drive, recordatorio) se conserva.
      if (table === 'meta') {
        await txn.runAsync(`DELETE FROM meta WHERE key IN (${dataKeys})`, ...DATA_META_KEYS);
      } else {
        await txn.runAsync(`DELETE FROM ${table}`);
      }
    }
    for (const table of TABLES) {
      // Solo columnas que existen en esta versión de la base (los nombres vienen del archivo).
      const info = await txn.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
      const known = new Set(info.map((c) => c.name));
      const rows =
        table === 'meta' ? b.tables.meta.filter((m) => isDataMetaKey(m.key)) : b.tables[table];
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => known.has(c));
        if (!cols.length) throw new BackupError('El respaldo contiene una fila vacía.');
        await txn.runAsync(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          ...cols.map((c) => row[c] ?? null),
        );
      }
    }
    // El próximo número nunca puede repetir uno del respaldo.
    const max = await txn.getFirstAsync<{ n: number | null }>(
      'SELECT MAX(number) AS n FROM tickets',
    );
    const next = await txn.getFirstAsync<{ value: string }>(
      `SELECT value FROM meta WHERE key = 'next_ticket_number'`,
    );
    const safe = Math.max(safeCounter(local?.value), safeCounter(next?.value), (max?.n ?? 0) + 1);
    await txn.runAsync(
      `INSERT INTO meta (key, value) VALUES ('next_ticket_number', ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      String(safe),
    );
  });
}

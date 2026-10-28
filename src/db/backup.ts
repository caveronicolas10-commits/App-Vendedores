import type { SQLiteDatabase } from 'expo-sqlite';

import { normalize } from '@/lib/format';
import { MIGRATIONS } from './schema';
import { DATA_META_KEYS } from './settings';

/**
 * Respaldo = un archivo JSON con todas las tablas. Sin contraseña (pedido del plan), para
 * compartirlo por WhatsApp o mail. Restaurar reemplaza todos los datos del teléfono.
 */

export const BACKUP_APP = 'mis-pasajeros';
/** Versión del formato del archivo (no de la base). Subirla solo si cambia la estructura. */
export const BACKUP_FORMAT = 1;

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
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const tables = {} as Record<TableName, Row[]>;
  for (const table of TABLES) {
    tables[table] = await db.getAllAsync<Row>(`SELECT * FROM ${table} ORDER BY rowid`);
  }
  // De `meta` solo viajan los datos del negocio, no la configuración de este teléfono.
  tables.meta = tables.meta.filter((m) => isDataMetaKey(m.key));
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schema_version: version?.user_version ?? 0,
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
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = withTime ? `-${pad(d.getHours())}${pad(d.getMinutes())}` : '';
  return `respaldo-mis-pasajeros-${date}${time}.json`;
}

export class BackupError extends Error {}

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
  for (const table of TABLES) {
    const rows = b.tables[table];
    if (!Array.isArray(rows) || rows.some((r) => !r || typeof r !== 'object')) {
      throw new BackupError('El respaldo está incompleto o dañado.');
    }
  }
  if (b.tables.profile.length !== 1) {
    throw new BackupError('El respaldo está incompleto: no tiene el perfil del negocio.');
  }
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
        `${t.departure_date}|${t.departure_time}|${normalize(String(t.origin ?? ''))}|${normalize(String(t.destination ?? ''))}`,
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

/**
 * Boletos de este teléfono (activos o en la papelera) que no están en el respaldo: se perderían
 * al restaurar. Se comparan por número, que es único y nunca se reutiliza.
 */
export async function ticketsLostOnRestore(db: SQLiteDatabase, b: Backup): Promise<number> {
  const inBackup = new Set(b.tables.tickets.map((t) => Number(t.number)));
  const current = await db.getAllAsync<{ number: number }>('SELECT number FROM tickets');
  return current.filter((t) => !inBackup.has(t.number)).length;
}

/**
 * Reemplaza todos los datos por los del respaldo, en una sola transacción: si algo falla no se
 * toca nada. Respaldos de versiones anteriores de la base cargan sus columnas y las nuevas
 * quedan con su valor por defecto.
 */
export async function restoreBackup(db: SQLiteDatabase, b: Backup): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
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
        if (cols.length === 0) continue;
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
    // Un contador que no es número entero (archivo dañado o editado a mano) se ignora.
    const stored = Number(next?.value);
    const safe = Math.max(Number.isInteger(stored) ? stored : 1, (max?.n ?? 0) + 1);
    await txn.runAsync(
      `INSERT INTO meta (key, value) VALUES ('next_ticket_number', ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      String(safe),
    );
  });
}

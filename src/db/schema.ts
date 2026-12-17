import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'mispasajeros.db';

/**
 * Migraciones versionadas con PRAGMA user_version. Cada APK nuevo se instala encima
 * del anterior: NUNCA modificar una migración ya publicada, solo agregar la siguiente.
 */
export const MIGRATIONS: ((db: SQLiteDatabase) => Promise<void>)[] = [
  // 1 — Etapa 1. Incluye pagos y papelera (voided_at) para no rehacer la base en la Etapa 2.
  async (db) => {
    await db.execAsync(`
      CREATE TABLE meta (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      INSERT INTO meta (key, value) VALUES ('next_ticket_number', '1');

      CREATE TABLE profile (
        id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
        business_name TEXT NOT NULL,
        seller_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        payment_alias TEXT NOT NULL DEFAULT '',
        logo TEXT,
        primary_color TEXT NOT NULL,
        document_title TEXT NOT NULL DEFAULT 'Boleto',
        footer_text TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE clients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dni TEXT NOT NULL UNIQUE,
        last_name TEXT NOT NULL,
        first_name TEXT NOT NULL,
        last_name_norm TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        nationality TEXT NOT NULL DEFAULT '',
        sex TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_clients_last_name ON clients (last_name_norm);

      CREATE TABLE tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        number INTEGER NOT NULL UNIQUE,
        client_id INTEGER REFERENCES clients (id) ON DELETE SET NULL,
        last_name TEXT NOT NULL,
        first_name TEXT NOT NULL,
        last_name_norm TEXT NOT NULL,
        dni TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        nationality TEXT NOT NULL DEFAULT '',
        sex TEXT NOT NULL DEFAULT '',
        departure_date TEXT NOT NULL,
        departure_time TEXT NOT NULL,
        company TEXT NOT NULL,
        origin TEXT NOT NULL,
        destination TEXT NOT NULL,
        seat TEXT,
        price INTEGER NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        voided_at TEXT
      );
      CREATE INDEX idx_tickets_date ON tickets (departure_date);
      CREATE INDEX idx_tickets_last_name ON tickets (last_name_norm);
      CREATE INDEX idx_tickets_dni ON tickets (dni);
      CREATE INDEX idx_tickets_client ON tickets (client_id);

      CREATE TABLE payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id INTEGER NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
        amount INTEGER NOT NULL CHECK (amount > 0),
        paid_on TEXT NOT NULL,
        method TEXT NOT NULL CHECK (method IN ('efectivo', 'transferencia', 'mercadopago')),
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_payments_ticket ON payments (ticket_id);
    `);
  },

  // 2 — Boleto estilo talonario: subtítulo del negocio y línea de recorridos.
  async (db) => {
    await db.execAsync(`
      ALTER TABLE profile ADD COLUMN tagline TEXT NOT NULL DEFAULT '';
      ALTER TABLE profile ADD COLUMN routes TEXT NOT NULL DEFAULT '';
    `);
  },

  // 3 — Índices para Caja, calendario, clientes y papelera. No cambia las filas guardadas.
  async (db) => {
    await db.execAsync(`
      CREATE INDEX idx_payments_date ON payments (paid_on, created_at);
      CREATE INDEX idx_payments_ticket_amount ON payments (ticket_id, amount);
      DROP INDEX idx_payments_ticket;
      CREATE INDEX idx_clients_name ON clients (last_name_norm, first_name);
      DROP INDEX idx_clients_last_name;
      CREATE INDEX idx_tickets_trash ON tickets (voided_at) WHERE voided_at IS NOT NULL;
    `);
  },
];

export async function migrateDb(db: SQLiteDatabase) {
  await db.execAsync(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`);
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const migration = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      await migration(db);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
    version++;
  }
}

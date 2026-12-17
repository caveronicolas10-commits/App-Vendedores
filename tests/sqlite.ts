// Base SQLite de Node (en memoria por defecto) con la API que usa la app de expo-sqlite.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDb } from '@/db/schema';

type Params = SQLInputValue[] | [Record<string, SQLInputValue>];

/** migrate: false deja la base vacía, para simular versiones viejas de la app. */
export async function createTestDb({
  migrate = true,
  raw = new DatabaseSync(':memory:'),
} = {}): Promise<SQLiteDatabase> {
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...p: Params) => {
      const r = raw.prepare(sql).run(...(p as SQLInputValue[]));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getFirstAsync: async (sql: string, ...p: Params) =>
      raw.prepare(sql).get(...(p as SQLInputValue[])) ?? null,
    getAllAsync: async (sql: string, ...p: Params) =>
      raw.prepare(sql).all(...(p as SQLInputValue[])),
    withTransactionAsync: async (fn: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
    withExclusiveTransactionAsync: async (fn: (txn: unknown) => Promise<void>) =>
      db.withTransactionAsync(() => fn(db)),
  };
  const typed = db as unknown as SQLiteDatabase;
  if (migrate) await migrateDb(typed);
  return typed;
}

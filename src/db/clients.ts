import type { SQLiteDatabase } from 'expo-sqlite';

import { normalize, nowIso } from '@/lib/format';
import { cleanDni, cleanPhone } from '@/lib/validate';
import type { Client, Passenger } from './types';

const CLIENT_COLUMNS = `
  c.id, c.dni, c.last_name, c.first_name, c.phone, c.nationality, c.sex, c.notes,
  c.created_at, c.updated_at,
  (SELECT COUNT(*) FROM tickets t WHERE t.client_id = c.id AND t.voided_at IS NULL) AS ticket_count`;

export async function searchClients(db: SQLiteDatabase, query: string): Promise<Client[]> {
  const q = query.trim();
  const order = `ORDER BY c.last_name_norm, c.first_name LIMIT 300`;
  if (!q) return db.getAllAsync<Client>(`SELECT ${CLIENT_COLUMNS} FROM clients c ${order}`);

  const dni = cleanDni(q);
  if (/^\d+$/.test(dni)) {
    return db.getAllAsync<Client>(
      `SELECT ${CLIENT_COLUMNS} FROM clients c WHERE c.dni LIKE ? ${order}`,
      `%${dni}%`,
    );
  }
  return db.getAllAsync<Client>(
    `SELECT ${CLIENT_COLUMNS} FROM clients c WHERE c.last_name_norm LIKE ? ${order}`,
    `%${normalize(q)}%`,
  );
}

export async function getClient(db: SQLiteDatabase, id: number): Promise<Client | null> {
  return db.getFirstAsync<Client>(`SELECT ${CLIENT_COLUMNS} FROM clients c WHERE c.id = ?`, id);
}

/** true si el DNI ya pertenece a otro cliente. */
export async function dniTakenByOther(db: SQLiteDatabase, dni: string, clientId: number) {
  const row = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM clients WHERE dni = ? AND id <> ?`,
    cleanDni(dni),
    clientId,
  );
  return row !== null;
}

/** Edita la ficha. Los boletos ya emitidos conservan los datos con que se escribieron. */
export async function updateClient(
  db: SQLiteDatabase,
  id: number,
  c: Passenger & { notes: string },
) {
  await db.runAsync(
    `UPDATE clients SET dni = ?, last_name = ?, first_name = ?, last_name_norm = ?, phone = ?,
                        nationality = ?, sex = ?, notes = ?, updated_at = ?
      WHERE id = ?`,
    cleanDni(c.dni),
    c.last_name.trim(),
    c.first_name.trim(),
    normalize(c.last_name),
    cleanPhone(c.phone),
    c.nationality.trim(),
    c.sex,
    c.notes.trim(),
    nowIso(),
    id,
  );
}

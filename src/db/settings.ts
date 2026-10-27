import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Valores sueltos guardados en la tabla `meta`.
 *
 * Solo `next_ticket_number` es un dato del negocio y viaja en el respaldo. El resto es de este
 * teléfono (cuenta de Drive, frecuencia, fechas de respaldo, recordatorio): no se exporta y
 * restaurar un respaldo no lo pisa.
 */
export const DATA_META_KEYS = ['next_ticket_number'] as const;

export const SETTINGS = {
  /** Mail de la cuenta de Google conectada; vacío = Drive no conectado. */
  driveAccount: 'drive_account',
  /** Cada cuántos días sube el respaldo automático (1, 3 o 7). */
  driveFrequencyDays: 'drive_frequency_days',
  /** Id de la carpeta "Mis Pasajeros" en Drive. */
  driveFolderId: 'drive_folder_id',
  lastDriveBackupAt: 'last_drive_backup_at',
  /** Último error del respaldo automático: "<fecha ISO>|<mensaje>". */
  lastDriveError: 'last_drive_error',
  /** Último respaldo de cualquier tipo (archivo o Drive). */
  lastBackupAt: 'last_backup_at',
  /** Primera vez que se abrió la app: cuenta para el recordatorio si nunca hubo respaldo. */
  firstOpenAt: 'first_open_at',
  /** "Recordarme mañana": fecha (AAAA-MM-DD) desde la que el recordatorio vuelve a salir. */
  reminderSnoozedUntil: 'backup_reminder_snoozed_until',
} as const;

export type SettingKey = (typeof SETTINGS)[keyof typeof SETTINGS];

export async function getSetting(db: SQLiteDatabase, key: SettingKey): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM meta WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: SettingKey, value: string | null) {
  if (value === null) {
    await db.runAsync('DELETE FROM meta WHERE key = ?', key);
  } else {
    await db.runAsync(
      `INSERT INTO meta (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      key,
      value,
    );
  }
}

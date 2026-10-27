import type { SQLiteDatabase } from 'expo-sqlite';

import { backupFileName, createBackup, parseBackup, type Backup } from '@/db/backup';
import { getSetting, setSetting, SETTINGS } from '@/db/settings';
import {
  DRIVE_KEEP,
  isDriveBackupDue,
  parseFrequency,
  shouldShowReminder,
  snoozeUntilTomorrow,
} from './backup-schedule';
import type { DriveClient, DriveFile } from './drive';

/** Lo que se usa del cliente de Drive (en las pruebas se reemplaza por uno simulado). */
export type DriveApi = Pick<DriveClient, 'ensureFolder' | 'upload' | 'prune' | 'list' | 'download'>;

export type DriveState = {
  account: string | null;
  frequencyDays: number;
  lastDriveBackupAt: string | null;
  lastError: { at: string; message: string } | null;
};

export async function getDriveState(db: SQLiteDatabase): Promise<DriveState> {
  const error = await getSetting(db, SETTINGS.lastDriveError);
  const [at, ...rest] = (error ?? '').split('|');
  return {
    account: (await getSetting(db, SETTINGS.driveAccount)) || null,
    frequencyDays: parseFrequency(await getSetting(db, SETTINGS.driveFrequencyDays)),
    lastDriveBackupAt: await getSetting(db, SETTINGS.lastDriveBackupAt),
    lastError: error ? { at, message: rest.join('|') } : null,
  };
}

/** Guarda la cuenta conectada (frecuencia por defecto: cada 1 día) o la borra al desconectar. */
export async function setDriveAccount(db: SQLiteDatabase, account: string | null) {
  await setSetting(db, SETTINGS.driveAccount, account);
  if (!account) {
    await setSetting(db, SETTINGS.driveFolderId, null);
    await setSetting(db, SETTINGS.lastDriveError, null);
  }
}

export async function setDriveFrequency(db: SQLiteDatabase, days: number) {
  await setSetting(db, SETTINGS.driveFrequencyDays, String(parseFrequency(String(days))));
}

/**
 * Sube un respaldo a la carpeta "Mis Pasajeros" de Drive y deja solo los últimos 10.
 * Tira error si no se pudo subir.
 */
export async function backupToDrive(
  db: SQLiteDatabase,
  drive: DriveApi,
  now: Date = new Date(),
): Promise<DriveFile> {
  const backup = await createBackup(db, now);
  const folderId = await drive.ensureFolder(await getSetting(db, SETTINGS.driveFolderId));
  await setSetting(db, SETTINGS.driveFolderId, folderId);
  const file = await drive.upload(
    folderId,
    backupFileName(backup.created_at, true),
    JSON.stringify(backup),
  );
  await setSetting(db, SETTINGS.lastDriveBackupAt, now.toISOString());
  await setSetting(db, SETTINGS.lastBackupAt, now.toISOString());
  await setSetting(db, SETTINGS.lastDriveError, null);
  try {
    await drive.prune(folderId, DRIVE_KEEP);
  } catch {
    // El respaldo ya subió; limpiar los viejos se reintenta la próxima vez.
  }
  return file;
}

/**
 * Al abrir la app: si Drive está conectado y toca según la frecuencia, sube el respaldo sin
 * molestar. Si falla (sin internet, permiso vencido) guarda el error y se reintenta la próxima
 * vez que se abra. Nunca tira error.
 */
export async function runAutoBackupIfDue(
  db: SQLiteDatabase,
  drive: DriveApi | null,
  now: Date = new Date(),
): Promise<'skipped' | 'done' | 'failed'> {
  if (!drive) return 'skipped';
  const state = await getDriveState(db);
  if (!state.account) return 'skipped';
  if (!isDriveBackupDue(state.lastDriveBackupAt, state.frequencyDays, now)) return 'skipped';
  try {
    await backupToDrive(db, drive, now);
    return 'done';
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await setSetting(db, SETTINGS.lastDriveError, `${now.toISOString()}|${message}`);
    return 'failed';
  }
}

export async function listDriveBackups(db: SQLiteDatabase, drive: DriveApi) {
  const folderId = await drive.ensureFolder(await getSetting(db, SETTINGS.driveFolderId));
  await setSetting(db, SETTINGS.driveFolderId, folderId);
  return drive.list(folderId);
}

/** Baja un respaldo de Drive y lo valida (tira BackupError si no sirve). */
export async function downloadDriveBackup(drive: DriveApi, fileId: string): Promise<Backup> {
  return parseBackup(await drive.download(fileId));
}

/** Respaldo manual por archivo hecho: cuenta para el recordatorio. */
export async function markManualBackup(db: SQLiteDatabase, now: Date = new Date()) {
  await setSetting(db, SETTINGS.lastBackupAt, now.toISOString());
}

/** ¿Mostrar el recordatorio? La primera vez que se abre la app empieza a contar los 7 días. */
export async function checkReminder(db: SQLiteDatabase, now: Date = new Date()) {
  let firstOpenAt = await getSetting(db, SETTINGS.firstOpenAt);
  if (!firstOpenAt) {
    firstOpenAt = now.toISOString();
    await setSetting(db, SETTINGS.firstOpenAt, firstOpenAt);
  }
  return shouldShowReminder(
    {
      lastBackupAt: await getSetting(db, SETTINGS.lastBackupAt),
      firstOpenAt,
      snoozedUntil: await getSetting(db, SETTINGS.reminderSnoozedUntil),
    },
    now,
  );
}

/** "Recordarme mañana". */
export async function snoozeReminder(db: SQLiteDatabase, now: Date = new Date()) {
  await setSetting(db, SETTINGS.reminderSnoozedUntil, snoozeUntilTomorrow(now));
}

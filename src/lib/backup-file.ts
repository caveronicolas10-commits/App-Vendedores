import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { backupFileName, createBackup, parseBackup, type Backup } from '@/db/backup';
import { markManualBackup } from './drive-backup';

/**
 * Guarda el respaldo en un archivo y abre el menú de compartir: el vendedor elige dónde
 * guardarlo (WhatsApp, mail, Drive, Archivos…).
 */
export async function exportBackupFile(db: SQLiteDatabase): Promise<void> {
  const backup = await createBackup(db);
  const file = new File(Paths.cache, backupFileName(backup.created_at));
  if (file.exists) file.delete();
  await file.write(JSON.stringify(backup));
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este teléfono no permite compartir archivos.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Guardar o enviar respaldo',
  });
  // Cuenta para el recordatorio de 7 días.
  await markManualBackup(db);
}

/**
 * Abre el selector de archivos y lee el respaldo elegido. Devuelve null si se canceló;
 * tira BackupError si el archivo no es un respaldo válido.
 */
export async function pickBackupFile(): Promise<Backup | null> {
  // Cualquier tipo: según desde dónde se guardó (WhatsApp, mail) el archivo puede venir
  // sin el tipo "json". El contenido se valida al leerlo.
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  return parseBackup(await picked.result.text());
}

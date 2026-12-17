import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Alert } from 'react-native';

import { backupFileName, createBackup, parseBackup, type Backup } from '@/db/backup';
import { markManualBackup } from './drive-backup';

/**
 * Guarda el respaldo en un archivo y abre el menú de compartir: el vendedor elige dónde
 * guardarlo (WhatsApp, mail, Drive, Archivos…).
 */
export async function exportBackupFile(db: SQLiteDatabase): Promise<boolean> {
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
  // El selector de Android también vuelve sin error cuando se cancela.
  const saved = await new Promise<boolean>((resolve) => {
    Alert.alert(
      '¿Guardaste o enviaste el respaldo?',
      'Solo si lo confirmás vamos a actualizar la fecha del último respaldo.',
      [
        { text: 'No', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Sí, lo guardé', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
  if (saved) await markManualBackup(db);
  return saved;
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

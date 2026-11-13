import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSetting, SETTINGS } from '@/db/settings';
import { exportBackupFile } from '@/lib/backup-file';
import { REMINDER_DAYS } from '@/lib/backup-schedule';
import {
  backupToDrive,
  checkReminder,
  getDriveState,
  runAutoBackupIfDue,
  snoozeReminder,
} from '@/lib/drive-backup';
import { formatDateOf } from '@/lib/format';
import { driveClient } from '@/lib/google';
import { useProfile } from '@/lib/profile-context';
import { alpha, colors, fontSizes, radii } from '@/lib/theme';
import { Button } from './ui';

/**
 * Al abrir la app (y al volver a ella): sube el respaldo automático a Drive si toca y, si
 * pasaron 7 días sin ningún respaldo, muestra el recordatorio.
 */
export function BackupWatcher() {
  const db = useSQLiteContext();
  const running = useRef(false);
  const [reminder, setReminder] = useState<{ lastBackupAt: string | null } | null>(null);

  useEffect(() => {
    const check = async () => {
      if (running.current) return;
      running.current = true;
      try {
        await runAutoBackupIfDue(db, driveClient());
        if (await checkReminder(db)) {
          setReminder({ lastBackupAt: await getSetting(db, SETTINGS.lastBackupAt) });
        }
      } catch {
        // Nunca debe frenar el uso de la app.
      } finally {
        running.current = false;
      }
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, [db]);

  if (!reminder) return null;
  return <BackupReminder lastBackupAt={reminder.lastBackupAt} onClose={() => setReminder(null)} />;
}

function BackupReminder({
  lastBackupAt,
  onClose,
}: {
  lastBackupAt: string | null;
  onClose: () => void;
}) {
  const db = useSQLiteContext();
  const { accent } = useProfile();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  // Con Drive conectado sube ahí; si no se puede (o no hay Drive), guarda el archivo.
  const backupNow = async () => {
    setBusy(true);
    try {
      const drive = driveClient();
      if (drive && (await getDriveState(db)).account) {
        try {
          await backupToDrive(db, drive);
          onClose();
          Alert.alert('Respaldo hecho', 'Tus datos quedaron guardados en Google Drive.');
          return;
        } catch {
          // Sin internet o sin permiso: se ofrece el archivo.
        }
      }
      await exportBackupFile(db);
      onClose();
    } catch (e) {
      Alert.alert('No se pudo hacer el respaldo', String(e));
    } finally {
      setBusy(false);
    }
  };

  const later = async () => {
    await snoozeReminder(db);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={later}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={[styles.icon, { backgroundColor: alpha(accent, 0.12) }]}>
            <Ionicons name="cloud-upload-outline" size={34} color={accent} />
          </View>
          <Text style={styles.title}>Hacé un respaldo de tus datos</Text>
          <Text style={styles.text}>
            {lastBackupAt
              ? `Tu último respaldo fue el ${formatDateOf(lastBackupAt)}.`
              : 'Todavía no hiciste ningún respaldo.'}{' '}
            Pasaron {REMINDER_DAYS} días o más. Si perdés o cambiás el teléfono, el respaldo es la
            única forma de recuperar tus boletos.
          </Text>
          <Button
            title="Hacer respaldo ahora"
            icon="cloud-upload-outline"
            onPress={backupNow}
            loading={busy}
          />
          <Button
            title="Recordarme mañana"
            variant="secondary"
            onPress={later}
            disabled={busy}
            color={colors.muted}
            style={{ marginTop: 10 }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    padding: 24,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: { fontSize: fontSizes.heading, fontWeight: '800', color: colors.text, textAlign: 'center' },
  text: {
    fontSize: fontSizes.bodyLarge,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 20,
  },
});

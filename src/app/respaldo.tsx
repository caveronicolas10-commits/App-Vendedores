import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chips, Section, type IconName } from '@/components/ui';
import {
  BackupError,
  restoreBackup,
  summarizeBackup,
  ticketsLostOnRestore,
  type Backup,
} from '@/db/backup';
import { exportBackupFile, pickBackupFile } from '@/lib/backup-file';
import { DRIVE_FREQUENCIES, DRIVE_KEEP } from '@/lib/backup-schedule';
import type { DriveFile } from '@/lib/drive';
import {
  backupToDrive,
  downloadDriveBackup,
  getDriveState,
  listDriveBackups,
  setDriveAccount,
  setDriveFrequency,
  type DriveState,
} from '@/lib/drive-backup';
import { formatDate, toIsoDate, toTime } from '@/lib/format';
import { connectGoogleDrive, disconnectGoogleDrive, driveClient, googleStatus } from '@/lib/google';
import { rescheduleAvisos } from '@/lib/notifications';
import { useProfile } from '@/lib/profile-context';
import { colors } from '@/lib/theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dateTime = (iso: string) => {
  const d = new Date(iso);
  return `${formatDate(toIsoDate(d))} ${toTime(d)} h`;
};
const FREQUENCY_OPTIONS = DRIVE_FREQUENCIES.map((d) => ({
  value: String(d),
  label: d === 1 ? 'Cada día' : `Cada ${d} días`,
}));

type Busy = 'export' | 'import' | 'connect' | 'upload' | 'drive-list' | null;

/** Respaldo: automático en Google Drive y manual por archivo (sin contraseña). */
export default function Respaldo() {
  const db = useSQLiteContext();
  const { reload } = useProfile();
  const [busy, setBusy] = useState<Busy>(null);
  const [drive, setDrive] = useState<DriveState | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFile[] | null>(null);
  const status = googleStatus();

  const loadDrive = useCallback(async () => setDrive(await getDriveState(db)), [db]);
  useFocusEffect(
    useCallback(() => {
      loadDrive();
    }, [loadDrive]),
  );

  // --- Restaurar (archivo o Drive): confirmación con fecha, pasajeros, viajes y pérdidas ---

  const restaurar = async (backup: Backup) => {
    setBusy('import');
    try {
      await restoreBackup(db, backup);
      await reload();
      // Los avisos ya programados eran de los datos anteriores.
      await rescheduleAvisos(db).catch(() => {});
      Alert.alert('Datos restaurados', 'Ya tenés en este teléfono los datos del respaldo.', [
        { text: 'OK', onPress: () => router.dismissAll() },
      ]);
    } catch (e) {
      Alert.alert(
        'No se pudo restaurar',
        `No se cambió nada en este teléfono.\n\n${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setBusy(null);
    }
  };

  const confirmRestore = async (backup: Backup) => {
    const s = summarizeBackup(backup);
    const lost = await ticketsLostOnRestore(db, backup);
    const created = new Date(s.createdAt);
    const lines = [
      `Respaldo de ${s.businessName}`,
      `del ${formatDate(toIsoDate(created))} a las ${toTime(created)} h.`,
      '',
      `• ${plural(s.passengers, 'pasajero', 'pasajeros')} en ${plural(s.trips, 'viaje', 'viajes')}`,
      `• ${plural(s.clients, 'cliente', 'clientes')}`,
      s.trash > 0 ? `• ${plural(s.trash, 'boleto', 'boletos')} en la papelera` : null,
      '',
      'Va a reemplazar TODOS los datos de este teléfono: perfil, boletos, pagos y clientes.',
      lost > 0
        ? `\n⚠️ Se van a perder ${plural(lost, 'boleto', 'boletos')} de este teléfono que no ${lost === 1 ? 'está' : 'están'} en el respaldo.`
        : null,
    ].filter((l) => l !== null);

    Alert.alert('¿Restaurar este respaldo?', lines.join('\n'), [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Restaurar', style: 'destructive', onPress: () => restaurar(backup) },
    ]);
  };

  // --- Por archivo ---

  const exportar = async () => {
    setBusy('export');
    try {
      await exportBackupFile(db);
    } catch (e) {
      Alert.alert('No se pudo crear el respaldo', String(e));
    } finally {
      setBusy(null);
    }
  };

  const importar = async () => {
    setBusy('import');
    try {
      const backup = await pickBackupFile();
      setBusy(null);
      if (backup) await confirmRestore(backup);
    } catch (e) {
      setBusy(null);
      Alert.alert('No se puede usar ese archivo', e instanceof BackupError ? e.message : String(e));
    }
  };

  // --- Google Drive ---

  const conectar = async () => {
    setBusy('connect');
    try {
      const account = await connectGoogleDrive();
      if (!account) return;
      await setDriveAccount(db, account);
      await loadDrive();
      // Primer respaldo enseguida, para que el vendedor vea que funciona.
      const client = driveClient();
      if (client) {
        setBusy('upload');
        await backupToDrive(db, client);
        await loadDrive();
      }
      Alert.alert('Google Drive conectado', 'Ya se subió el primer respaldo a tu Drive.');
    } catch (e) {
      Alert.alert('No se pudo conectar Google Drive', e instanceof Error ? e.message : String(e));
      await loadDrive();
    } finally {
      setBusy(null);
    }
  };

  const subirAhora = async () => {
    const client = driveClient();
    if (!client) return Alert.alert('Google Drive', 'Volvé a conectar tu cuenta de Google.');
    setBusy('upload');
    try {
      await backupToDrive(db, client);
      Alert.alert('Respaldo subido', 'Tus datos quedaron guardados en Google Drive.');
    } catch (e) {
      Alert.alert(
        'No se pudo subir',
        `Revisá la conexión a internet.\n\n${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setBusy(null);
      await loadDrive();
    }
  };

  const verRespaldosDrive = async () => {
    const client = driveClient();
    if (!client) return Alert.alert('Google Drive', 'Volvé a conectar tu cuenta de Google.');
    setBusy('drive-list');
    try {
      setDriveFiles(await listDriveBackups(db, client));
    } catch (e) {
      Alert.alert(
        'No se pudieron ver los respaldos',
        `Revisá la conexión a internet.\n\n${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setBusy(null);
    }
  };

  const elegirDeDrive = async (file: DriveFile) => {
    const client = driveClient();
    if (!client) return;
    setDriveFiles(null);
    setBusy('import');
    try {
      const backup = await downloadDriveBackup(client, file.id);
      setBusy(null);
      await confirmRestore(backup);
    } catch (e) {
      setBusy(null);
      Alert.alert(
        'No se pudo usar ese respaldo',
        e instanceof BackupError ? e.message : `Revisá la conexión a internet.\n\n${String(e)}`,
      );
    }
  };

  const desconectar = () =>
    Alert.alert(
      'Desconectar Google Drive',
      'Se deja de subir el respaldo automático. Los respaldos que ya están en tu Drive no se borran.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: async () => {
            await disconnectGoogleDrive();
            await setDriveAccount(db, null);
            await loadDrive();
          },
        },
      ],
    );

  const cambiarFrecuencia = async (value: string) => {
    await setDriveFrequency(db, Number(value));
    await loadDrive();
  };

  // Un error viejo (anterior al último respaldo bueno) no se muestra.
  const showError =
    drive?.lastError && (!drive.lastDriveBackupAt || drive.lastError.at > drive.lastDriveBackupAt);

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Section title="Respaldo automático en Google Drive">
        {status === 'unavailable' ? (
          <Info
            icon="logo-google"
            text="Disponible en la app instalada (APK). En Expo Go no se puede conectar Google."
          />
        ) : status === 'unconfigured' ? (
          <Info
            icon="logo-google"
            text="Esta versión de la app todavía no tiene configurado el acceso a Google Drive."
          />
        ) : !drive?.account ? (
          <>
            <Info
              icon="logo-google"
              text={`Conectá tu cuenta de Google y la app sube un respaldo a tu Drive cada cierto tiempo, sola, al abrirla. Se guardan los últimos ${DRIVE_KEEP} en la carpeta "Mis Pasajeros". La app solo ve esos archivos, no el resto de tu Drive.`}
            />
            <Button
              title="Conectar Google Drive"
              icon="logo-google"
              onPress={conectar}
              loading={busy === 'connect' || busy === 'upload'}
              disabled={busy !== null}
            />
          </>
        ) : (
          <>
            <View style={styles.account}>
              <Ionicons name="checkmark-circle" size={22} color={colors.success} />
              <View style={{ flex: 1 }}>
                <Text style={styles.accountText} numberOfLines={1}>
                  {drive.account}
                </Text>
                <Text style={styles.meta}>
                  {drive.lastDriveBackupAt
                    ? `Último respaldo en Drive: ${dateTime(drive.lastDriveBackupAt)}`
                    : 'Todavía no se subió ningún respaldo'}
                </Text>
              </View>
            </View>
            {showError ? (
              <View style={styles.error}>
                <Ionicons name="alert-circle" size={18} color={colors.warning} />
                <Text style={styles.errorText}>
                  No se pudo subir el {dateTime(drive.lastError!.at)}. Se vuelve a intentar al abrir
                  la app (revisá que haya internet).
                </Text>
              </View>
            ) : null}
            <Chips
              label="Subir un respaldo"
              options={FREQUENCY_OPTIONS}
              value={String(drive.frequencyDays)}
              onChange={cambiarFrecuencia}
            />
            <Text style={styles.hint}>
              Se sube la primera vez que abrís la app cuando corresponde. Se guardan los últimos{' '}
              {DRIVE_KEEP}.
            </Text>
            <View style={styles.row}>
              <Button
                title="Subir ahora"
                icon="cloud-upload-outline"
                variant="soft"
                size="small"
                onPress={subirAhora}
                loading={busy === 'upload'}
                disabled={busy !== null}
                style={{ flex: 1 }}
              />
              <Button
                title="Restaurar de Drive"
                icon="cloud-download-outline"
                variant="soft"
                size="small"
                onPress={verRespaldosDrive}
                loading={busy === 'drive-list'}
                disabled={busy !== null}
                style={{ flex: 1 }}
              />
            </View>
            <Pressable onPress={desconectar} style={styles.disconnect} hitSlop={6}>
              <Text style={styles.disconnectText}>Desconectar Google Drive</Text>
            </Pressable>
          </>
        )}
      </Section>

      <Section title="Respaldo por archivo">
        <Info
          icon="document-outline"
          text="Guarda todos tus datos en un archivo: perfil, boletos, pagos, clientes y papelera. Mandátelo por WhatsApp o mail para tenerlo fuera del teléfono."
        />
        <Button
          title="Hacer respaldo ahora"
          icon="share-outline"
          onPress={exportar}
          loading={busy === 'export'}
          disabled={busy !== null}
        />
        <View style={{ height: 16 }} />
        <Info
          icon="folder-open-outline"
          text="Restaurar reemplaza todos los datos de este teléfono por los de un respaldo. Antes te muestra qué tiene y si se pierde algo."
        />
        <Button
          title="Restaurar desde un archivo"
          icon="folder-open-outline"
          variant="secondary"
          onPress={importar}
          loading={busy === 'import'}
          disabled={busy !== null}
        />
      </Section>

      <DrivePicker files={driveFiles} onClose={() => setDriveFiles(null)} onPick={elegirDeDrive} />
    </ScrollView>
  );
}

/** Lista de respaldos en Drive para elegir cuál restaurar. */
function DrivePicker({
  files,
  onClose,
  onPick,
}: {
  files: DriveFile[] | null;
  onClose: () => void;
  onPick: (f: DriveFile) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={files !== null} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <Text style={styles.sheetTitle}>Respaldos en Google Drive</Text>
          {files === null ? (
            <ActivityIndicator />
          ) : (
            <FlatList
              data={files}
              keyExtractor={(f) => f.id}
              style={{ maxHeight: 420 }}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              renderItem={({ item, index }) => (
                <Pressable
                  onPress={() => onPick(item)}
                  style={({ pressed }) => [styles.file, pressed && { opacity: 0.6 }]}>
                  <Ionicons name="document-text-outline" size={22} color={colors.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fileTitle}>{dateTime(item.createdTime)}</Text>
                    <Text style={styles.meta}>
                      {index === 0 ? 'El más reciente · ' : ''}
                      {item.size ? `${Math.max(1, Math.round(Number(item.size) / 1024))} KB` : ''}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.faint} />
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={styles.meta}>Todavía no hay respaldos en tu Drive.</Text>
              }
            />
          )}
          <Button
            title="Cerrar"
            variant="secondary"
            onPress={onClose}
            color={colors.muted}
            style={{ marginTop: 12 }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Info({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={22} color={colors.muted} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  info: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  infoText: { flex: 1, fontSize: 14, color: colors.muted, lineHeight: 20 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  accountText: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  hint: { fontSize: 13, color: colors.muted, marginTop: -6, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 8 },
  error: {
    flexDirection: 'row',
    gap: 6,
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  errorText: { flex: 1, fontSize: 13, color: '#92400E' },
  disconnect: { alignItems: 'center', paddingTop: 16 },
  disconnectText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 41, 66, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 12 },
  separator: { height: 1, backgroundColor: colors.hairline },
  file: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  fileTitle: { fontSize: 15, fontWeight: '600', color: colors.strong },
});

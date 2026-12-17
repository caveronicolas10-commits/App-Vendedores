import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button, Chips, Info, Section } from '@/components/ui';
import {
  BackupError,
  restoreBackup,
  summarizeBackup,
  restoreImpact,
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
import { formatDateOf, formatMoney, plural, toTime } from '@/lib/format';
import { connectGoogleDrive, disconnectGoogleDrive, driveClient, googleStatus } from '@/lib/google';
import { rescheduleAvisos } from '@/lib/notifications';
import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes, radii } from '@/lib/theme';

const dateTime = (iso: string) => {
  const d = new Date(iso);
  return `${formatDateOf(d)} ${toTime(d)} h`;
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

  const restore = async (backup: Backup) => {
    setBusy('import');
    try {
      await restoreBackup(db, backup);
    } catch (e) {
      setBusy(null);
      Alert.alert(
        'No se pudo restaurar',
        `No se cambió nada en este teléfono.\n\n${e instanceof Error ? e.message : String(e)}`,
      );
      return;
    }
    try {
      await reload();
      await rescheduleAvisos(db).catch(() => {});
      Alert.alert('Datos restaurados', 'Ya tenés en este teléfono los datos del respaldo.', [
        { text: 'OK', onPress: () => router.dismissAll() },
      ]);
    } catch {
      Alert.alert('Datos restaurados', 'Volvé a abrir la app para actualizar el perfil.');
    } finally {
      setBusy(null);
    }
  };

  const confirmRestore = async (backup: Backup) => {
    const s = summarizeBackup(backup);
    const { missing, modified, payments, amount, numbers } = await restoreImpact(db, backup);
    const created = new Date(s.createdAt);
    const lines = [
      `Respaldo de ${s.businessName}`,
      `del ${formatDateOf(created)} a las ${toTime(created)} h.`,
      '',
      `• ${plural(s.passengers, 'pasajero', 'pasajeros')} en ${plural(s.trips, 'viaje', 'viajes')}`,
      `• ${plural(s.clients, 'cliente', 'clientes')}`,
      s.trash > 0 ? `• ${plural(s.trash, 'boleto', 'boletos')} en la papelera` : null,
      '',
      'Va a reemplazar TODOS los datos de este teléfono: perfil, boletos, pagos y clientes.',
      missing ? `⚠️ Se perderán ${plural(missing, 'boleto', 'boletos')} de este teléfono.` : null,
      modified ? `• Boletos con datos diferentes: ${modified}.` : null,
      payments
        ? `⚠️ Cobros actuales que se perderán o cambiarán: ${payments} por ${formatMoney(amount)}.`
        : null,
      numbers.length
        ? `Números afectados: ${numbers.slice(0, 10).join(', ')}${numbers.length > 10 ? '…' : ''}.`
        : null,
    ].filter((l) => l !== null);

    Alert.alert('¿Restaurar este respaldo?', lines.join('\n'), [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Restaurar', style: 'destructive', onPress: () => restore(backup) },
    ]);
  };

  // --- Por archivo ---

  const exportFile = async () => {
    setBusy('export');
    try {
      await exportBackupFile(db);
    } catch (e) {
      Alert.alert('No se pudo crear el respaldo', String(e));
    } finally {
      setBusy(null);
    }
  };

  const importFile = async () => {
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

  const connect = async () => {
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

  const uploadNow = async () => {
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

  const showDriveBackups = async () => {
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

  const pickFromDrive = async (file: DriveFile) => {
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

  const disconnect = () =>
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

  const changeFrequency = async (value: string) => {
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
              onPress={connect}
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
              onChange={changeFrequency}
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
                onPress={uploadNow}
                loading={busy === 'upload'}
                disabled={busy !== null}
                style={{ flex: 1 }}
              />
              <Button
                title="Restaurar de Drive"
                icon="cloud-download-outline"
                variant="soft"
                size="small"
                onPress={showDriveBackups}
                loading={busy === 'drive-list'}
                disabled={busy !== null}
                style={{ flex: 1 }}
              />
            </View>
            <Pressable onPress={disconnect} style={styles.disconnect} hitSlop={6}>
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
          onPress={exportFile}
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
          onPress={importFile}
          loading={busy === 'import'}
          disabled={busy !== null}
        />
      </Section>

      <DrivePicker files={driveFiles} onClose={() => setDriveFiles(null)} onPick={pickFromDrive} />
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
  return (
    <BottomSheet visible={files !== null} onClose={onClose} closeOnBackdrop>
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
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  account: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  accountText: { fontSize: fontSizes.bodyLarge, fontWeight: '700', color: colors.text },
  meta: { fontSize: fontSizes.label, color: colors.muted, marginTop: 2 },
  hint: { fontSize: fontSizes.label, color: colors.muted, marginTop: -6, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 8 },
  error: {
    flexDirection: 'row',
    gap: 6,
    padding: 10,
    borderRadius: radii.tile,
    marginBottom: 14,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  errorText: { flex: 1, fontSize: fontSizes.label, color: colors.warningText },
  disconnect: { alignItems: 'center', paddingTop: 16 },
  disconnectText: { color: colors.danger, fontSize: fontSizes.body, fontWeight: '600' },
  sheetTitle: { fontSize: fontSizes.title, fontWeight: '800', color: colors.text, marginBottom: 12 },
  separator: { height: 1, backgroundColor: colors.hairline },
  file: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  fileTitle: { fontSize: fontSizes.bodyLarge, fontWeight: '600', color: colors.strong },
});

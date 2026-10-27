import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Section } from '@/components/ui';
import {
  BackupError,
  restoreBackup,
  summarizeBackup,
  ticketsLostOnRestore,
  type Backup,
} from '@/db/backup';
import { exportBackupFile, pickBackupFile } from '@/lib/backup-file';
import { formatDate, toIsoDate, toTime } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { colors } from '@/lib/theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Respaldo y recuperación por archivo (sin contraseña). */
export default function Respaldo() {
  const db = useSQLiteContext();
  const { reload } = useProfile();
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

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

  const restaurar = async (backup: Backup) => {
    setBusy('import');
    try {
      await restoreBackup(db, backup);
      await reload();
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

  const importar = async () => {
    setBusy('import');
    let backup: Backup | null;
    try {
      backup = await pickBackupFile();
    } catch (e) {
      setBusy(null);
      Alert.alert('No se puede usar ese archivo', e instanceof BackupError ? e.message : String(e));
      return;
    }
    if (!backup) {
      setBusy(null);
      return;
    }

    // Confirmación: fecha, pasajeros y viajes del respaldo, y qué se perdería.
    const s = summarizeBackup(backup);
    const lost = await ticketsLostOnRestore(db, backup);
    setBusy(null);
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

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Section title="Hacer un respaldo">
        <Info
          icon="cloud-upload-outline"
          text="Guarda todos tus datos en un archivo: perfil, boletos, pagos, clientes y papelera. Mandátelo por WhatsApp o mail para tenerlo fuera del teléfono."
        />
        <Button
          title="Hacer respaldo ahora"
          icon="cloud-upload-outline"
          onPress={exportar}
          loading={busy === 'export'}
          disabled={busy !== null}
        />
      </Section>

      <Section title="Restaurar">
        <Info
          icon="cloud-download-outline"
          text="Reemplaza todos los datos de este teléfono por los de un archivo de respaldo. Antes de hacerlo te muestra qué tiene el archivo y si se pierde algo."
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
    </ScrollView>
  );
}

function Info({
  icon,
  text,
}: {
  icon: 'cloud-upload-outline' | 'cloud-download-outline';
  text: string;
}) {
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
});

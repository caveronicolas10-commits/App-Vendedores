import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Button, Section, TimeField, type IconName } from '@/components/ui';
import { getAvisosConfig, setAvisoTime } from '@/db/settings';
import {
  AVISOS_DAYS,
  DEFAULT_RESUMEN_TIME,
  DEFAULT_SALDOS_TIME,
  type AvisosConfig,
} from '@/lib/avisos';
import {
  avisosPermission,
  requestAvisosPermission,
  rescheduleAvisos,
  type AvisosPermission,
} from '@/lib/notifications';
import { useProfile } from '@/lib/profile-context';
import { colors, tint } from '@/lib/theme';

const DEFAULTS: Record<keyof AvisosConfig, string> = {
  resumen: DEFAULT_RESUMEN_TIME,
  saldos: DEFAULT_SALDOS_TIME,
};

/** Ajustes → Avisos: resumen del día y saldos de mañana, cada uno con su hora. */
export default function Avisos() {
  const db = useSQLiteContext();
  const [config, setConfig] = useState<AvisosConfig | null>(null);
  const [permission, setPermission] = useState<AvisosPermission | null>(null);

  const load = useCallback(async () => {
    setConfig(await getAvisosConfig(db));
    setPermission(await avisosPermission());
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Al volver de los ajustes del teléfono puede haber cambiado el permiso.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  const change = async (which: keyof AvisosConfig, time: string | null) => {
    // Se muestra enseguida, así el Switch no rebota mientras se guarda y se reprograma.
    setConfig((c) => (c ? { ...c, [which]: time } : c));
    try {
      await setAvisoTime(db, which, time);
      await rescheduleAvisos(db);
    } catch {
      // Si algo falla, abajo se vuelve a mostrar lo que quedó guardado.
    }
    await load();
  };

  const permitir = async () => {
    if (permission === 'denied') {
      await Linking.openSettings();
      return;
    }
    const result = await requestAvisosPermission();
    setPermission(result);
    if (result === 'granted') await rescheduleAvisos(db).catch(() => {});
  };

  if (!config || !permission) return null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      {permission === 'unavailable' ? (
        <Section>
          <Info
            icon="notifications-off-outline"
            text="Esta versión de la app todavía no tiene avisos. Llegan con la próxima actualización."
          />
        </Section>
      ) : permission !== 'granted' ? (
        <Section>
          <Info
            icon="notifications-off-outline"
            text={
              permission === 'denied'
                ? 'Las notificaciones de la app están bloqueadas. Para recibir los avisos, permitilas en los ajustes del teléfono.'
                : 'Para recibir los avisos, la app necesita permiso para mostrar notificaciones.'
            }
          />
          <Button
            title={permission === 'denied' ? 'Abrir ajustes del teléfono' : 'Permitir avisos'}
            icon="notifications-outline"
            onPress={permitir}
          />
        </Section>
      ) : null}

      <AvisoSection
        which="resumen"
        title="Resumen del día"
        text="Cada mañana que viaja alguien: cuántos pasajeros y viajes hay, y cuánto falta cobrar."
        value={config.resumen}
        onChange={change}
      />
      <AvisoSection
        which="saldos"
        title="Saldos de mañana"
        text="La noche anterior, si alguien que viaja todavía debe: cuántos pasajeros y cuánto falta cobrar."
        value={config.saldos}
        onChange={change}
      />

      <Text style={styles.footer}>
        Los avisos se preparan cada vez que abrís la app, para los próximos {AVISOS_DAYS} días. Al
        tocar uno se abre la lista de pasajeros de ese día.
      </Text>
    </ScrollView>
  );
}

function AvisoSection(props: {
  which: keyof AvisosConfig;
  title: string;
  text: string;
  value: string | null;
  onChange: (which: keyof AvisosConfig, time: string | null) => void;
}) {
  const { accent } = useProfile();
  // Al apagar y volver a prender, vuelve la última hora elegida en esta pantalla.
  const [lastTime, setLastTime] = useState(props.value ?? DEFAULTS[props.which]);
  const on = props.value !== null;

  return (
    <Section>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{props.title}</Text>
          <Text style={styles.text}>{props.text}</Text>
        </View>
        <Switch
          value={on}
          onValueChange={(v) => props.onChange(props.which, v ? lastTime : null)}
          trackColor={{ true: tint(accent, 0.5), false: colors.border }}
          thumbColor={on ? accent : '#FFFFFF'}
        />
      </View>
      {on ? (
        <View style={{ marginTop: 14 }}>
          <TimeField
            label="Hora del aviso"
            value={props.value}
            onChange={(time) => {
              setLastTime(time);
              props.onChange(props.which, time);
            }}
          />
        </View>
      ) : null}
    </Section>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  text: { fontSize: 14, color: colors.muted, marginTop: 4, lineHeight: 20 },
  footer: { textAlign: 'center', color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
});

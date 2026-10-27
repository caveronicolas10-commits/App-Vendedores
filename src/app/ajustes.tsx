import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Section, type IconName } from '@/components/ui';
import { countTrash } from '@/db/tickets';
import { useProfile } from '@/lib/profile-context';
import { colors, tint } from '@/lib/theme';
import { TRASH_DAYS } from '@/lib/trash';

export default function Ajustes() {
  const db = useSQLiteContext();
  const { profile, accent } = useProfile();
  const [trash, setTrash] = useState(0);

  useFocusEffect(
    useCallback(() => {
      countTrash(db).then(setTrash);
    }, [db]),
  );

  if (!profile) return null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Section title="Perfil">
        <Pressable onPress={() => router.push('/perfil')} style={styles.profile}>
          <View style={[styles.logo, { backgroundColor: tint(accent, 0.85) }]}>
            {profile.logo ? (
              <Image source={{ uri: profile.logo }} style={styles.logoImg} />
            ) : (
              <Ionicons name="business-outline" size={26} color={accent} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.business}>{profile.business_name}</Text>
            <Text style={styles.meta}>
              {profile.seller_name} · {profile.phone}
            </Text>
          </View>
          <Ionicons name="create-outline" size={22} color={accent} />
        </Pressable>
      </Section>

      <Section title="Datos">
        <Pressable
          onPress={() => router.push('/respaldo')}
          style={[styles.item, styles.itemBorder]}>
          <Ionicons name="cloud-upload-outline" size={22} color={accent} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>Respaldo</Text>
            <Text style={styles.meta}>Guardar o restaurar tus datos en un archivo</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.faint} />
        </Pressable>
        <Pressable onPress={() => router.push('/papelera')} style={styles.item}>
          <Ionicons name="trash-outline" size={22} color={accent} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemTitle, { color: colors.text }]}>Papelera</Text>
            <Text style={styles.meta}>Boletos anulados, se borran a los {TRASH_DAYS} días</Text>
          </View>
          {trash > 0 ? (
            <View style={[styles.count, { backgroundColor: tint(accent, 0.9) }]}>
              <Text style={[styles.countText, { color: accent }]}>{trash}</Text>
            </View>
          ) : null}
          <Ionicons name="chevron-forward" size={18} color={colors.faint} />
        </Pressable>
      </Section>

      <Section title="Próximamente">
        <Upcoming
          icon="notifications-outline"
          title="Avisos"
          text="Resumen del día y recordatorios"
          last
        />
      </Section>

      <Text style={styles.version}>Mis Pasajeros · versión {Constants.expoConfig?.version}</Text>
    </ScrollView>
  );
}

function Upcoming({
  icon,
  title,
  text,
  last,
}: {
  icon: IconName;
  title: string;
  text: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.item, !last && styles.itemBorder]}>
      <Ionicons name={icon} size={22} color={colors.faint} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.itemTitle, { color: colors.muted }]}>{title}</Text>
        <Text style={styles.meta}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImg: { width: 52, height: 52, resizeMode: 'contain' },
  business: { fontSize: 17, fontWeight: '700', color: colors.text },
  meta: { fontSize: 14, color: colors.muted, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  itemTitle: { fontSize: 16, fontWeight: '600' },
  count: { minWidth: 26, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  countText: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  version: { textAlign: 'center', color: colors.muted, fontSize: 13, marginTop: 8 },
});

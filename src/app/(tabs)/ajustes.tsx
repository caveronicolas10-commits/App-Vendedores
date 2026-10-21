import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Section, type IconName } from '@/components/ui';
import { useProfile } from '@/lib/profile-context';
import { colors, tint } from '@/lib/theme';

export default function Ajustes() {
  const { profile, accent } = useProfile();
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

      <Section title="Próximamente">
        <Upcoming icon="trash-outline" title="Papelera" text="Boletos anulados (30 días)" />
        <Upcoming
          icon="cloud-upload-outline"
          title="Respaldo"
          text="Exportar e importar tus datos"
        />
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
      <Ionicons name={icon} size={22} color="#B8BEC6" />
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
  itemBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  itemTitle: { fontSize: 16, fontWeight: '600' },
  version: { textAlign: 'center', color: colors.muted, fontSize: 13, marginTop: 8 },
});

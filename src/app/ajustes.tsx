import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Section, type IconName } from '@/components/ui';
import { countTrash } from '@/db/tickets';
import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes, radii } from '@/lib/theme';
import { TRASH_DAYS } from '@/lib/trash';

/** Iniciales del vendedor para el avatar: "Roland Cavero" -> "RC". */
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0))
    .join('')
    .toUpperCase();
}

/**
 * Ajustes (rediseño 2026-11). Se abre con el engranaje del calendario. Desde el rediseño
 * también reúne Clientes y Todos los boletos (antes pestaña y lupa del encabezado).
 */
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
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
      <View style={[styles.group, { marginBottom: 16 }]}>
        <Pressable
          onPress={() => router.push('/perfil')}
          style={({ pressed }) => [styles.profile, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`${profile.seller_name}. Perfil del negocio ${profile.business_name}`}>
          {profile.logo ? (
            <Image source={{ uri: profile.logo }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.dark }]}>
              <Text style={styles.avatarText}>{initials(profile.seller_name)}</Text>
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.seller} numberOfLines={1}>
              {profile.seller_name}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              Perfil del negocio · {profile.business_name}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
        <View style={[styles.item, styles.itemTop]}>
          <ItemIcon name="phone-portrait-outline" />
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>Datos en este teléfono</Text>
            <Text style={styles.meta}>Funciona sin internet</Text>
          </View>
        </View>
      </View>

      <Section title="Pasajeros">
        <Item
          icon="people-outline"
          title="Clientes"
          text="Fichas de los pasajeros, por DNI"
          href="/clientes"
        />
        <Item
          icon="search"
          title="Todos los boletos"
          text="Buscar por apellido, DNI o fecha"
          href="/boletos"
          last
        />
      </Section>

      <Section title="Datos">
        <Item
          icon="cloud-upload-outline"
          title="Respaldo"
          text="En Google Drive o en un archivo"
          href="/respaldo"
        />
        <Item
          icon="trash-outline"
          title="Papelera"
          text={`Boletos anulados, se borran a los ${TRASH_DAYS} días`}
          href="/papelera"
          badge={trash > 0 ? trash : undefined}
          last
        />
      </Section>

      <Section title="Notificaciones">
        <Item
          icon="notifications-outline"
          title="Avisos"
          text="Resumen del día y saldos de mañana"
          href="/avisos"
          last
        />
      </Section>

      <Text style={styles.version}>
        <Text style={{ color: accent }}>●</Text> Mis Pasajeros · versión{' '}
        {Constants.expoConfig?.version}
      </Text>
    </ScrollView>
  );
}

function ItemIcon({ name }: { name: IconName }) {
  return (
    <View style={styles.icon}>
      <Ionicons name={name} size={18} color={colors.text} />
    </View>
  );
}

function Item(props: {
  icon: IconName;
  title: string;
  text: string;
  href: Href;
  badge?: number;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={() => router.push(props.href)}
      style={({ pressed }) => [
        styles.item,
        !props.last && styles.itemBorder,
        pressed && { opacity: 0.7 },
      ]}
      accessibilityRole="button">
      <ItemIcon name={props.icon} />
      <View style={{ flex: 1 }}>
        <Text style={styles.itemTitle}>{props.title}</Text>
        <Text style={styles.meta}>{props.text}</Text>
      </View>
      {props.badge !== undefined ? (
        <View style={styles.count}>
          <Text style={styles.countText}>{props.badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: radii.card, paddingHorizontal: 16 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    resizeMode: 'cover',
  },
  avatarText: { color: colors.onColor, fontSize: fontSizes.input, fontWeight: '800' },
  seller: { fontSize: fontSizes.input, fontWeight: '800', color: colors.text },
  meta: { fontSize: fontSizes.label, color: colors.muted, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  itemTop: { borderTopWidth: 1, borderTopColor: colors.hairline },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radii.tile,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: fontSizes.bodyLarge, fontWeight: '700', color: colors.text },
  count: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: fontSizes.small, fontWeight: '800', color: colors.text },
  version: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: fontSizes.small,
    fontWeight: '600',
    marginTop: 4,
  },
});

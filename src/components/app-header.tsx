import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useProfile } from '@/lib/profile-context';
import { alpha, colors, shadows } from '@/lib/theme';
import type { IconName } from './ui';

const MENU: { icon: IconName; label: string; href: Href }[] = [
  { icon: 'ticket-outline', label: 'Todos los boletos', href: '/boletos' },
  { icon: 'business-outline', label: 'Perfil del negocio', href: '/perfil' },
  { icon: 'settings-outline', label: 'Ajustes', href: '/ajustes' },
];

/** Encabezado de las pantallas principales: logo y nombre del negocio, búsqueda y menú. */
export function AppHeader({ showSearch = true }: { showSearch?: boolean }) {
  const { profile, accent } = useProfile();
  const insets = useSafeAreaInsets();
  const [menu, setMenu] = useState(false);

  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <View style={styles.brand}>
        {profile?.logo ? (
          <Image source={{ uri: profile.logo }} style={styles.logo} />
        ) : (
          <View
            style={[
              styles.logo,
              { backgroundColor: accent, boxShadow: `0px 4px 10px 0px ${alpha(accent, 0.25)}` },
            ]}>
            <Ionicons name="bus" size={22} color="#FFFFFF" />
          </View>
        )}
        <Text style={styles.title} numberOfLines={1}>
          {profile?.business_name ?? 'Mis Pasajeros'}
        </Text>
      </View>

      <View style={styles.actions}>
        {showSearch ? (
          <Pressable
            accessibilityLabel="Buscar boletos"
            onPress={() => router.push('/boletos')}
            style={styles.iconButton}
            hitSlop={4}>
            <Ionicons name="search" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel="Más opciones"
          onPress={() => setMenu(true)}
          style={styles.iconButton}
          hitSlop={4}>
          <Ionicons name="ellipsis-vertical" size={20} color={colors.muted} />
        </Pressable>
      </View>

      <Modal transparent visible={menu} animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMenu(false)}>
          <View style={[styles.menu, { top: insets.top + 52 }]}>
            {MENU.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => {
                  setMenu(false);
                  router.push(item.href);
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && { backgroundColor: colors.soft },
                ]}>
                <Ionicons name={item.icon} size={20} color={colors.text} />
                <Text style={styles.menuText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
    backgroundColor: colors.background,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    resizeMode: 'contain',
    backgroundColor: colors.card,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  backdrop: { flex: 1 },
  menu: {
    position: 'absolute',
    right: 16,
    minWidth: 220,
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.hairline,
    boxShadow: shadows.soft,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    height: 48,
  },
  menuText: { fontSize: 15, fontWeight: '600', color: colors.text },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes, shadows } from '@/lib/theme';
import type { IconName } from './ui';

const TABS: Record<string, { label: string; icon: IconName; iconActive: IconName }> = {
  index: { label: 'Calendario', icon: 'calendar-outline', iconActive: 'calendar' },
  caja: { label: 'Caja', icon: 'wallet-outline', iconActive: 'wallet' },
};

/**
 * Barra inferior blanca: Calendario · (+) Emitir · Caja (rediseño 2026-11; Clientes pasó a
 * Ajustes). El (+) es redondo, del color del perfil, y sobresale de la barra.
 */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { accent } = useProfile();

  const tab = (index: number) => {
    const route = state.routes[index];
    const meta = TABS[route.name];
    if (!meta) return null;
    const focused = state.index === index;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={() => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
        style={styles.tab}>
        <TabIcon
          name={focused ? meta.iconActive : meta.icon}
          color={focused ? colors.text : colors.muted}
          focused={focused}
        />
        <Text style={[styles.label, focused && styles.labelActive]}>{meta.label}</Text>
      </Pressable>
    );
  };

  // El (+) sobresale de la barra blanca. En Android lo que sale del contenedor no recibe
  // toques, así que el contenedor incluye esa franja (con el color del fondo).
  return (
    <View style={styles.outer}>
      <View style={[styles.bar, { paddingBottom: 8 + insets.bottom }]}>
        {tab(0)}
        {/* Debajo del (+) va su nombre, alineado con los de las pestañas. */}
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onPress={() => router.push('/boleto/nuevo')}
          style={styles.fabSpace}>
          <Text style={[styles.label, styles.labelActive]}>Emitir</Text>
        </Pressable>
        {tab(1)}
      </View>
      <View style={styles.fabWrap} pointerEvents="box-none">
        <Pressable
          accessibilityLabel="Emitir nuevo boleto"
          onPress={() => router.push('/boleto/nuevo')}
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: accent, borderColor: colors.card, boxShadow: shadows.fab },
            pressed && { transform: [{ scale: 0.95 }] },
          ]}>
          <Ionicons name="add" size={30} color={colors.onColor} />
        </Pressable>
      </View>
    </View>
  );
}

/** Ícono de pestaña que rebota un poco al quedar elegido. */
function TabIcon({ name, color, focused }: { name: IconName; color: string; focused: boolean }) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!focused) return;
    scale.setValue(0.8);
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      tension: 160,
      useNativeDriver: true,
    }).start();
  }, [focused, scale]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Ionicons name={name} size={24} color={color} />
    </Animated.View>
  );
}

const FAB_OVERHANG = 30;

const styles = StyleSheet.create({
  outer: { paddingTop: FAB_OVERHANG, backgroundColor: colors.background },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.card,
    paddingTop: 8,
    paddingHorizontal: 24,
    borderTopWidth: 1,
    borderColor: colors.border,
    boxShadow: shadows.bar,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4, minHeight: 48, justifyContent: 'flex-end' },
  label: { fontSize: fontSizes.caption, fontWeight: '600', color: colors.muted },
  labelActive: { color: colors.text, fontWeight: '800' },
  fabSpace: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', minHeight: 48 },
  fabWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  fab: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

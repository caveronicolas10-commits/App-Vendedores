import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { useProfile } from '@/lib/profile-context';
import { alpha, colors, shadows, tint } from '@/lib/theme';
import type { IconName } from './ui';

const TABS: Record<string, { label: string; icon: IconName; iconActive: IconName }> = {
  index: { label: 'Calendario', icon: 'calendar-outline', iconActive: 'calendar' },
  clientes: { label: 'Clientes', icon: 'person-outline', iconActive: 'person' },
};

/** Barra inferior blanca con Calendario, Clientes y el (+) central para emitir. */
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
          color={focused ? accent : colors.subtle}
          focused={focused}
        />
        <Text style={[styles.label, focused && { color: accent, fontWeight: '700' }]}>
          {meta.label}
        </Text>
        <View style={[styles.dot, focused && { backgroundColor: accent }]} />
      </Pressable>
    );
  };

  // El (+) sobresale de la barra blanca. En Android lo que sale del contenedor no recibe
  // toques, así que el contenedor incluye esa franja (con el color del fondo).
  return (
    <View style={styles.outer}>
      <View style={[styles.bar, { paddingBottom: 8 + insets.bottom }]}>
        {tab(0)}
        <View style={styles.fabSpace} />
        {tab(1)}
      </View>
      <View style={styles.fabWrap} pointerEvents="box-none">
        <Pressable
          accessibilityLabel="Emitir nuevo boleto"
          onPress={() => router.push('/boleto/nuevo')}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: accent,
              borderColor: colors.card,
              outlineColor: tint(accent, 0.85),
              boxShadow: `0px 10px 25px -4px ${alpha(accent, 0.45)}`,
            },
            pressed && { transform: [{ scale: 0.95 }] },
          ]}>
          <Ionicons name="add" size={32} color="#FFFFFF" />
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

const FAB_OVERHANG = 26;

const styles = StyleSheet.create({
  outer: { paddingTop: FAB_OVERHANG, backgroundColor: colors.background },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.card,
    paddingTop: 10,
    paddingHorizontal: 24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: colors.hairline,
    boxShadow: shadows.bar,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '500', color: colors.subtle },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
  fabSpace: { width: 72 },
  fabWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 4,
    outlineWidth: 2,
    outlineStyle: 'solid',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

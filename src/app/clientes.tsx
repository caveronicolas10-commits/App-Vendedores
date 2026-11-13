import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { CountPill, Empty, SearchBox } from '@/components/ui';
import { searchClients } from '@/db/clients';
import type { Client } from '@/db/types';
import { formatDni, formatPhone } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes, radii, shadows, tint } from '@/lib/theme';

/** Fichas de clientes. Desde el rediseño 2026-11 se abre desde Ajustes (antes era pestaña). */
export default function Clientes() {
  const db = useSQLiteContext();
  const { accent } = useProfile();
  const [query, setQuery] = useState('');
  const [clients, setClients] = useState<Client[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      searchClients(db, query).then((rows) => active && setClients(rows));
      return () => {
        active = false;
      };
    }, [db, query]),
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.searchWrap}>
        <SearchBox
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por apellido o DNI..."
        />
        <View style={styles.title}>
          <Text style={styles.titleText}>Clientes</Text>
          {clients ? <CountPill text={`${clients.length}`} /> : null}
        </View>
      </View>
      <FlatList
        data={clients ?? []}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/cliente/${item.id}`)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}>
            <View style={[styles.avatar, { backgroundColor: tint(accent, 0.9) }]}>
              <Text style={[styles.initials, { color: accent }]}>
                {item.first_name.charAt(0)}
                {item.last_name.charAt(0)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {item.first_name} {item.last_name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                DNI {formatDni(item.dni)}
                {item.phone ? `  ·  ${formatPhone(item.phone)}` : ''}
              </Text>
            </View>
            <Text style={styles.count}>
              {item.ticket_count} {item.ticket_count === 1 ? 'boleto' : 'boletos'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.faint} />
          </Pressable>
        )}
        ListEmptyComponent={
          clients === null ? undefined : query ? (
            <Empty icon="search" title="No hay clientes que coincidan" />
          ) : (
            <Empty
              icon="people-outline"
              title="Sin clientes todavía"
              text="Cada pasajero queda guardado acá cuando emitís su boleto."
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: 16, paddingTop: 8, gap: 14 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleText: { fontSize: fontSizes.bodyLarge, fontWeight: '700', color: colors.text },
  list: { padding: 16, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radii.box,
    padding: 14,
    boxShadow: shadows.card,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: fontSizes.bodyLarge, fontWeight: '800' },
  name: { fontSize: fontSizes.input, fontWeight: '700', color: colors.strong },
  meta: { fontSize: fontSizes.label, color: colors.muted, marginTop: 2 },
  count: { fontSize: fontSizes.small, fontWeight: '600', color: colors.subtle },
});

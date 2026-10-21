import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Empty, SearchBox } from '@/components/ui';
import { searchClients } from '@/db/clients';
import type { Client } from '@/db/types';
import { colors } from '@/lib/theme';

export default function Clientes() {
  const db = useSQLiteContext();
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
        <SearchBox value={query} onChangeText={setQuery} placeholder="Apellido o DNI" />
      </View>
      <FlatList
        data={clients ?? []}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/cliente/${item.id}`)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {item.last_name.toUpperCase()}, {item.first_name}
              </Text>
              <Text style={styles.meta}>
                DNI {item.dni}
                {item.phone ? `  ·  ${item.phone}` : ''}
              </Text>
            </View>
            <Text style={styles.count}>
              {item.ticket_count} {item.ticket_count === 1 ? 'boleto' : 'boletos'}
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#B8BEC6" />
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
  searchWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  list: { padding: 16, paddingBottom: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 14, color: colors.muted, marginTop: 2 },
  count: { fontSize: 13, color: colors.muted },
});

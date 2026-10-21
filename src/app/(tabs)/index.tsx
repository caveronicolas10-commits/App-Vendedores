import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { TicketRow } from '@/components/ticket-row';
import { Empty, Fab, SearchBox } from '@/components/ui';
import { searchTickets } from '@/db/tickets';
import type { Ticket } from '@/db/types';

export default function Boletos() {
  const db = useSQLiteContext();
  const [query, setQuery] = useState('');
  const [tickets, setTickets] = useState<Ticket[] | null>(null);

  // Se recarga al volver a la pantalla (después de crear o editar) y al escribir.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      searchTickets(db, query).then((rows) => active && setTickets(rows));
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
          placeholder="Apellido, DNI o fecha (21/10)"
        />
      </View>
      <FlatList
        data={tickets ?? []}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <TicketRow ticket={item} onPress={() => router.push(`/boleto/${item.id}`)} />
        )}
        ListEmptyComponent={
          tickets === null ? undefined : query ? (
            <Empty
              icon="search"
              title="No hay boletos que coincidan"
              text="Probá con otro apellido, DNI o fecha."
            />
          ) : (
            <Empty
              icon="ticket-outline"
              title="Todavía no emitiste boletos"
              text='Tocá "Nuevo boleto" para cargar el primero.'
            />
          )
        }
      />
      <Fab icon="add" label="Nuevo boleto" onPress={() => router.push('/boleto/nuevo')} />
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  list: { padding: 16, paddingBottom: 100 },
});

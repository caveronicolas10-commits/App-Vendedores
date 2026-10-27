import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { PassengerCard } from '@/components/passenger-card';
import { useTicketSender } from '@/components/ticket-sender';
import { Empty, SearchBox } from '@/components/ui';
import { searchTickets } from '@/db/tickets';
import type { Ticket } from '@/db/types';

/** Todos los boletos emitidos, con búsqueda por apellido, DNI o fecha. */
export default function Boletos() {
  const db = useSQLiteContext();
  const [query, setQuery] = useState('');
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const sender = useTicketSender();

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
      {sender.element}
      <View style={styles.searchWrap}>
        <SearchBox
          value={query}
          onChangeText={setQuery}
          placeholder="Apellido, DNI o fecha (21/10)"
          autoFocus
        />
      </View>
      <FlatList
        data={tickets ?? []}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <PassengerCard
            ticket={item}
            showDate
            onOpen={() => router.push(`/boleto/${item.id}`)}
            onWhatsApp={() => sender.send(item, 'whatsapp')}
            sending={sender.sendingId === item.id}
          />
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
              text="Tocá el botón + para cargar el primero."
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
});

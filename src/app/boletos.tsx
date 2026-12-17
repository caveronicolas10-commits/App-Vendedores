import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { PassengerCard } from '@/components/passenger-card';
import { Empty, SearchBox } from '@/components/ui';
import { usePagedSearch } from '@/components/use-paged-search';
import { useTicketSender } from '@/components/use-ticket-sender';
import { searchTickets } from '@/db/tickets';

/** Todos los boletos emitidos, con búsqueda por apellido, DNI o fecha. */
export default function Boletos() {
  const { query, setQuery, rows: tickets, footer } = usePagedSearch(searchTickets);
  const sender = useTicketSender();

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
        ListFooterComponent={footer}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <PassengerCard
            ticket={item}
            showDate
            onOpen={() => router.push(`/boleto/${item.id}`)}
            onWhatsApp={() => sender.send(item)}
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

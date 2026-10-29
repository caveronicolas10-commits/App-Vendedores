import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';

import { PassengerCard } from '@/components/passenger-card';
import { useTicketSender } from '@/components/ticket-sender';
import { Button, CountPill, Empty, FilterChip, SearchBox } from '@/components/ui';
import { listTicketsByDate } from '@/db/tickets';
import type { Ticket } from '@/db/types';
import { copyText } from '@/lib/clipboard';
import { formatDateLong } from '@/lib/format';
import { colors } from '@/lib/theme';
import { dayListText, groupTrips, matchesQuery, payStatus } from '@/lib/trips';

type Filter = 'todos' | 'cobrados' | 'saldo';

export default function DiaPasajeros() {
  const db = useSQLiteContext();
  const { fecha } = useLocalSearchParams<{ fecha: string }>();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('todos');
  const [copied, setCopied] = useState(false);
  const sender = useTicketSender();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listTicketsByDate(db, fecha).then((rows) => active && setTickets(rows));
      return () => {
        active = false;
      };
    }, [db, fecha]),
  );

  const title = formatDateLong(fecha).replace(/ de \d{4}$/, '');
  const all = tickets ?? [];
  const searched = all.filter((t) => matchesQuery(t, query));
  const paidCount = searched.filter((t) => payStatus(t) === 'paid').length;
  const visible = searched.filter((t) =>
    filter === 'todos'
      ? true
      : filter === 'cobrados'
        ? payStatus(t) === 'paid'
        : payStatus(t) !== 'paid',
  );
  const trips = groupTrips(visible);
  const severalTrips = groupTrips(all).length > 1;

  // "Lista del día": copia todos los pasajeros del día, sin importar búsqueda ni filtro.
  const copiar = async () => {
    try {
      if ((await copyText(dayListText(all))) === 'copied') setCopied(true);
    } catch {
      Alert.alert('No se pudo copiar la lista', 'Probá de nuevo.');
    }
  };
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: title.charAt(0).toUpperCase() + title.slice(1) }} />
      {sender.element}

      {tickets !== null && all.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Empty
            icon="calendar-clear-outline"
            title="No hay pasajeros este día"
            text="Podés emitir un boleto con esta fecha de salida."
          />
          <Button
            title="Emitir boleto para este día"
            icon="add"
            onPress={() => router.push({ pathname: '/boleto/nuevo', params: { fecha } })}
          />
        </View>
      ) : (
        <SectionList
          sections={trips.map((t) => ({ trip: t, data: t.tickets }))}
          keyExtractor={(t) => String(t.id)}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={
            <View style={{ gap: 12, marginBottom: 4 }}>
              <SearchBox
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar por pasajero, DNI o boleto..."
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filters}>
                <FilterChip
                  label="Todos"
                  count={searched.length}
                  selected={filter === 'todos'}
                  onPress={() => setFilter('todos')}
                />
                <FilterChip
                  label="Cobrados"
                  count={paidCount}
                  selected={filter === 'cobrados'}
                  onPress={() => setFilter('cobrados')}
                />
                <FilterChip
                  label="Con saldo"
                  count={searched.length - paidCount}
                  selected={filter === 'saldo'}
                  onPress={() => setFilter('saldo')}
                  tone={{ fg: colors.danger, border: colors.dangerBorder }}
                />
              </ScrollView>
              <Button
                title={copied ? 'Lista copiada' : 'Lista del día'}
                icon={copied ? 'checkmark' : 'copy-outline'}
                variant="soft"
                disabled={tickets === null}
                onPress={copiar}
              />
              <View style={styles.listTitle}>
                <Text style={styles.listTitleText}>Lista de pasajeros del día</Text>
                <CountPill
                  text={`${visible.length} ${visible.length === 1 ? 'Pasajero' : 'Pasajeros'}`}
                />
              </View>
            </View>
          }
          renderSectionHeader={({ section }) =>
            severalTrips ? (
              <Text style={styles.tripHeader}>
                {section.trip.origin} → {section.trip.destination} · {section.trip.departure_time} h
                {'  '}
                <Text style={styles.tripCount}>({section.trip.tickets.length})</Text>
              </Text>
            ) : null
          }
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          SectionSeparatorComponent={() => <View style={{ height: 8 }} />}
          renderItem={({ item }) => (
            <PassengerCard
              ticket={item}
              onOpen={() => router.push(`/boleto/${item.id}`)}
              onWhatsApp={() => sender.send(item, 'whatsapp')}
              sending={sender.sendingId === item.id}
            />
          )}
          ListEmptyComponent={
            tickets === null ? undefined : (
              <Empty icon="search" title="Nadie coincide con la búsqueda o el filtro" />
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 32 },
  filters: { gap: 8 },
  listTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  listTitleText: { fontSize: 15, fontWeight: '700', color: colors.text },
  tripHeader: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 8 },
  tripCount: { fontWeight: '500', color: colors.muted },
  emptyWrap: { flex: 1, padding: 24, justifyContent: 'center' },
});

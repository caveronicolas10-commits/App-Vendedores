import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Empty, FilterChip, SearchBox } from '@/components/ui';
import { useTicketSender } from '@/components/use-ticket-sender';
import { findAdjacentTripDate, listTicketsByDate } from '@/db/tickets';
import type { Ticket } from '@/db/types';
import { copyText } from '@/lib/clipboard';
import { formatDateLong, formatDni, formatMoney, fromIsoDate, toIsoDate } from '@/lib/format';
import { colors, fontSizes, radii, shadows } from '@/lib/theme';
import { dayListText, groupTrips, matchesQuery, payStatus, type Trip } from '@/lib/trips';

type Filter = 'all' | 'paid' | 'owing';

/**
 * Texto arriba de la fecha: "Hoy", "Mañana", "Ayer", "Salidas del día" o, si es de otro año, el
 * año (el título no lo muestra).
 */
function relativeDay(iso: string): string {
  const today = new Date();
  const shift = (days: number) =>
    toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, 12));
  if (iso === shift(0)) return 'Hoy';
  if (iso === shift(1)) return 'Mañana';
  if (iso === shift(-1)) return 'Ayer';
  return fromIsoDate(iso).getFullYear() === today.getFullYear()
    ? 'Salidas del día'
    : `Año ${iso.slice(0, 4)}`;
}

/**
 * Lista de pasajeros de un día (rediseño 2026-11). Encabezado propio con la fecha y flechas al
 * día con pasajeros anterior y siguiente. Cada viaje (hora, origen y destino) va en su bloque,
 * con una fila por pasajero: asiento, nombre, DNI y estado de pago (saldo en rojo).
 */
export default function DiaPasajeros() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { fecha } = useLocalSearchParams<{ fecha: string }>();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [adjacent, setAdjacent] = useState<{ prev: string | null; next: string | null }>({
    prev: null,
    next: null,
  });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [copied, setCopied] = useState(false);
  const sender = useTicketSender();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        listTicketsByDate(db, fecha),
        findAdjacentTripDate(db, fecha, 'prev'),
        findAdjacentTripDate(db, fecha, 'next'),
      ]).then(([rows, prev, next]) => {
        if (!active) return;
        setTickets(rows);
        setAdjacent({ prev, next });
      });
      return () => {
        active = false;
      };
    }, [db, fecha]),
  );

  const long = formatDateLong(fecha).replace(/ de \d{4}$/, '');
  const title = long.charAt(0).toUpperCase() + long.slice(1);
  const all = tickets ?? [];
  const searched = all.filter((t) => matchesQuery(t, query));
  const paidCount = searched.filter((t) => payStatus(t) === 'paid').length;
  const visible = searched.filter((t) =>
    filter === 'all'
      ? true
      : filter === 'paid'
        ? payStatus(t) === 'paid'
        : payStatus(t) !== 'paid',
  );
  const trips = groupTrips(visible);

  // "Lista del día": copia todos los pasajeros del día, sin importar búsqueda ni filtro.
  const copyList = async () => {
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

  const go = (date: string | null) => date && router.replace(`/dia/${date}`);

  return (
    <View style={{ flex: 1 }}>
      {sender.element}

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={() => router.back()}
          style={styles.roundButton}
          accessibilityRole="button"
          accessibilityLabel="Volver al calendario">
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, paddingLeft: 4 }}>
          <Text style={styles.overline}>{relativeDay(fecha)}</Text>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
        </View>
        <Pressable
          onPress={() => go(adjacent.prev)}
          disabled={!adjacent.prev}
          style={[styles.arrow, !adjacent.prev && styles.arrowOff]}
          accessibilityRole="button"
          accessibilityLabel="Día anterior con pasajeros"
          accessibilityState={{ disabled: !adjacent.prev }}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={() => go(adjacent.next)}
          disabled={!adjacent.next}
          style={[styles.arrow, !adjacent.next && styles.arrowOff]}
          accessibilityRole="button"
          accessibilityLabel="Día siguiente con pasajeros"
          accessibilityState={{ disabled: !adjacent.next }}>
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </Pressable>
      </View>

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
        <>
          <FlatList
            data={trips}
            keyExtractor={(t) => t.key}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <View style={{ gap: 12, marginBottom: 12 }}>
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
                    selected={filter === 'all'}
                    onPress={() => setFilter('all')}
                  />
                  <FilterChip
                    label="Cobrados"
                    count={paidCount}
                    selected={filter === 'paid'}
                    onPress={() => setFilter('paid')}
                    dot={colors.dotPaid}
                  />
                  <FilterChip
                    label="Con saldo"
                    count={searched.length - paidCount}
                    selected={filter === 'owing'}
                    onPress={() => setFilter('owing')}
                    dot={colors.dotOwing}
                  />
                </ScrollView>
              </View>
            }
            ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
            renderItem={({ item }) => (
              <TripBlock
                trip={item}
                onOpen={(t) => router.push(`/boleto/${t.id}`)}
                onWhatsApp={(t) => sender.send(t)}
                sendingId={sender.sendingId}
              />
            )}
            ListEmptyComponent={
              tickets === null ? undefined : (
                <Empty icon="search" title="Nadie coincide con la búsqueda o el filtro" />
              )
            }
          />
          <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
            <Button
              title={copied ? 'Lista copiada' : 'Lista del día'}
              icon={copied ? 'checkmark' : 'copy-outline'}
              color={colors.dark}
              disabled={tickets === null}
              onPress={copyList}
              style={{ flex: 1 }}
            />
          </View>
        </>
      )}
    </View>
  );
}

/** Un viaje del día: encabezado oscuro (hora, trayecto, empresa) y la lista de sus pasajeros. */
function TripBlock({
  trip,
  onOpen,
  onWhatsApp,
  sendingId,
}: {
  trip: Trip;
  onOpen: (t: Ticket) => void;
  onWhatsApp: (t: Ticket) => void;
  sendingId: number | null | undefined;
}) {
  const companies = new Set(trip.tickets.map((t) => t.company.trim().toLowerCase()));
  const company = companies.size === 1 ? trip.tickets[0].company : null;
  const n = trip.tickets.length;
  return (
    <View>
      <View style={styles.trip}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.tripTime}>{trip.departure_time} h</Text>
          <Text style={styles.tripRoute} numberOfLines={2}>
            {trip.origin} → {trip.destination}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          {company ? (
            <View style={styles.companyPill}>
              <Text style={styles.companyText} numberOfLines={1}>
                {company}
              </Text>
            </View>
          ) : null}
          <Text style={styles.tripCount}>
            {n} {n === 1 ? 'pasajero' : 'pasajeros'}
          </Text>
        </View>
      </View>
      <View style={styles.rows}>
        {trip.tickets.map((t, i) => (
          <PassengerRow
            key={t.id}
            ticket={t}
            last={i === n - 1}
            onOpen={() => onOpen(t)}
            onWhatsApp={() => onWhatsApp(t)}
            sending={sendingId === t.id}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Fila del pasajero. "Cobrado" en verde; el saldo pendiente siempre en rojo (con seña o sin
 * pago; la seña se aclara debajo), para no confundirlo con el color de la app.
 */
function PassengerRow({
  ticket: t,
  last,
  onOpen,
  onWhatsApp,
  sending,
}: {
  ticket: Ticket;
  last: boolean;
  onOpen: () => void;
  onWhatsApp: () => void;
  sending: boolean;
}) {
  const status = payStatus(t);
  const balance = t.price - t.paid;
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [
        styles.row,
        !last && styles.rowBorder,
        pressed && { backgroundColor: colors.soft },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${t.last_name}, ${t.first_name}. ${
        status === 'paid' ? 'Cobrado' : `Debe ${formatMoney(balance)}`
      }. Ver boleto`}>
      <View style={styles.seat}>
        <Text style={styles.seatText} numberOfLines={1} adjustsFontSizeToFit>
          {t.seat || '—'}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.name} numberOfLines={2}>
          {t.last_name}, {t.first_name}
        </Text>
        <Text style={styles.dni} numberOfLines={1}>
          DNI {formatDni(t.dni)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        {status === 'paid' ? (
          <View style={[styles.status, { backgroundColor: colors.successSoft }]}>
            <Text style={[styles.statusText, { color: colors.successText }]}>Cobrado</Text>
          </View>
        ) : (
          <View style={[styles.status, { backgroundColor: colors.dangerSoft }]}>
            <Text style={[styles.statusText, { color: colors.dangerText }]}>
              Debe {formatMoney(balance)}
            </Text>
          </View>
        )}
        {status === 'partial' ? (
          <Text style={styles.statusNote}>Seña {formatMoney(t.paid)}</Text>
        ) : null}
      </View>
      <Pressable
        onPress={onWhatsApp}
        disabled={sending}
        hitSlop={4}
        style={styles.whatsapp}
        accessibilityRole="button"
        accessibilityLabel={`Enviar boleto por WhatsApp a ${t.first_name} ${t.last_name}`}>
        {sending ? (
          <ActivityIndicator size="small" color={colors.success} />
        ) : (
          <Ionicons name="logo-whatsapp" size={20} color={colors.success} />
        )}
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    width: 40,
    height: 44,
    borderRadius: radii.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowOff: { opacity: 0.3 },
  overline: { fontSize: fontSizes.small, fontWeight: '600', color: colors.muted },
  title: { fontSize: fontSizes.heading, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  filters: { gap: 8 },
  trip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.dark,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tripTime: { fontSize: fontSizes.small, fontWeight: '600', color: colors.onDarkMuted },
  tripRoute: { fontSize: fontSizes.subtitle, fontWeight: '800', color: colors.onColor },
  companyPill: {
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 140,
  },
  companyText: { fontSize: fontSizes.small, fontWeight: '800', color: colors.text },
  tripCount: { fontSize: fontSizes.small, fontWeight: '600', color: colors.onDarkSoft },
  rows: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: radii.card,
    borderBottomRightRadius: radii.card,
    paddingHorizontal: 12,
    boxShadow: shadows.raised,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  seat: {
    width: 40,
    height: 40,
    borderRadius: radii.tile,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  seatText: { fontSize: fontSizes.label, fontWeight: '800', color: colors.text },
  name: { fontSize: fontSizes.body, fontWeight: '700', color: colors.text },
  dni: { fontSize: fontSizes.small, color: colors.muted, marginTop: 1 },
  status: { borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 5 },
  statusText: { fontSize: fontSizes.caption, fontWeight: '800' },
  statusNote: { fontSize: fontSizes.caption, color: colors.muted },
  whatsapp: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
  },
  emptyWrap: { flex: 1, padding: 24, justifyContent: 'center' },
});

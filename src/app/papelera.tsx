import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Empty } from '@/components/ui';
import { listTrash, restoreTicket } from '@/db/tickets';
import type { Ticket } from '@/db/types';
import {
  formatDate,
  formatDateShort,
  formatDni,
  formatMoney,
  formatTicketNumber,
  toIsoDate,
} from '@/lib/format';
import { colors, shadows } from '@/lib/theme';
import { TRASH_DAYS, trashDaysLeft } from '@/lib/trash';

/** Boletos anulados: se pueden restaurar durante 30 días; después se borran solos. */
export default function Papelera() {
  const db = useSQLiteContext();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [restoring, setRestoring] = useState<number | null>(null);

  const load = useCallback(async () => setTickets(await listTrash(db)), [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const restore = async (t: Ticket) => {
    setRestoring(t.id);
    try {
      await restoreTicket(db, t.id);
      await load();
      Alert.alert(
        'Boleto restaurado',
        `El boleto ${formatTicketNumber(t.number)} volvió al calendario con sus pagos.`,
      );
    } finally {
      setRestoring(null);
    }
  };

  return (
    <FlatList
      data={tickets ?? []}
      keyExtractor={(t) => String(t.id)}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      ListHeaderComponent={
        tickets && tickets.length > 0 ? (
          <Text style={styles.intro}>
            Los boletos anulados se pueden restaurar durante {TRASH_DAYS} días. Después se borran
            definitivamente, con sus pagos. Su número no se vuelve a usar.
          </Text>
        ) : undefined
      }
      renderItem={({ item: t }) => {
        const left = trashDaysLeft(t.voided_at!);
        const urgent = left <= 3;
        return (
          <Pressable
            onPress={() => router.push(`/boleto/${t.id}`)}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
            <View style={styles.head}>
              <Text style={styles.name} numberOfLines={1}>
                {t.first_name} {t.last_name}
              </Text>
              <Text style={styles.number}>#{String(t.number).padStart(4, '0')}</Text>
            </View>
            <Text style={styles.meta}>DNI {formatDni(t.dni)}</Text>
            <Text style={styles.trip} numberOfLines={1}>
              {t.origin} → {t.destination} · {formatDateShort(t.departure_date)} {t.departure_time}{' '}
              h
            </Text>
            <Text style={styles.meta}>
              Total {formatMoney(t.price)} · Pagado {formatMoney(t.paid)}
            </Text>

            <View style={styles.footer}>
              <View style={[styles.days, urgent && styles.daysUrgent]}>
                <Ionicons
                  name="time-outline"
                  size={15}
                  color={urgent ? colors.danger : colors.warning}
                />
                <Text style={[styles.daysText, urgent && { color: colors.danger }]}>
                  {left === 1 ? 'Queda 1 día' : `Quedan ${left} días`}
                </Text>
              </View>
              <Text style={styles.voidedAt}>
                Anulado el {formatDate(toIsoDate(new Date(t.voided_at!)))}
              </Text>
            </View>

            <Button
              title="Restaurar"
              icon="arrow-undo"
              variant="soft"
              size="small"
              onPress={() => restore(t)}
              loading={restoring === t.id}
              style={{ marginTop: 12 }}
            />
          </Pressable>
        );
      }}
      ListEmptyComponent={
        tickets === null ? undefined : (
          <Empty
            icon="trash-outline"
            title="La papelera está vacía"
            text={`Cuando anules un boleto va a quedar acá ${TRASH_DAYS} días, por si necesitás restaurarlo.`}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 32 },
  intro: { fontSize: 13, color: colors.muted, marginBottom: 14, lineHeight: 19 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.hairline,
    boxShadow: shadows.card,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 16, fontWeight: '700', color: colors.strong, flexShrink: 1 },
  number: { fontSize: 11, fontWeight: '700', color: colors.subtle },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  trip: { fontSize: 14, fontWeight: '600', color: colors.strong, marginTop: 6 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  days: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.warningSoft,
  },
  daysUrgent: { backgroundColor: colors.dangerSoft },
  daysText: { fontSize: 13, fontWeight: '700', color: colors.warning },
  voidedAt: { fontSize: 12, color: colors.subtle },
});

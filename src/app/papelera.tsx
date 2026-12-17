import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { QueryState, useFocusedQuery } from '@/components/query-state';
import { Button, Empty } from '@/components/ui';
import { listTrash, restoreTicket } from '@/db/tickets';
import type { Ticket } from '@/db/types';
import {
  formatDateOf,
  formatDateShort,
  formatDni,
  formatMoney,
  formatTicketNumber,
} from '@/lib/format';
import { colors, fontSizes, radii, shadows } from '@/lib/theme';
import { TRASH_DAYS, trashDaysLeft } from '@/lib/trash';

/** Boletos anulados: se pueden restaurar durante 30 días; después se borran solos. */
export default function Papelera() {
  const db = useSQLiteContext();
  const { data: tickets, failed, retry } = useFocusedQuery(
    useCallback(() => listTrash(db), [db]),
  );
  const [restoring, setRestoring] = useState<number | null>(null);

  const restore = async (t: Ticket) => {
    setRestoring(t.id);
    try {
      await restoreTicket(db, t.id);
      retry();
      Alert.alert(
        'Boleto restaurado',
        `El boleto ${formatTicketNumber(t.number)} volvió al calendario con sus pagos.`,
      );
    } catch {
      Alert.alert('No se pudo restaurar el boleto', 'Volvé a intentarlo.');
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
          <View style={styles.intro}>
            <Ionicons name="information-circle-outline" size={18} color={colors.muted} />
            <Text style={styles.introText}>
              Al anular un boleto, el asiento queda libre y el boleto pasa acá. Se puede restaurar
              durante {TRASH_DAYS} días; después se borra definitivamente, con sus pagos. Su número
              no se vuelve a usar.
            </Text>
          </View>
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
              <View style={styles.seat}>
                <Text style={styles.seatText} numberOfLines={1} adjustsFontSizeToFit>
                  {t.seat || '—'}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {t.last_name}, {t.first_name}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  DNI {formatDni(t.dni)} · {formatTicketNumber(t.number)}
                </Text>
                <Text style={styles.trip} numberOfLines={1}>
                  {formatDateShort(t.departure_date)} {t.departure_time} h · {t.origin} →{' '}
                  {t.destination}
                </Text>
              </View>
              <View style={[styles.days, urgent && styles.daysUrgent]}>
                <Text style={[styles.daysText, urgent && { color: colors.danger }]}>
                  {left === 1 ? 'Queda 1 día' : `Quedan ${left} días`}
                </Text>
              </View>
            </View>

            <View style={styles.footer}>
              <Text style={styles.meta}>
                Total {formatMoney(t.price)} · Pagado {formatMoney(t.paid)}
              </Text>
              <Text style={styles.voidedAt}>
                Anulado el {formatDateOf(t.voided_at!)}
              </Text>
            </View>

            <Button
              title="Restaurar"
              icon="arrow-undo"
              variant="secondary"
              size="small"
              color={colors.text}
              onPress={() => restore(t)}
              loading={restoring === t.id}
              disabled={restoring !== null}
              style={{ marginTop: 12 }}
            />
          </Pressable>
        );
      }}
      ListEmptyComponent={
        !tickets ? <QueryState failed={failed} retry={retry} /> : (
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
  intro: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radii.box,
    padding: 12,
    marginBottom: 14,
  },
  introText: { flex: 1, fontSize: fontSizes.small, color: colors.body, lineHeight: 17 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    padding: 14,
    boxShadow: shadows.card,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  seat: {
    width: 40,
    height: 40,
    borderRadius: radii.tile,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  seatText: {
    fontSize: fontSizes.label,
    fontWeight: '800',
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  name: { fontSize: fontSizes.bodyLarge, fontWeight: '700', color: colors.text },
  meta: { fontSize: fontSizes.small, color: colors.muted, marginTop: 2 },
  trip: { fontSize: fontSizes.small, fontWeight: '600', color: colors.body, marginTop: 2 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  days: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.warningSoft,
  },
  daysUrgent: { backgroundColor: colors.dangerSoft },
  daysText: { fontSize: fontSizes.caption, fontWeight: '800', color: colors.warningStrong },
  voidedAt: { fontSize: fontSizes.small, color: colors.muted },
});

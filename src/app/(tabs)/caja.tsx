import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Empty } from '@/components/ui';
import {
  getPendingBalance,
  listPaymentsBetween,
  type CashMovement,
  type PendingBalance,
} from '@/db/caja';
import type { PaymentMethod } from '@/db/types';
import { periodRange, periodTitle, totalsByMethod, type CashPeriod } from '@/lib/caja';
import { formatDateShort, formatMoney, formatTicketNumber, toIsoDate } from '@/lib/format';
import { colors, shadows } from '@/lib/theme';

const PERIODS: { value: CashPeriod; label: string }[] = [
  { value: 'hoy', label: 'Hoy' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
];

/**
 * Colores fijos por medio de pago (no el del perfil: tienen que verse sobre la tarjeta oscura
 * y distinguirse entre sí aunque el vendedor elija cualquier color).
 */
const METHODS: Record<PaymentMethod, { label: string; tag: string; bar: string; bg: string }> = {
  efectivo: { label: 'Efectivo', tag: 'EF', bar: '#FAC638', bg: '#FDF1CF' },
  transferencia: { label: 'Transferencia', tag: 'TR', bar: '#FFFFFF', bg: '#E7E5DD' },
  mercadopago: { label: 'Mercado Pago', tag: 'MP', bar: '#7DD3FC', bg: '#BAE6FD' },
};
const METHOD_ORDER: PaymentMethod[] = ['efectivo', 'transferencia', 'mercadopago'];

/**
 * Caja (pestaña nueva del rediseño 2026-11): lo cobrado por medio de pago en el período, lo que
 * falta cobrar de las próximas salidas y la lista de cobros. Solo lee pagos ya guardados: no
 * hay datos nuevos ni cambios en la base.
 */
export default function Caja() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<CashPeriod>('hoy');
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  const [movements, setMovements] = useState<CashMovement[] | null>(null);
  const [pending, setPending] = useState<PendingBalance | null>(null);

  // Se recarga al volver a la pestaña (después de emitir o cargar un pago) y al cambiar período.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const now = toIsoDate(new Date());
      setToday(now);
      const { from, to } = periodRange(period, now);
      Promise.all([listPaymentsBetween(db, from, to), getPendingBalance(db, now)]).then(
        ([rows, owed]) => {
          if (!active) return;
          setMovements(rows);
          setPending(owed);
        },
      );
      return () => {
        active = false;
      };
    }, [db, period]),
  );

  const totals = totalsByMethod(movements ?? []);

  const header = (
    <View style={{ gap: 12 }}>
      <Text style={styles.title}>Caja</Text>

      <View style={styles.segmented} accessibilityRole="tablist">
        {PERIODS.map((p) => {
          const selected = p.value === period;
          return (
            <Pressable
              key={p.value}
              onPress={() => setPeriod(p.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.segment, selected && styles.segmentOn]}>
              <Text style={[styles.segmentText, selected && styles.segmentTextOn]}>{p.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.total}>
        <View style={styles.totalTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.totalLabel}>{periodTitle(period, today)}</Text>
            <Text style={styles.totalAmount}>{formatMoney(totals.total)}</Text>
          </View>
          <Text style={styles.totalCount}>
            {totals.count} {totals.count === 1 ? 'cobro' : 'cobros'}
          </Text>
        </View>
        <View style={styles.bar}>
          {totals.total > 0 ? (
            METHOD_ORDER.map((m) =>
              totals[m] > 0 ? (
                <View key={m} style={{ flex: totals[m], backgroundColor: METHODS[m].bar }} />
              ) : null,
            )
          ) : (
            <View style={{ flex: 1, backgroundColor: '#33332F' }} />
          )}
        </View>
        <View style={styles.methods}>
          {METHOD_ORDER.map((m) => (
            <View key={m} style={{ flex: 1, gap: 2 }}>
              <View style={styles.methodLabelRow}>
                <View style={[styles.methodDot, { backgroundColor: METHODS[m].bar }]} />
                <Text style={styles.methodLabel} numberOfLines={1}>
                  {METHODS[m].label}
                </Text>
              </View>
              <Text style={styles.methodAmount}>{formatMoney(totals[m])}</Text>
            </View>
          ))}
        </View>
      </View>

      {pending && pending.amount > 0 ? (
        <Pressable
          onPress={() => router.navigate('/')}
          style={({ pressed }) => [styles.pending, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel={`Por cobrar en próximas salidas: ${formatMoney(pending.amount)}. Ver en el calendario`}>
          <View style={styles.pendingIcon}>
            <Ionicons name="time-outline" size={20} color={colors.danger} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.pendingLabel}>
              Por cobrar en próximas salidas · {pending.tickets}{' '}
              {pending.tickets === 1 ? 'pasajero' : 'pasajeros'}
            </Text>
            <Text style={styles.pendingAmount}>{formatMoney(pending.amount)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      ) : null}

      <Text style={styles.listTitle}>Cobros</Text>
    </View>
  );

  return (
    <FlatList
      data={movements ?? []}
      keyExtractor={(m) => String(m.id)}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      ListHeaderComponent={header}
      renderItem={({ item, index }) => {
        const method = METHODS[item.method];
        const last = index === (movements?.length ?? 0) - 1;
        return (
          <Pressable
            onPress={() => router.push(`/boleto/${item.ticket_id}`)}
            style={({ pressed }) => [
              styles.row,
              index === 0 && styles.rowFirst,
              last && styles.rowLast,
              pressed && { backgroundColor: colors.soft },
            ]}>
            <View style={[styles.tag, { backgroundColor: method.bg }]}>
              <Text style={styles.tagText}>{method.tag}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.rowName} numberOfLines={1}>
                {item.last_name}, {item.first_name}
              </Text>
              <Text style={styles.rowMeta} numberOfLines={1}>
                {formatTicketNumber(item.number)} · salida {formatDateShort(item.departure_date)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.rowAmount}>{formatMoney(item.amount)}</Text>
              <Text style={styles.rowMeta}>
                {period === 'hoy' ? method.label : formatDateShort(item.paid_on)}
              </Text>
            </View>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        movements === null ? undefined : (
          <View style={styles.emptyCard}>
            <Empty
              icon="wallet-outline"
              title="Todavía no hay cobros en este período"
              text="Los pagos que cargues al emitir o editar un boleto aparecen acá."
            />
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.sunken,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: { backgroundColor: colors.card, boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.08)' },
  segmentText: { fontSize: 13, fontWeight: '700', color: '#4A4A4F' },
  segmentTextOn: { color: colors.text, fontWeight: '800' },
  total: { backgroundColor: colors.dark, borderRadius: 20, padding: 18, gap: 14 },
  totalTop: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  totalLabel: { fontSize: 12, fontWeight: '600', color: colors.onDarkMuted },
  totalAmount: { fontSize: 32, fontWeight: '800', color: '#FFFFFF', letterSpacing: -1 },
  totalCount: { fontSize: 12, fontWeight: '700', color: '#DAD9D3', paddingBottom: 6 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  methods: { flexDirection: 'row', gap: 8 },
  methodLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  methodDot: { width: 8, height: 8, borderRadius: 4 },
  methodLabel: { fontSize: 11, fontWeight: '600', color: '#DAD9D3', flexShrink: 1 },
  methodAmount: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    boxShadow: shadows.card,
  },
  pendingIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  pendingAmount: { fontSize: 18, fontWeight: '800', color: colors.danger },
  listTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 6, marginBottom: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  rowFirst: { borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: 8 },
  rowLast: { borderBottomLeftRadius: 20, borderBottomRightRadius: 20, borderBottomWidth: 0 },
  tag: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: { fontSize: 10, fontWeight: '800', color: colors.text },
  rowName: { fontSize: 14, fontWeight: '700', color: colors.text },
  rowMeta: { fontSize: 12, color: colors.muted, marginTop: 1 },
  rowAmount: { fontSize: 14, fontWeight: '800', color: colors.text },
  emptyCard: { backgroundColor: colors.card, borderRadius: 20, marginTop: 8 },
});

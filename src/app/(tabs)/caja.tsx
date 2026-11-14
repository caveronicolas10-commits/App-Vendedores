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
import { colors, fontSizes, methodColors, radii, shadows } from '@/lib/theme';

const PERIODS: { value: CashPeriod; label: string }[] = [
  { value: 'hoy', label: 'Hoy' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
];

/** Nombre y sigla de cada medio de pago; sus colores están en `methodColors` del tema. */
const METHODS: Record<PaymentMethod, { label: string; tag: string }> = {
  efectivo: { label: 'Efectivo', tag: 'EF' },
  transferencia: { label: 'Transferencia', tag: 'TR' },
  mercadopago: { label: 'Mercado Pago', tag: 'MP' },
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
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.totalLabel}>{periodTitle(period, today)}</Text>
            <Text
              style={styles.totalAmount}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}>
              {formatMoney(totals.total)}
            </Text>
          </View>
          <Text style={styles.totalCount}>
            {totals.count} {totals.count === 1 ? 'cobro' : 'cobros'}
          </Text>
        </View>
        <View style={styles.bar}>
          {totals.total > 0 ? (
            METHOD_ORDER.map((m) =>
              totals[m] > 0 ? (
                <View key={m} style={{ flex: totals[m], backgroundColor: methodColors[m].bar }} />
              ) : null,
            )
          ) : (
            <View style={{ flex: 1, backgroundColor: colors.darkTrack }} />
          )}
        </View>
        <View style={styles.methods}>
          {METHOD_ORDER.map((m) => (
            <View key={m} style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={styles.methodLabelRow}>
                <View style={[styles.methodDot, { backgroundColor: methodColors[m].bar }]} />
                <Text
                  style={styles.methodLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}>
                  {METHODS[m].label}
                </Text>
              </View>
              <Text
                style={styles.methodAmount}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {formatMoney(totals[m])}
              </Text>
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
            <View style={[styles.tag, { backgroundColor: methodColors[item.method].soft }]}>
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
  title: { fontSize: fontSizes.screenTitle, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.sunken,
    borderRadius: radii.button,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: { backgroundColor: colors.card, boxShadow: shadows.segment },
  segmentText: { fontSize: fontSizes.label, fontWeight: '700', color: colors.body },
  segmentTextOn: { color: colors.text, fontWeight: '800' },
  total: { backgroundColor: colors.dark, borderRadius: radii.card, padding: 18, gap: 14 },
  totalTop: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  totalLabel: { fontSize: fontSizes.small, fontWeight: '600', color: colors.onDarkMuted },
  totalAmount: { fontSize: fontSizes.hero, fontWeight: '800', color: colors.onColor, letterSpacing: -1 },
  totalCount: { fontSize: fontSizes.small, fontWeight: '700', color: colors.onDarkSoft, paddingBottom: 6 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  methods: { flexDirection: 'row', gap: 8 },
  methodLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  methodDot: { width: 8, height: 8, borderRadius: 4 },
  methodLabel: { fontSize: fontSizes.caption, fontWeight: '600', color: colors.onDarkSoft, flexShrink: 1 },
  methodAmount: { fontSize: fontSizes.bodyLarge, fontWeight: '800', color: colors.onColor },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radii.box,
    padding: 14,
    boxShadow: shadows.card,
  },
  pendingIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.field,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingLabel: { fontSize: fontSizes.small, fontWeight: '600', color: colors.muted },
  pendingAmount: { fontSize: fontSizes.title, fontWeight: '800', color: colors.danger },
  listTitle: { fontSize: fontSizes.subtitle, fontWeight: '800', color: colors.text, marginTop: 6, marginBottom: 2 },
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
  rowFirst: { borderTopLeftRadius: radii.card, borderTopRightRadius: radii.card, marginTop: 8 },
  rowLast: { borderBottomLeftRadius: radii.card, borderBottomRightRadius: radii.card, borderBottomWidth: 0 },
  tag: {
    width: 36,
    height: 36,
    borderRadius: radii.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: { fontSize: fontSizes.micro, fontWeight: '800', color: colors.text },
  rowName: { fontSize: fontSizes.body, fontWeight: '700', color: colors.text },
  rowMeta: { fontSize: fontSizes.small, color: colors.muted, marginTop: 1 },
  rowAmount: { fontSize: fontSizes.body, fontWeight: '800', color: colors.text },
  emptyCard: { backgroundColor: colors.card, borderRadius: radii.card, marginTop: 8 },
});

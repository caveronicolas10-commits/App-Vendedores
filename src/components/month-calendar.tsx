import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import type { DaySummary } from '@/db/tickets';
import { MONTHS, monthGrid, monthLabel } from '@/lib/calendar';
import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes, radii, shadows } from '@/lib/theme';

/** Días de la semana del encabezado del calendario (lunes a domingo). */
const WEEKDAY_NAMES = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

/**
 * Tope de agrandado de la letra dentro de las celdas del calendario: son siete por fila y con
 * la letra del sistema muy grande el número y la cantidad no entran.
 */
const CELL_FONT_MAX = 1.3;

const monthKey = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, '0')}`;

/**
 * Encabezado de la pantalla principal (rediseño 2026-11): "Salidas" + mes grande (tocarlo abre
 * el selector de mes y año), botón "Hoy" si se está viendo otro mes, flechas y engranaje que
 * lleva a Ajustes.
 */
export function MonthHeader({
  year,
  month,
  today,
  onChangeMonth,
  onMove,
}: {
  year: number;
  month: number;
  today: string;
  onChangeMonth: (year: number, month: number) => void;
  onMove: (delta: number) => void;
}) {
  const { accent } = useProfile();
  const [picker, setPicker] = useState(false);
  const isCurrentMonth = today.startsWith(monthKey(year, month));

  return (
    <View style={styles.header}>
      {/* "Hoy" va arriba, junto a "Salidas": al lado de las flechas le sacaba lugar al mes. */}
      <View style={styles.titleBlock}>
        <View style={styles.overlineRow}>
          <Text style={styles.overline}>Salidas</Text>
          {!isCurrentMonth ? (
            <Pressable
              onPress={() =>
                onChangeMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1)
              }
              hitSlop={8}
              style={[styles.todayPill, { borderColor: accent }]}
              accessibilityRole="button"
              accessibilityLabel="Volver al mes actual">
              <Text style={[styles.todayText, { color: accent }]}>Hoy</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => setPicker(true)}
          hitSlop={6}
          style={styles.titleRow}
          accessibilityRole="button"
          accessibilityLabel={`${monthLabel(year, month)}. Elegir otro mes`}>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
            {monthLabel(year, month)}
          </Text>
          <Ionicons name="chevron-down" size={18} color={colors.muted} />
        </Pressable>
      </View>

      <Pressable
        onPress={() => onMove(-1)}
        style={styles.roundButton}
        accessibilityRole="button"
        accessibilityLabel="Mes anterior">
        <Ionicons name="chevron-back" size={20} color={colors.text} />
      </Pressable>
      <Pressable
        onPress={() => onMove(1)}
        style={styles.roundButton}
        accessibilityRole="button"
        accessibilityLabel="Mes siguiente">
        <Ionicons name="chevron-forward" size={20} color={colors.text} />
      </Pressable>
      <Pressable
        onPress={() => router.push('/ajustes')}
        style={[styles.roundButton, styles.darkButton]}
        accessibilityRole="button"
        accessibilityLabel="Ajustes y respaldo">
        <Ionicons name="settings-outline" size={20} color={colors.onColor} />
      </Pressable>

      <MonthPicker
        visible={picker}
        year={year}
        month={month}
        onClose={() => setPicker(false)}
        onPick={(y, m) => {
          setPicker(false);
          onChangeMonth(y, m);
        }}
      />
    </View>
  );
}

type Props = {
  year: number;
  month: number;
  today: string;
  days: Map<string, DaySummary>;
  onMove: (delta: number) => void;
  onSelectDay: (iso: string) => void;
};

/**
 * Calendario mensual (lunes a domingo). Cada día con pasajeros muestra una etiqueta con la
 * cantidad (ícono de persona, para no confundirla con el número del día) y puntos: verde =
 * hay pagados, rojo = hay saldos por cobrar. Los días pasados van en gris (con punto rojo si
 * quedó saldo). Hoy lleva un borde del color del perfil.
 */
export function MonthCalendar({ year, month, today, days, onMove, onSelectDay }: Props) {
  const { accent } = useProfile();
  const weeks = useMemo(() => monthGrid(year, month), [year, month]);

  // Deslizar a los costados cambia de mes.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (g.dx > 60) onMove(-1);
          else if (g.dx < -60) onMove(1);
        },
      }),
    [onMove],
  );

  return (
    <View style={styles.card}>
      <View style={styles.weekdays}>
        {WEEKDAY_NAMES.map((d) => (
          <Text key={d} style={styles.weekday} maxFontSizeMultiplier={CELL_FONT_MAX}>
            {d}
          </Text>
        ))}
      </View>

      <View style={styles.grid} {...pan.panHandlers}>
        {weeks.map((week) => (
          <View key={week[0].iso} style={styles.week}>
            {week.map((d) => {
              const info = days.get(d.iso);
              const hasPassengers = !!info && info.passengers > 0;
              const isToday = d.iso === today;
              const past = d.iso < today;
              const dots: string[] = [];
              if (info) {
                if (!past && info.paid > 0) dots.push(colors.dotPaid);
                if (info.owing > 0) dots.push(colors.dotOwing);
              }
              const label = hasPassengers
                ? `${d.day}, ${info.passengers} ${info.passengers === 1 ? 'pasajero' : 'pasajeros'}` +
                  (info.owing > 0 ? `, ${info.owing} con saldo` : '')
                : String(d.day);
              return (
                <Pressable
                  key={d.iso}
                  onPress={() => onSelectDay(d.iso)}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  style={({ pressed }) => [
                    styles.day,
                    hasPassengers && (past ? styles.dayPast : styles.dayTrip),
                    isToday && { borderColor: accent, borderWidth: 2 },
                    pressed && { opacity: 0.6 },
                  ]}>
                  <Text
                    maxFontSizeMultiplier={CELL_FONT_MAX}
                    style={[
                      styles.number,
                      !d.inMonth
                        ? { color: colors.faint }
                        : past
                          ? { color: colors.muted }
                          : { color: colors.text },
                      hasPassengers && styles.numberStrong,
                    ]}>
                    {d.day}
                  </Text>
                  {hasPassengers ? (
                    <View
                      style={[styles.count, past ? styles.countPast : { backgroundColor: accent }]}>
                      <Ionicons name="person" size={9} color={past ? colors.pastCountText : colors.onColor} />
                      <Text
                        maxFontSizeMultiplier={CELL_FONT_MAX}
                        style={[styles.countText, past && { color: colors.pastCountText }]}>
                        {info.passengers}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.dots}>
                    {dots.map((c) => (
                      <View key={c} style={[styles.dot, { backgroundColor: c }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Referencias debajo del calendario. */
export function CalendarLegend() {
  const { accent } = useProfile();
  return (
    <View style={styles.legend}>
      <View style={styles.legendItem}>
        <View style={[styles.count, styles.legendCount, { backgroundColor: accent }]}>
          <Ionicons name="person" size={8} color={colors.onColor} />
        </View>
        <Text style={styles.legendText}>Pasajeros</Text>
      </View>
      <Legend color={colors.dotPaid} text="Pagados" />
      <Legend color={colors.dotOwing} text="Saldos por cobrar" />
    </View>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{text}</Text>
    </View>
  );
}

/** Resumen del mes visible (tarjeta oscura): días con viajes, pasajeros y días con saldo. */
export function MonthSummary({
  year,
  month,
  days,
}: {
  year: number;
  month: number;
  days: Map<string, DaySummary>;
}) {
  const key = monthKey(year, month);
  let tripDays = 0;
  let passengers = 0;
  let owingDays = 0;
  for (const d of days.values()) {
    if (!d.date.startsWith(key) || d.passengers === 0) continue;
    tripDays++;
    passengers += d.passengers;
    if (d.owing > 0) owingDays++;
  }
  return (
    <View style={styles.summary} accessible accessibilityRole="summary">
      <Stat value={tripDays} label="Días con viajes" />
      <Stat value={passengers} label="Pasajeros del mes" />
      <Stat value={owingDays} label="Días con saldo" />
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MonthPicker(props: {
  visible: boolean;
  year: number;
  month: number;
  onClose: () => void;
  onPick: (year: number, month: number) => void;
}) {
  const { accent } = useProfile();
  const [year, setYear] = useState(props.year);
  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="fade"
      onShow={() => setYear(props.year)}
      onRequestClose={props.onClose}>
      <Pressable style={styles.backdrop} onPress={props.onClose}>
        <Pressable style={styles.picker}>
          <View style={styles.pickerHeader}>
            <Pressable
              onPress={() => setYear(year - 1)}
              style={styles.roundButton}
              accessibilityLabel="Año anterior">
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
            <Text style={styles.pickerYear}>{year}</Text>
            <Pressable
              onPress={() => setYear(year + 1)}
              style={styles.roundButton}
              accessibilityLabel="Año siguiente">
              <Ionicons name="chevron-forward" size={22} color={colors.text} />
            </Pressable>
          </View>
          <View style={styles.months}>
            {MONTHS.map((name, m) => {
              const selected = year === props.year && m === props.month;
              return (
                <Pressable
                  key={name}
                  onPress={() => props.onPick(year, m)}
                  style={[styles.monthCell, selected && { backgroundColor: accent }]}>
                  <Text
                    style={[styles.monthText, selected && { color: colors.onColor, fontWeight: '700' }]}>
                    {name.slice(0, 3)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleBlock: { flex: 1, minWidth: 0 },
  // Alto fijo para que el encabezado no salte cuando aparece "Hoy".
  overlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  overline: { fontSize: fontSizes.label, fontWeight: '600', color: colors.muted },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: {
    fontSize: fontSizes.display,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkButton: { backgroundColor: colors.dark },
  todayPill: {
    minHeight: 26,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    backgroundColor: colors.card,
  },
  todayText: { fontSize: fontSizes.label, fontWeight: '800' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 22,
    paddingVertical: 12,
    paddingHorizontal: 8,
    boxShadow: shadows.card,
  },
  weekdays: { flexDirection: 'row', paddingBottom: 8 },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: fontSizes.caption,
    fontWeight: '700',
    color: colors.muted,
  },
  grid: { gap: 4 },
  week: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 5,
    paddingBottom: 6,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayTrip: { backgroundColor: colors.soft, borderColor: colors.border },
  dayPast: { backgroundColor: colors.sunken, borderColor: colors.sunken },
  number: { fontSize: fontSizes.body, fontWeight: '600' },
  numberStrong: { fontWeight: '800' },
  count: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 20,
    paddingHorizontal: 5,
    borderRadius: 6,
  },
  countPast: { backgroundColor: colors.pastCount },
  countText: { fontSize: fontSizes.caption, fontWeight: '800', color: colors.onColor },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingHorizontal: 4,
    marginTop: 12,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendCount: { height: 16, paddingHorizontal: 4, borderRadius: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: fontSizes.small, fontWeight: '600', color: colors.body },
  summary: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    padding: 16,
    borderRadius: radii.panel,
    backgroundColor: colors.dark,
  },
  statValue: { fontSize: fontSizes.heading, fontWeight: '800', color: colors.onColor },
  statLabel: { fontSize: fontSizes.caption, fontWeight: '600', color: colors.onDarkMuted },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  picker: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: radii.card,
    padding: 16,
    boxShadow: shadows.popup,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerYear: { fontSize: fontSizes.heading, fontWeight: '800', color: colors.text },
  months: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: {
    width: '33.33%',
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.field,
  },
  monthText: { fontSize: fontSizes.bodyLarge, fontWeight: '600', color: colors.strong },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import type { DaySummary } from '@/db/tickets';
import { MONTHS, WEEKDAYS, monthGrid, monthLabel } from '@/lib/calendar';
import { useProfile } from '@/lib/profile-context';
import { alpha, colors, shadows, tint } from '@/lib/theme';

type Props = {
  year: number;
  month: number;
  today: string;
  days: Map<string, DaySummary>;
  onChangeMonth: (year: number, month: number) => void;
  onMove: (delta: number) => void;
  onSelectDay: (iso: string) => void;
};

// Saldo en rojo (no naranja): el naranja se confundía con el color de la app.
const DOT_PAID = '#10B981';
const DOT_OWING = '#EF4444';

/** Calendario mensual: puntos verdes (pagados) y rojos (saldos por cobrar) por día. */
export function MonthCalendar({
  year,
  month,
  today,
  days,
  onChangeMonth,
  onMove,
  onSelectDay,
}: Props) {
  const { accent } = useProfile();
  const [picker, setPicker] = useState(false);
  const weeks = useMemo(() => monthGrid(year, month), [year, month]);
  const isCurrentMonth = today.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`);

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
      <View style={styles.header}>
        <Pressable onPress={() => setPicker(true)} style={styles.titleButton} hitSlop={6}>
          <Text style={styles.title}>{monthLabel(year, month)}</Text>
          <Ionicons name="chevron-down" size={20} color={accent} />
        </Pressable>
        <View style={styles.nav}>
          {!isCurrentMonth ? (
            <Pressable
              onPress={() =>
                onChangeMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1)
              }
              style={[
                styles.todayPill,
                { backgroundColor: tint(accent, 0.92), borderColor: tint(accent, 0.8) },
              ]}>
              <Text style={[styles.todayText, { color: accent }]}>Hoy</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => onMove(-1)}
            style={styles.navButton}
            accessibilityLabel="Mes anterior">
            <Ionicons name="chevron-back" size={20} color={colors.muted} />
          </Pressable>
          <Pressable
            onPress={() => onMove(1)}
            style={styles.navButton}
            accessibilityLabel="Mes siguiente">
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.weekdays}>
        {WEEKDAYS.map((d, i) => (
          <Text key={i} style={styles.weekday}>
            {d}
          </Text>
        ))}
      </View>

      <View style={styles.grid} {...pan.panHandlers}>
        {weeks.map((week) => (
          <View key={week[0].iso} style={styles.week}>
            {week.map((d) => {
              const info = days.get(d.iso);
              const isToday = d.iso === today;
              const past = d.iso < today;
              const dots: string[] = [];
              if (info) {
                if (past) {
                  // Lo ya viajado: gris, salvo que quede plata por cobrar.
                  if (info.owing > 0) dots.push(DOT_OWING);
                  else dots.push(colors.faint);
                } else {
                  if (info.paid > 0) dots.push(DOT_PAID);
                  if (info.owing > 0) dots.push(DOT_OWING);
                }
              }
              const numberColor = !d.inMonth
                ? colors.faint
                : past
                  ? colors.subtle
                  : info
                    ? colors.strong
                    : '#475569';
              return (
                <Pressable
                  key={d.iso}
                  onPress={() => onSelectDay(d.iso)}
                  style={({ pressed }) => [
                    styles.day,
                    pressed && { backgroundColor: colors.soft },
                  ]}>
                  {isToday ? (
                    <View
                      style={[
                        styles.todayCircle,
                        {
                          backgroundColor: accent,
                          outlineColor: tint(accent, 0.75),
                          boxShadow: `0px 4px 10px 0px ${alpha(accent, 0.3)}`,
                        },
                      ]}>
                      <Text style={styles.todayNumber}>{d.day}</Text>
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.number,
                        { color: numberColor },
                        info && !past && { fontWeight: '700' },
                      ]}>
                      {d.day}
                    </Text>
                  )}
                  {/* Hoy también lleva sus puntos debajo del círculo, con sus colores. */}
                  <View style={[styles.dots, isToday && styles.todayDots]}>
                    {dots.map((c, i) => (
                      <View key={i} style={[styles.dot, { backgroundColor: c }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.legend}>
        <Legend color={DOT_PAID} text="Pagados" />
        <Legend color={DOT_OWING} text="Saldos por cobrar" />
      </View>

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

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{text}</Text>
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
            <Pressable onPress={() => setYear(year - 1)} style={styles.navButton}>
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
            <Text style={styles.pickerYear}>{year}</Text>
            <Pressable onPress={() => setYear(year + 1)} style={styles.navButton}>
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
                    style={[styles.monthText, selected && { color: '#FFFFFF', fontWeight: '700' }]}>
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
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.hairline,
    boxShadow: shadows.soft,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  titleButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 19, fontWeight: '700', color: colors.strong, letterSpacing: -0.3 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  navButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  todayPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 4,
  },
  todayText: { fontSize: 12, fontWeight: '700' },
  weekdays: {
    flexDirection: 'row',
    backgroundColor: colors.soft,
    borderRadius: 12,
    paddingVertical: 6,
    marginBottom: 6,
  },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.subtle },
  grid: { flex: 1 },
  week: { flex: 1, flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 16, margin: 2 },
  number: { fontSize: 15, fontWeight: '500' },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  // Más separación: el círculo de hoy tiene un contorno de 4 px por fuera.
  todayDots: { marginTop: 7 },
  todayCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineOffset: 2,
  },
  todayNumber: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    paddingTop: 12,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, fontWeight: '500', color: colors.muted },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 41, 66, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  picker: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    boxShadow: '0px 12px 32px 0px rgba(15, 41, 66, 0.16)',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerYear: { fontSize: 20, fontWeight: '800', color: colors.text },
  months: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: {
    width: '33.33%',
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  monthText: { fontSize: 15, fontWeight: '600', color: colors.strong },
});

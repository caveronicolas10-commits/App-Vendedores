import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CalendarLegend,
  MonthCalendar,
  MonthHeader,
  MonthSummary,
} from '@/components/month-calendar';
import { getDaySummaries, type DaySummary } from '@/db/tickets';
import { addMonths, monthGrid } from '@/lib/calendar';
import { toIsoDate } from '@/lib/format';

/**
 * Pantalla principal: calendario de salidas (rediseño 2026-11). El encabezado es el del diseño:
 * mes con flechas y engranaje de Ajustes. La búsqueda de boletos y los Clientes están en Ajustes.
 */
export default function Calendario() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  const [view, setView] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [days, setDays] = useState<Map<string, DaySummary>>(new Map());

  // Se recarga al volver a la pantalla (después de emitir o editar) y al cambiar de mes.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setToday(toIsoDate(new Date()));
      const grid = monthGrid(view.year, view.month);
      const from = grid[0][0].iso;
      const to = grid[grid.length - 1][6].iso;
      getDaySummaries(db, from, to).then((rows) => {
        if (active) setDays(new Map(rows.map((r) => [r.date, r])));
      });
      return () => {
        active = false;
      };
    }, [db, view]),
  );

  const move = useCallback(
    (delta: number) => setView((v) => addMonths(v.year, v.month, delta)),
    [],
  );

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingHorizontal: 12,
        paddingBottom: 16,
        gap: 12,
      }}>
      <MonthHeader
        year={view.year}
        month={view.month}
        today={today}
        onChangeMonth={(year, month) => setView({ year, month })}
        onMove={move}
      />
      <MonthCalendar
        year={view.year}
        month={view.month}
        today={today}
        days={days}
        onMove={move}
        onSelectDay={(iso) => router.push(`/dia/${iso}`)}
      />
      <CalendarLegend />
      <MonthSummary year={view.year} month={view.month} days={days} />
    </ScrollView>
  );
}

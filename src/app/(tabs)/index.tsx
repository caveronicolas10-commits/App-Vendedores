import { router } from 'expo-router';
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
import { QueryState, useFocusedQuery } from '@/components/query-state';
import { getDaySummaries } from '@/db/tickets';
import { addMonths, monthGrid } from '@/lib/calendar';
import { toIsoDate } from '@/lib/format';

/**
 * Pantalla principal: calendario de salidas (rediseño 2026-11). El encabezado es el del diseño:
 * mes con flechas y engranaje de Ajustes. La búsqueda de boletos y los Clientes están en Ajustes.
 */
export default function Calendario() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const today = toIsoDate(new Date());
  const [view, setView] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const { data: days, failed, retry } = useFocusedQuery(
    useCallback(async () => {
      const grid = monthGrid(view.year, view.month);
      const from = grid[0][0].iso;
      const to = grid[grid.length - 1][6].iso;
      const rows = await getDaySummaries(db, from, to);
      return new Map(rows.map((r) => [r.date, r]));
    }, [db, view]),
    true,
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
      {days ? (
        <>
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
        </>
      ) : (
        <QueryState failed={failed} retry={retry} />
      )}
    </ScrollView>
  );
}

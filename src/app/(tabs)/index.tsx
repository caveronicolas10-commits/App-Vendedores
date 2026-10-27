import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { MonthCalendar } from '@/components/month-calendar';
import { getDaySummaries, type DaySummary } from '@/db/tickets';
import { addMonths, monthGrid } from '@/lib/calendar';
import { toIsoDate } from '@/lib/format';

export default function Calendario() {
  const db = useSQLiteContext();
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

  return (
    <View style={{ flex: 1 }}>
      <AppHeader />
      <View style={{ flex: 1, paddingHorizontal: 16, paddingBottom: 12 }}>
        <MonthCalendar
          year={view.year}
          month={view.month}
          today={today}
          days={days}
          onChangeMonth={(year, month) => setView({ year, month })}
          onMove={(delta) => setView((v) => addMonths(v.year, v.month, delta))}
          onSelectDay={(iso) => router.push(`/dia/${iso}`)}
        />
      </View>
    </View>
  );
}

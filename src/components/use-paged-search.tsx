import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { pagedSearch, type SearchState } from '@/lib/paged-search';
import { QueryState } from './query-state';
import { Button } from './ui';

type Search<T> = (db: SQLiteDatabase, query: string, offset: number, limit: number) => Promise<T[]>;
type Results<T> = SearchState<T> & { query: string; next: () => void };

export function usePagedSearch<T>(search: Search<T>) {
  const db = useSQLiteContext();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Results<T> | null>(null);
  const term = query.trim();

  useFocusEffect(
    useCallback(() => {
      setResult(null);
      const session = pagedSearch(
        (offset, limit) => search(db, term, offset, limit),
        (state) => setResult({ ...state, query: term, next: session.next }),
      );
      // No consultar la base por cada tecla. La lista inicial no tiene demora.
      const timer = term ? setTimeout(session.next, 180) : null;
      if (!term) void session.next();
      return () => {
        if (timer !== null) clearTimeout(timer);
        session.close();
      };
    }, [db, search, term]),
  );

  const current = result?.query === term ? result : null;
  const waiting = !current || current.loading || current.failed;
  const footer = waiting ? (
    <QueryState failed={!!current?.failed} retry={() => current?.next()} />
  ) : current.hasMore ? (
    <Button title="Ver más" variant="secondary" onPress={current.next} />
  ) : undefined;
  return {
    query,
    setQuery,
    rows: waiting && !current?.rows.length ? null : current?.rows ?? null,
    hasMore: current?.hasMore ?? false,
    footer,
  };
}

export type SearchState<T> = {
  rows: T[];
  loading: boolean;
  failed: boolean;
  hasMore: boolean;
};

/** Una sesión por texto y pantalla. La fila extra indica si queda otra página sin hacer COUNT. */
export function pagedSearch<T>(
  read: (offset: number, limit: number) => Promise<T[]>,
  publish: (state: SearchState<T>) => void,
  size = 60,
) {
  let rows: T[] = [];
  let hasMore = true;
  let loading = false;
  let closed = false;

  async function next() {
    if (closed || loading || !hasMore) return;
    loading = true;
    publish({ rows, loading, failed: false, hasMore });
    try {
      const page = await read(rows.length, size + 1);
      if (closed) return;
      hasMore = page.length > size;
      rows = rows.concat(page.slice(0, size));
      publish({ rows, loading: false, failed: false, hasMore });
    } catch {
      if (!closed) publish({ rows, loading: false, failed: true, hasMore });
    } finally {
      loading = false;
    }
  }

  return {
    next,
    close() {
      closed = true;
    },
  };
}

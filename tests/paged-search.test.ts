import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pagedSearch, type SearchState } from '@/lib/paged-search';

describe('páginas de búsqueda', () => {
  it('ignora una consulta anterior que termina después de cambiar el texto', async () => {
    const slow = Promise.withResolvers<number[]>();
    const states: SearchState<number>[] = [];
    const first = pagedSearch(() => slow.promise, (s) => states.push(s));
    const pending = first.next();
    first.close();
    const second = pagedSearch(async () => [2], (s) => states.push(s));
    await second.next();
    slow.resolve([1]);
    await pending;
    assert.deepEqual(states.at(-1)?.rows, [2]);
    assert.equal(states.length, 3);
  });

  it('ignora el doble toque, respeta la fila extra y se detiene al completar la lista', async () => {
    const offsets: number[] = [];
    const states: SearchState<number>[] = [];
    const list = pagedSearch(async (offset, limit) => {
      offsets.push(offset);
      return [1, 2, 3, 4].slice(offset, offset + limit);
    }, (s) => states.push(s), 2);
    await Promise.all([list.next(), list.next()]);
    assert.deepEqual(states.at(-1)?.rows, [1, 2]);
    assert.equal(states.at(-1)?.hasMore, true);
    await list.next();
    await list.next();
    assert.deepEqual(offsets, [0, 2]);
    assert.deepEqual(states.at(-1)?.rows, [1, 2, 3, 4]);
    assert.equal(states.at(-1)?.hasMore, false);
  });

  it('al fallar la segunda página conserva la primera y reintenta desde el mismo lugar', async () => {
    const states: SearchState<number>[] = [];
    let fail = true;
    const list = pagedSearch(async (offset, limit) => {
      if (offset && fail) throw new Error('Error de lectura');
      return [1, 2, 3].slice(offset, offset + limit);
    }, (s) => states.push(s), 2);
    await list.next();
    await list.next();
    assert.deepEqual(states.at(-1), { rows: [1, 2], loading: false, failed: true, hasMore: true });
    fail = false;
    await list.next();
    assert.deepEqual(states.at(-1)?.rows, [1, 2, 3]);
    assert.equal(states.at(-1)?.failed, false);
  });
});

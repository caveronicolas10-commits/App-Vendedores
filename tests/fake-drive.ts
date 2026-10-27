// Google Drive falso en memoria: responde los pedidos que hace DriveClient como la API v3.

type StoredFile = {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  createdTime: string;
  content: string;
  trashed: boolean;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export class FakeDrive {
  files = new Map<string, StoredFile>();
  requests: { method: string; url: string; auth: string | null }[] = [];
  /** Respuestas forzadas para los próximos pedidos (ej. 401, error de red). */
  failNext: ('401' | 'network' | '500')[] = [];
  private seq = 0;

  fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const method = init.method ?? 'GET';
    const headers = (init.headers ?? {}) as Record<string, string>;
    this.requests.push({ method, url, auth: headers.Authorization ?? null });

    const forced = this.failNext.shift();
    if (forced === 'network') throw new TypeError('Network request failed');
    if (forced === '401') return json({ error: 'invalid token' }, 401);
    if (forced === '500') return json({ error: 'backend error' }, 500);
    if (!headers.Authorization?.startsWith('Bearer ')) return json({ error: 'no auth' }, 401);

    const u = new URL(url);
    const path = u.pathname;

    if (path === '/upload/drive/v3/files' && method === 'POST') {
      const boundary = /boundary=(.+)$/.exec(headers['Content-Type'] ?? '')![1];
      const parts = String(init.body)
        .split(`--${boundary}`)
        .slice(1, -1)
        .map((p) => p.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''));
      const meta = JSON.parse(parts[0]) as { name: string; parents: string[]; mimeType: string };
      return json(this.add({ ...meta, content: parts[1] }));
    }

    const byId = /^\/drive\/v3\/files\/([^/]+)$/.exec(path);
    if (byId) {
      const f = this.files.get(byId[1]);
      if (!f) return json({ error: 'not found' }, 404);
      if (method === 'DELETE') {
        this.files.delete(f.id);
        return new Response(null, { status: 204 });
      }
      if (u.searchParams.get('alt') === 'media') return new Response(f.content);
      return json({ id: f.id, trashed: f.trashed });
    }

    if (path === '/drive/v3/files' && method === 'POST') {
      const meta = JSON.parse(String(init.body)) as { name: string; mimeType: string };
      return json({ id: this.add({ ...meta, parents: [], content: '' }).id });
    }

    if (path === '/drive/v3/files' && method === 'GET') {
      const q = u.searchParams.get('q') ?? '';
      let list = [...this.files.values()].filter((f) => !f.trashed);
      const folder = /mimeType='([^']+)' and name='([^']+)'/.exec(q);
      if (folder) list = list.filter((f) => f.mimeType === folder[1] && f.name === folder[2]);
      const parent = /'([^']+)' in parents/.exec(q);
      if (parent) list = list.filter((f) => f.parents.includes(parent[1]));
      if (u.searchParams.get('orderBy') === 'createdTime desc') {
        list.sort((a, b) => b.createdTime.localeCompare(a.createdTime));
      }
      return json({
        files: list.map(({ id, name, createdTime, content }) => ({
          id,
          name,
          createdTime,
          size: String(content.length),
        })),
      });
    }

    return json({ error: `no implementado: ${method} ${path}` }, 400);
  };

  add(f: { name: string; mimeType: string; parents: string[]; content: string }): StoredFile {
    this.seq += 1;
    const file: StoredFile = {
      ...f,
      id: `f${this.seq}`,
      createdTime: new Date(Date.UTC(2026, 9, 1, 0, 0, this.seq)).toISOString(),
      trashed: false,
    };
    this.files.set(file.id, file);
    return file;
  }

  /** Archivos (no carpetas) dentro de una carpeta. */
  filesIn(folderId: string) {
    return [...this.files.values()].filter((f) => f.parents.includes(folderId));
  }

  folders() {
    return [...this.files.values()].filter(
      (f) => f.mimeType === 'application/vnd.google-apps.folder',
    );
  }
}

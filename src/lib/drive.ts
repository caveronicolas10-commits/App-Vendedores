/**
 * Cliente mínimo de la API de Google Drive v3 (sin librerías: fetch directo). Con el permiso
 * `drive.file`, la app solo ve y toca los archivos que creó ella.
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DRIVE_FOLDER_NAME = 'Mis Pasajeros';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

export type DriveFile = { id: string; name: string; createdTime: string; size?: string };

export class DriveError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export type DriveAuth = {
  /** Token de acceso vigente (lo renueva el inicio de sesión de Google). */
  getAccessToken: () => Promise<string>;
  /** Se llama con un token rechazado (401) antes de reintentar una vez. */
  invalidateToken?: (token: string) => Promise<void>;
};

export class DriveClient {
  private auth: DriveAuth;
  private fetchFn: Fetch;

  constructor(auth: DriveAuth, fetchFn: Fetch = (url, init) => fetch(url, init)) {
    this.auth = auth;
    this.fetchFn = fetchFn;
  }

  private async request(url: string, init: RequestInit = {}, retry = true): Promise<Response> {
    const token = await this.auth.getAccessToken();
    const res = await this.fetchFn(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
    });
    if (res.status === 401 && retry) {
      await this.auth.invalidateToken?.(token);
      return this.request(url, init, false);
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new DriveError(`Google Drive respondió ${res.status}. ${detail}`.trim(), res.status);
    }
    return res;
  }

  /** Carpeta "Mis Pasajeros": usa la guardada si sigue existiendo; si no, la busca o la crea. */
  async ensureFolder(cachedId: string | null): Promise<string> {
    if (cachedId) {
      try {
        const res = await this.request(`${API}/files/${cachedId}?fields=id,trashed`);
        const f = (await res.json()) as { id: string; trashed?: boolean };
        if (!f.trashed) return f.id;
      } catch (e) {
        if (!(e instanceof DriveError && e.status === 404)) throw e;
      }
    }
    const q = `mimeType='${FOLDER_MIME}' and name='${DRIVE_FOLDER_NAME}' and trashed=false`;
    const found = await this.request(
      `${API}/files?q=${encodeURIComponent(q)}&spaces=drive&fields=files(id)`,
    );
    const { files } = (await found.json()) as { files: { id: string }[] };
    if (files.length > 0) return files[0].id;

    const created = await this.request(`${API}/files?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: FOLDER_MIME }),
    });
    return ((await created.json()) as { id: string }).id;
  }

  /** Sube un archivo JSON a la carpeta (subida "multipart": datos + contenido en un pedido). */
  async upload(folderId: string, name: string, content: string): Promise<DriveFile> {
    const boundary = `mispasajeros${Date.now()}`;
    const res = await this.request(
      `${UPLOAD}/files?uploadType=multipart&fields=id,name,createdTime,size`,
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body: multipartBody(
          boundary,
          { name, parents: [folderId], mimeType: 'application/json' },
          content,
        ),
      },
    );
    return (await res.json()) as DriveFile;
  }

  /** Respaldos de la carpeta, el más nuevo primero. */
  async list(folderId: string): Promise<DriveFile[]> {
    const q = `'${folderId}' in parents and trashed=false`;
    const res = await this.request(
      `${API}/files?q=${encodeURIComponent(q)}&orderBy=createdTime desc&pageSize=100&fields=files(id,name,createdTime,size)`,
    );
    return ((await res.json()) as { files: DriveFile[] }).files;
  }

  async download(fileId: string): Promise<string> {
    const res = await this.request(`${API}/files/${fileId}?alt=media`);
    return res.text();
  }

  async remove(fileId: string): Promise<void> {
    await this.request(`${API}/files/${fileId}`, { method: 'DELETE' });
  }

  /** Deja solo los `keep` respaldos más nuevos. Devuelve cuántos borró. */
  async prune(folderId: string, keep: number): Promise<number> {
    const old = filesToPrune(await this.list(folderId), keep);
    for (const f of old) await this.remove(f.id);
    return old.length;
  }
}

export function multipartBody(boundary: string, metadata: object, content: string): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json',
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');
}

/** Los que sobran después de los `keep` más nuevos (sin importar el orden recibido). */
export function filesToPrune(files: DriveFile[], keep: number): DriveFile[] {
  return [...files].sort((a, b) => b.createdTime.localeCompare(a.createdTime)).slice(keep);
}

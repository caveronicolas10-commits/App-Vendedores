import Constants from 'expo-constants';
import { TurboModuleRegistry } from 'react-native';

import { DRIVE_SCOPE, DriveClient } from './drive';

type GoogleLib = typeof import('react-native-nitro-google-signin');

/**
 * Inicio de sesión con Google (react-native-nitro-google-signin) para el respaldo en Drive.
 * Es nativo: está en el APK y en la build de desarrollo, no en Expo Go. Se carga solo si el
 * módulo existe, para que en Expo Go no falle al importar.
 */
function lib(): GoogleLib | null {
  if (!TurboModuleRegistry.get('NitroModules')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-nitro-google-signin') as GoogleLib;
  } catch {
    return null;
  }
}

/** Id del cliente "Aplicación web" del proyecto de Google Cloud (no es secreto). */
function webClientId(): string {
  return (Constants.expoConfig?.extra?.googleWebClientId as string | undefined) ?? '';
}

/**
 * unavailable: Expo Go (falta el módulo nativo) · unconfigured: falta el id de Google Cloud
 * en app.json · ready: se puede conectar.
 */
export type GoogleStatus = 'unavailable' | 'unconfigured' | 'ready';

export function googleStatus(): GoogleStatus {
  if (!lib()) return 'unavailable';
  return webClientId() ? 'ready' : 'unconfigured';
}

let configured = false;

function google(): GoogleLib['GoogleOneTapSignIn'] {
  const g = lib();
  if (!g || !webClientId()) throw new Error('Google Drive no está disponible en esta versión.');
  if (!configured) {
    g.GoogleOneTapSignIn.configure({ webClientId: webClientId(), scopes: [DRIVE_SCOPE] });
    configured = true;
  }
  return g.GoogleOneTapSignIn;
}

/**
 * Elegir cuenta y dar permiso para los archivos de la app en Drive. Devuelve el mail de la
 * cuenta, o null si el vendedor canceló.
 */
export async function connectGoogleDrive(): Promise<string | null> {
  const g = google();
  const { isSuccessResponse } = lib()!;
  await g.checkPlayServices(true);
  const res = await g.presentExplicitSignIn();
  if (!isSuccessResponse(res) || !res.data) return null;
  if (!res.data.scopes.includes(DRIVE_SCOPE)) {
    const auth = await g.requestScopes([DRIVE_SCOPE]);
    if (!auth.accessToken) return null;
  }
  await g.getTokens(); // confirma que el permiso quedó dado
  return res.data.user.email ?? res.data.user.name ?? 'Cuenta de Google';
}

/** Cliente de Drive con la cuenta conectada en este teléfono, o null si no hay sesión. */
export function driveClient(): DriveClient | null {
  if (googleStatus() !== 'ready') return null;
  const g = google();
  if (!g.getCurrentUser()) return null;
  return new DriveClient({
    getAccessToken: async () => (await g.getTokens()).accessToken,
    invalidateToken: (token) => g.clearCachedAccessToken(token),
  });
}

/** Cierra la sesión y le quita el permiso a la app. */
export async function disconnectGoogleDrive(): Promise<void> {
  if (googleStatus() !== 'ready') return;
  const g = google();
  const user = g.getCurrentUser();
  await g.signOut().catch(() => {});
  if (user) await g.revokeAccess(user.user.email ?? user.user.id).catch(() => {});
}

import { requireOptionalNativeModule } from 'expo';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { getAvisosConfig } from '@/db/settings';
import { listTicketsBetween } from '@/db/tickets';
import { AVISOS_DAYS, oneAtATime, planAvisos, summarizeDays } from './avisos';
import { fromIsoDate, toIsoDate } from './format';

type NotificationsLib = typeof import('expo-notifications');

const CHANNEL_ID = 'avisos';

/**
 * expo-notifications es nativo: está en el APK y en las builds nuevas. En una build de
 * desarrollo vieja (sin el módulo) no se carga, para que la app no falle al abrir.
 */
function lib(): NotificationsLib | null {
  if (!requireOptionalNativeModule('ExpoNotificationScheduler')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationsLib;
  } catch {
    return null;
  }
}

export function avisosAvailable(): boolean {
  return lib() !== null;
}

let ready = false;

/** Canal de Android (hace falta antes de pedir permiso) y cómo se ven con la app abierta. */
async function setup(n: NotificationsLib) {
  if (ready) return;
  n.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await n.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Avisos',
      description: 'Resumen del día y saldos por cobrar',
      importance: n.AndroidImportance.DEFAULT,
    });
  }
  ready = true;
}

export type AvisosPermission = 'granted' | 'undetermined' | 'denied' | 'unavailable';

export async function avisosPermission(): Promise<AvisosPermission> {
  const n = lib();
  if (!n) return 'unavailable';
  await setup(n);
  const p = await n.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/** Muestra el pedido de permiso de Android (si todavía se puede preguntar). */
export async function requestAvisosPermission(): Promise<AvisosPermission> {
  const n = lib();
  if (!n) return 'unavailable';
  await setup(n);
  const p = await n.requestPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/**
 * Borra los avisos programados y vuelve a programar los de los próximos días con los datos de
 * ahora. Se llama al abrir la app, al dejarla y al cambiar la configuración. Las llamadas van de
 * a una (al aceptar el permiso, por ejemplo, llegan dos casi juntas).
 */
export const rescheduleAvisos = oneAtATime(async (db: SQLiteDatabase, at?: Date) => {
  const n = lib();
  if (!n) return;
  await setup(n);
  await n.cancelAllScheduledNotificationsAsync();

  const config = await getAvisosConfig(db);
  if (!config.resumen && !config.saldos) return;
  if (!(await n.getPermissionsAsync()).granted) return;

  const now = at ?? new Date();
  const from = toIsoDate(now);
  const to = fromIsoDate(from);
  to.setDate(to.getDate() + AVISOS_DAYS); // un día más: los saldos se avisan la noche anterior
  const days = summarizeDays(await listTicketsBetween(db, from, toIsoDate(to)));

  for (const aviso of planAvisos(now, config, days)) {
    await n.scheduleNotificationAsync({
      identifier: aviso.id,
      content: { title: aviso.title, body: aviso.body, data: { fecha: aviso.date } },
      trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: aviso.at, channelId: CHANNEL_ID },
    });
  }
});

/** Aviso tocado: id de la notificación (para no abrirlo dos veces) y día de la lista. */
export type TappedAviso = { id: string; date: string };

function tapped(
  response: import('expo-notifications').NotificationResponse | null,
): TappedAviso | null {
  const fecha = response?.notification.request.content.data?.fecha;
  return response && typeof fecha === 'string'
    ? { id: response.notification.request.identifier, date: fecha }
    : null;
}

/** El aviso que tocó el vendedor para abrir la app (si hubo uno sin atender). */
export function takeTappedAviso(): TappedAviso | null {
  const n = lib();
  if (!n) return null;
  const response = n.getLastNotificationResponse();
  if (response) n.clearLastNotificationResponse();
  return tapped(response);
}

/** Avisa cada vez que se toca un aviso con la app ya abierta o en segundo plano. */
export function onAvisoTapped(listener: (aviso: TappedAviso) => void): () => void {
  const n = lib();
  if (!n) return () => {};
  const sub = n.addNotificationResponseReceivedListener((response) => {
    // Android lo guarda como "último tocado": si la app se recrea, no tiene que abrirse de nuevo.
    n.clearLastNotificationResponse();
    const aviso = tapped(response);
    if (aviso) listener(aviso);
  });
  return () => sub.remove();
}

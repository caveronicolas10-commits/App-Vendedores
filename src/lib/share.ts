import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { TurboModuleRegistry } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { TicketViewRef } from '@/components/ticket-view';
import type { Profile, Ticket } from '@/db/types';
import { normalize, padTicketNumber } from './format';
import { whatsAppNumber } from './phone';

/** "boleto-0012-perez" */
function baseName(ticket: Ticket, profile: Profile) {
  const title = normalize(profile.document_title).replace(/[^a-z0-9]+/g, '-') || 'boleto';
  const last = normalize(ticket.last_name).replace(/[^a-z0-9]+/g, '-');
  return `${title}-${padTicketNumber(ticket.number)}-${last}`;
}

/** Saca la imagen PNG del boleto dibujado y la deja en la caché con un nombre legible. */
export async function captureTicket(
  view: TicketViewRef,
  ticket: Ticket,
  profile: Profile,
): Promise<string> {
  const tmp = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  const target = new File(Paths.cache, `${baseName(ticket, profile)}.png`);
  if (target.exists) target.delete();
  await new File(tmp).copy(target);
  return target.uri;
}

/** Menú de compartir de Android: el vendedor elige la app y el contacto. */
export async function shareImage(uri: string) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este teléfono no permite compartir archivos.');
  }
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Enviar boleto' });
}

type RNShare = {
  shareSingle: (options: Record<string, unknown>) => Promise<unknown>;
  isPackageInstalled: (pkg: string) => Promise<{ isInstalled: boolean }>;
  Social: { WHATSAPP: string; WHATSAPPBUSINESS: string };
};

/**
 * react-native-share es nativo: está en el APK pero no en Expo Go. Se carga solo si el módulo
 * existe, para que en Expo Go no falle al importar.
 */
function nativeShare(): RNShare | null {
  if (!TurboModuleRegistry.get('RNShare')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-share').default as RNShare;
}

/**
 * Abre el chat de WhatsApp del pasajero con la imagen del boleto adjunta.
 * Si no se puede (Expo Go, sin celular cargado, número incompleto o sin WhatsApp),
 * abre el menú de compartir. Devuelve qué camino usó.
 */
export async function sendToWhatsApp(uri: string, phone: string): Promise<'chat' | 'menu'> {
  const share = nativeShare();
  const number = whatsAppNumber(phone);
  if (share && number) {
    for (const [pkg, social] of [
      ['com.whatsapp', share.Social.WHATSAPP],
      ['com.whatsapp.w4b', share.Social.WHATSAPPBUSINESS],
    ] as const) {
      try {
        if (!(await share.isPackageInstalled(pkg)).isInstalled) continue;
        await share.shareSingle({
          social,
          url: uri,
          type: 'image/png',
          whatsAppNumber: number,
          failOnCancel: false,
        });
        return 'chat';
      } catch {
        // Probar la siguiente app o caer al menú de compartir.
      }
    }
  }
  await shareImage(uri);
  return 'menu';
}

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import { captureRef } from 'react-native-view-shot';

import type { TicketViewRef } from '@/components/ticket-view';
import type { Profile, Ticket } from '@/db/types';
import { normalize } from './format';

/** "boleto-0012-perez" */
function baseName(ticket: Ticket, profile: Profile) {
  const title = normalize(profile.document_title).replace(/[^a-z0-9]+/g, '-') || 'boleto';
  const last = normalize(ticket.last_name).replace(/[^a-z0-9]+/g, '-');
  return `${title}-${String(ticket.number).padStart(4, '0')}-${last}`;
}

/** Copia un archivo temporal a la caché con un nombre legible para quien lo recibe. */
async function withName(uri: string, name: string): Promise<string> {
  const target = new File(Paths.cache, name);
  if (target.exists) target.delete();
  await new File(uri).copy(target);
  return target.uri;
}

/** Saca una imagen PNG del boleto en pantalla y abre el menú de compartir (WhatsApp, etc.). */
export async function shareTicketPng(
  view: RefObject<TicketViewRef | null>,
  ticket: Ticket,
  profile: Profile,
) {
  if (!view.current) throw new Error('El boleto todavía no se dibujó.');
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este teléfono no permite compartir archivos.');
  }
  const tmp = await captureRef(view.current, { format: 'png', quality: 1, result: 'tmpfile' });
  const uri = await withName(tmp, `${baseName(ticket, profile)}.png`);
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Enviar boleto' });
}

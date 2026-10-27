import { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import type { Ticket } from '@/db/types';
import { useProfile } from '@/lib/profile-context';
import { captureTicket, sendToWhatsApp, shareImage } from '@/lib/share';
import { TicketView, type TicketViewRef } from './ticket-view';

export type SendMode = 'whatsapp' | 'share';

type Job = { ticket: Ticket; mode: SendMode };

/**
 * Envía boletos desde listas donde el boleto no está a la vista: lo dibuja fuera de la
 * pantalla, saca la imagen y la manda. Devuelve `send`, el id del boleto que se está
 * enviando y el elemento que hay que poner en la pantalla.
 */
export function useTicketSender() {
  const { profile } = useProfile();
  const [job, setJob] = useState<Job | null>(null);
  const ref = useRef<TicketViewRef>(null);

  const send = (ticket: Ticket, mode: SendMode) => {
    if (!job) setJob({ ticket, mode });
  };

  const onReady = async () => {
    if (!job || !profile || !ref.current) return;
    try {
      const uri = await captureTicket(ref.current, job.ticket, profile);
      if (job.mode === 'whatsapp') await sendToWhatsApp(uri, job.ticket.phone);
      else await shareImage(uri);
    } catch (e) {
      Alert.alert('No se pudo enviar', String(e));
    } finally {
      setJob(null);
    }
  };

  const element =
    job && profile ? (
      <View style={styles.offscreen} pointerEvents="none">
        <TicketView
          key={`${job.ticket.id}-${job.mode}`}
          ref={ref}
          ticket={job.ticket}
          profile={profile}
          onReady={onReady}
        />
      </View>
    ) : null;

  return { send, sendingId: job?.ticket.id ?? null, element };
}

const styles = StyleSheet.create({
  // Fuera de la pantalla pero dibujado, para poder capturarlo.
  offscreen: { position: 'absolute', left: -10000, top: 0 },
});

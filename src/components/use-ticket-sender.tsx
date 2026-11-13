import { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import type { Ticket } from '@/db/types';
import { useProfile } from '@/lib/profile-context';
import { captureTicket, sendToWhatsApp } from '@/lib/share';
import { TicketView, type TicketViewRef } from './ticket-view';

/**
 * Envía boletos por WhatsApp desde listas donde el boleto no está a la vista: lo dibuja fuera
 * de la pantalla, saca la imagen y la manda. Devuelve `send`, el id del boleto que se está
 * enviando y el elemento que hay que poner en la pantalla.
 */
export function useTicketSender() {
  const { profile } = useProfile();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const ref = useRef<TicketViewRef>(null);

  const send = (next: Ticket) => {
    if (!ticket) setTicket(next);
  };

  const onReady = async () => {
    if (!ticket || !profile || !ref.current) return;
    try {
      const uri = await captureTicket(ref.current, ticket, profile);
      await sendToWhatsApp(uri, ticket.phone);
    } catch (e) {
      Alert.alert('No se pudo enviar', String(e));
    } finally {
      setTicket(null);
    }
  };

  const element =
    ticket && profile ? (
      <View style={styles.offscreen} pointerEvents="none">
        <TicketView key={ticket.id} ref={ref} ticket={ticket} profile={profile} onReady={onReady} />
      </View>
    ) : null;

  return { send, sendingId: ticket?.id ?? null, element };
}

const styles = StyleSheet.create({
  // Fuera de la pantalla pero dibujado, para poder capturarlo.
  offscreen: { position: 'absolute', left: -10000, top: 0 },
});

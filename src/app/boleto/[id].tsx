import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  TICKET_FRAME,
  TICKET_WIDTH,
  TicketView,
  type TicketViewRef,
} from '@/components/ticket-view';
import { Button } from '@/components/ui';
import { getTicket } from '@/db/tickets';
import type { Ticket } from '@/db/types';
import { formatTicketNumber } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { captureTicket, sendToWhatsApp, shareImage } from '@/lib/share';
import { colors, shadows } from '@/lib/theme';

/** Ancho del boleto con su marco (ver TicketView). */
const FRAMED_WIDTH = TICKET_WIDTH + TICKET_FRAME * 2;

export default function BoletoDetalle() {
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState<'whatsapp' | 'share' | null>(null);
  const [height, setHeight] = useState(0);
  const ticketRef = useRef<TicketViewRef>(null);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      getTicket(db, Number(id)).then(setTicket);
    }, [db, id]),
  );

  if (!ticket || !profile) return null;

  // En pantallas angostas el boleto se achica solo en la vista previa; la imagen sale completa.
  const scale = Math.min(1, (width - 8) / FRAMED_WIDTH);

  const send = async (mode: 'whatsapp' | 'share') => {
    if (!ticketRef.current) return;
    setBusy(mode);
    try {
      const uri = await captureTicket(ticketRef.current, ticket, profile);
      if (mode === 'whatsapp') await sendToWhatsApp(uri, ticket.phone);
      else await shareImage(uri);
    } catch (e) {
      Alert.alert('No se pudo enviar', String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `Boleto ${formatTicketNumber(ticket.number)}` }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={{
            width: FRAMED_WIDTH * scale,
            alignSelf: 'center',
            alignItems: 'center',
          }}>
          <View
            onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
            style={{
              transform: [{ scale }],
              transformOrigin: 'top center',
              // La escala no achica el espacio que ocupa: se descuenta a mano.
              marginBottom: -height * (1 - scale),
            }}>
            <TicketView ref={ticketRef} ticket={ticket} profile={profile} />
          </View>
        </View>
        <Text style={styles.note}>
          Se envía con los datos actuales de tu perfil. Los datos del pasajero y el precio son los
          del boleto.
        </Text>
        <View style={styles.links}>
          <Button
            title="Editar"
            icon="create-outline"
            variant="secondary"
            onPress={() => router.push(`/boleto/editar/${ticket.id}`)}
            style={{ flex: 1 }}
          />
          {ticket.client_id ? (
            <Button
              title="Ficha del cliente"
              icon="person-outline"
              variant="secondary"
              onPress={() => router.push(`/cliente/${ticket.client_id}`)}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <Button
          title="Compartir"
          icon="share-social-outline"
          variant="soft"
          onPress={() => send('share')}
          loading={busy === 'share'}
          disabled={busy !== null}
          style={{ flex: 1 }}
        />
        <Button
          title="WhatsApp"
          icon="logo-whatsapp"
          color={colors.success}
          onPress={() => send('whatsapp')}
          loading={busy === 'whatsapp'}
          disabled={busy !== null}
          style={{ flex: 1.3 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 12, paddingHorizontal: 4 },
  note: {
    color: colors.muted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 16,
  },
  links: { flexDirection: 'row', gap: 10, marginTop: 14, paddingHorizontal: 12 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    boxShadow: shadows.bar,
  },
});

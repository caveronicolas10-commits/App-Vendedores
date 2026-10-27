import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  TICKET_FRAME,
  TICKET_WIDTH,
  TicketView,
  type TicketViewRef,
} from '@/components/ticket-view';
import { Button } from '@/components/ui';
import { getTicket, restoreTicket, voidTicket } from '@/db/tickets';
import type { Ticket } from '@/db/types';
import { formatDate, formatTicketNumber, toIsoDate } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { captureTicket, sendToWhatsApp, shareImage } from '@/lib/share';
import { colors, shadows } from '@/lib/theme';
import { TRASH_DAYS, trashDaysLeft } from '@/lib/trash';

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

  const voided = ticket.voided_at !== null;
  const who = `${ticket.last_name.toUpperCase()}, ${ticket.first_name}`;

  const anular = () =>
    Alert.alert(
      'Anular boleto',
      `¿Anular el boleto ${formatTicketNumber(ticket.number)} de ${who}?\n\nVa a la papelera con sus pagos. Podés restaurarlo durante ${TRASH_DAYS} días desde Ajustes → Papelera; después se borra definitivamente.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Anular',
          style: 'destructive',
          onPress: async () => {
            await voidTicket(db, ticket.id);
            router.back();
          },
        },
      ],
    );

  const restaurar = async () => {
    await restoreTicket(db, ticket.id);
    setTicket(await getTicket(db, ticket.id));
  };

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
        {voided ? (
          <View style={styles.voided}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={styles.voidedText}>
              Anulado el {formatDate(toIsoDate(new Date(ticket.voided_at!)))}. Se borra en{' '}
              {trashDaysLeft(ticket.voided_at!)}{' '}
              {trashDaysLeft(ticket.voided_at!) === 1 ? 'día' : 'días'} si no lo restaurás.
            </Text>
          </View>
        ) : null}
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
        {voided ? null : (
          <>
            <Text style={styles.note}>
              Se envía con los datos actuales de tu perfil. Los datos del pasajero y el precio son
              los del boleto.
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
            <Pressable onPress={anular} style={styles.anular} hitSlop={6}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
              <Text style={styles.anularText}>Anular boleto</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        {voided ? (
          <Button
            title="Restaurar boleto"
            icon="arrow-undo"
            onPress={restaurar}
            style={{ flex: 1 }}
          />
        ) : (
          <>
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
          </>
        )}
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
  anular: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingVertical: 10,
  },
  anularText: { color: colors.danger, fontSize: 15, fontWeight: '600' },
  voided: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  voidedText: { flex: 1, color: '#991B1B', fontSize: 14, fontWeight: '500' },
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

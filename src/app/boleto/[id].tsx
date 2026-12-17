import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { FooterBar } from '@/components/form-screen';
import { QueryState, useFocusedQuery } from '@/components/query-state';
import {
  TICKET_FRAME,
  TICKET_WIDTH,
  TicketView,
  type TicketViewRef,
} from '@/components/ticket-view';
import { Button } from '@/components/ui';
import { getTicket, restoreTicket, voidTicket } from '@/db/tickets';
import { formatDateOf, formatTicketNumber } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { captureTicket, sendToWhatsApp, shareImage } from '@/lib/share';
import { colors, fontSizes, radii } from '@/lib/theme';
import { TRASH_DAYS, trashDaysLeft } from '@/lib/trash';

/** Ancho del boleto con su marco (ver TicketView). */
const FRAMED_WIDTH = TICKET_WIDTH + TICKET_FRAME * 2;

export default function BoletoDetalle() {
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: ticket, failed, retry } = useFocusedQuery(
    useCallback(() => getTicket(db, Number(id)), [db, id]),
  );
  const [busy, setBusy] = useState<'whatsapp' | 'share' | 'restore' | 'void' | null>(null);
  const [height, setHeight] = useState(0);
  const ticketRef = useRef<TicketViewRef>(null);
  const { width } = useWindowDimensions();

  if (!ticket || !profile) {
    return (
      <QueryState
        failed={failed}
        retry={retry}
        missing={ticket === null ? 'Este boleto ya no está disponible.' : undefined}
      />
    );
  }

  // En pantallas angostas el boleto se achica solo en la vista previa; la imagen sale completa.
  const scale = Math.min(1, (width - 8) / FRAMED_WIDTH);

  const voided = ticket.voided_at !== null;
  const who = `${ticket.last_name.toUpperCase()}, ${ticket.first_name}`;

  const confirmVoid = () =>
    Alert.alert(
      'Anular boleto',
      `¿Anular el boleto ${formatTicketNumber(ticket.number)} de ${who}?\n\nVa a la papelera con sus pagos. Podés restaurarlo durante ${TRASH_DAYS} días desde Ajustes → Papelera; después se borra definitivamente.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Anular',
          style: 'destructive',
          onPress: async () => {
            setBusy('void');
            try {
              await voidTicket(db, ticket.id);
              router.back();
            } catch {
              Alert.alert('No se pudo anular el boleto', 'Volvé a intentarlo.');
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );

  const restore = async () => {
    setBusy('restore');
    try {
      await restoreTicket(db, ticket.id);
      retry();
    } catch {
      Alert.alert('No se pudo restaurar el boleto', 'Volvé a intentarlo.');
    } finally {
      setBusy(null);
    }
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
              Anulado el {formatDateOf(ticket.voided_at!)}. Se borra en{' '}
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
                disabled={busy !== null}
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
            <Pressable disabled={busy !== null} onPress={confirmVoid} style={styles.voidLink} hitSlop={6}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
              <Text style={styles.voidLinkText}>Anular boleto</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
      <FooterBar>
        {voided ? (
          <Button
            title="Restaurar boleto"
            icon="arrow-undo"
            onPress={restore}
            loading={busy === 'restore'}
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
      </FooterBar>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 12, paddingHorizontal: 4 },
  note: {
    color: colors.muted,
    fontSize: fontSizes.label,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 16,
  },
  links: { flexDirection: 'row', gap: 10, marginTop: 14, paddingHorizontal: 12 },
  voidLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingVertical: 10,
  },
  voidLinkText: { color: colors.danger, fontSize: fontSizes.bodyLarge, fontWeight: '600' },
  voided: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 12,
    borderRadius: radii.field,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  voidedText: { flex: 1, color: colors.dangerText, fontSize: fontSizes.body, fontWeight: '500' },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Ticket } from '@/db/types';
import { formatDateShort, formatDni, formatMoney, padTicketNumber } from '@/lib/format';
import { colors, fontSizes, radii, shadows } from '@/lib/theme';
import { payStatus } from '@/lib/trips';
import { Button } from './ui';

type Props = {
  ticket: Ticket;
  onOpen: () => void;
  onWhatsApp: () => void;
  sending?: boolean;
  /** En listas de varios días (búsqueda, ficha del cliente) se muestra la fecha de salida. */
  showDate?: boolean;
};

/** Tarjeta de pasajero: datos del viaje, estado de pago y acciones. */
export function PassengerCard({ ticket: t, onOpen, onWhatsApp, sending, showDate }: Props) {
  const status = payStatus(t);
  const balance = t.price - t.paid;

  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.head}>
        <Text style={styles.name} numberOfLines={1}>
          {t.first_name} {t.last_name}
        </Text>
        <Text style={styles.number}>#{padTicketNumber(t.number)}</Text>
      </View>
      <Text style={styles.dni}>DNI {formatDni(t.dni)}</Text>

      <View style={styles.box}>
        <Row label="Trayecto" value={`${t.origin} → ${t.destination}`} strong />
        <Row
          label="Salida"
          value={
            showDate
              ? `${formatDateShort(t.departure_date)} · ${t.departure_time} h`
              : `${t.departure_time} h`
          }
        />
        {t.seat ? <Row label="Asiento" value={t.seat} /> : null}
        <View style={styles.statusRow}>
          {status === 'paid' ? (
            <>
              <View style={styles.statusLabel}>
                <Text style={[styles.statusText, { color: colors.success }]}>Cobrado</Text>
                <Ionicons name="checkmark" size={15} color={colors.success} />
              </View>
              <Text style={[styles.amount, { color: colors.success }]}>{formatMoney(t.price)}</Text>
            </>
          ) : (
            // Saldo pendiente siempre en rojo (con seña o sin pago): el naranja se confundía
            // con el color de la app (pedido del usuario).
            <>
              <Text style={[styles.statusText, { color: colors.danger }]}>Saldo pendiente:</Text>
              <Text style={[styles.amount, { color: colors.danger }]}>
                {formatMoney(balance)}
                <Text style={styles.amountNote}>
                  {status === 'partial' ? `  (Seña: ${formatMoney(t.paid)})` : '  (sin pago)'}
                </Text>
              </Text>
            </>
          )}
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          title="WhatsApp"
          icon="logo-whatsapp"
          variant="soft"
          size="small"
          color={colors.success}
          onPress={onWhatsApp}
          loading={sending}
          style={{ flex: 1 }}
        />
        <Button
          title="Ver boleto"
          variant="soft"
          size="small"
          onPress={onOpen}
          style={{ flex: 1 }}
        />
      </View>
    </Pressable>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}:</Text>
      <Text style={[styles.rowValue, strong && styles.rowStrong]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.box,
    padding: 16,
    // Borde y sombra marcados: con el borde casi blanco se confundía con el fondo.
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: shadows.raised,
  },
  pressed: { opacity: 0.85 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: fontSizes.input, fontWeight: '700', color: colors.strong, flexShrink: 1 },
  // Etiquetas y número en gris medio (antes gris claro): se leían mal con sol.
  number: { fontSize: fontSizes.caption, fontWeight: '700', color: colors.muted },
  dni: { fontSize: fontSizes.label, fontWeight: '500', color: colors.muted, marginTop: 2 },
  box: {
    marginTop: 10,
    padding: 10,
    borderRadius: radii.field,
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.hairline,
    gap: 3,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontSize: fontSizes.label, color: colors.muted, fontWeight: '500' },
  rowValue: { fontSize: fontSizes.label, color: colors.strong, fontWeight: '500', flexShrink: 1 },
  rowStrong: { fontWeight: '600' },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statusLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusText: { fontSize: fontSizes.label, fontWeight: '700' },
  amount: { fontSize: fontSizes.input, fontWeight: '800' },
  amountNote: { fontSize: fontSizes.caption, fontWeight: '400', color: colors.muted },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
});

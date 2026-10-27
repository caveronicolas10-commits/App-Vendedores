import { useRef, type ComponentRef, type Ref } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import type { Profile, Ticket } from '@/db/types';
import { formatDate, formatDni, formatMoney, formatTicketNumber } from '@/lib/format';

/** Ancho fijo en dp (apaisado, como un talonario). La imagen sale igual en cualquier teléfono. */
export const TICKET_WIDTH = 560;
/** Margen gris alrededor del boleto (ver `frame`). */
export const TICKET_FRAME = 12;

export type TicketViewRef = ComponentRef<typeof View>;

type Props = {
  ticket: Ticket;
  profile: Profile;
  ref?: Ref<TicketViewRef>;
  /** Se llama cuando el boleto ya está dibujado (y el logo cargado): se puede capturar. */
  onReady?: () => void;
};

/** "Camila Viajes" -> "CV" */
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

/**
 * Boleto estilo talonario, en blanco y negro. Se dibuja siempre con el perfil actual; los
 * datos del pasajero y los montos salen del boleto guardado.
 */
export function TicketView({ ticket, profile, ref, onReady }: Props) {
  const balance = Math.max(ticket.price - ticket.paid, 0);
  const isPaid = balance === 0;
  // Pendientes antes de poder capturar: el dibujado y, si hay, el logo.
  const pending = useRef(profile.logo ? 2 : 1);
  const done = () => {
    pending.current -= 1;
    if (pending.current === 0) onReady?.();
  };

  return (
    <View ref={ref} collapsable={false} style={styles.frame} onLayout={done}>
      <View style={styles.ticket}>
        {/* Encabezado */}
        <View style={styles.header}>
          <View style={styles.badge}>
            {profile.logo ? (
              <Image source={{ uri: profile.logo }} style={styles.logo} onLoadEnd={done} />
            ) : (
              <Text style={styles.initials}>{initials(profile.business_name)}</Text>
            )}
          </View>
          <View style={styles.brand}>
            <Text style={styles.business} numberOfLines={2}>
              {profile.business_name.toUpperCase()}
            </Text>
            {profile.tagline ? (
              <Text style={styles.tagline}>{profile.tagline.toUpperCase()}</Text>
            ) : null}
          </View>
          <View style={styles.contact}>
            <Text style={styles.tel}>TEL: {profile.phone}</Text>
            <Text style={styles.number}>
              {profile.document_title.toUpperCase()} {formatTicketNumber(ticket.number)}
            </Text>
          </View>
        </View>

        <View style={styles.rule} />

        {profile.routes ? <Text style={styles.routes}>{profile.routes.toUpperCase()}</Text> : null}

        {/* Datos */}
        <View style={styles.fields}>
          <Line
            label="Apellido y nombre"
            value={`${ticket.last_name}, ${ticket.first_name}`.toUpperCase()}
          />
          <Line label="DNI" value={formatDni(ticket.dni)} />
          <View style={styles.row}>
            <Line label="Fecha de viaje" value={formatDate(ticket.departure_date)} flex={3} />
            <Line label="Hora" value={`${ticket.departure_time} H`} flex={2} />
          </View>
          <View style={styles.row}>
            <Line label="Origen" value={ticket.origin.toUpperCase()} flex={1} />
            <Line label="Destino" value={ticket.destination.toUpperCase()} flex={1} />
          </View>
          <View style={styles.row}>
            <Line label="Empresa" value={ticket.company.toUpperCase()} flex={3} />
            {ticket.seat ? (
              <Line label="Asiento" value={ticket.seat.toUpperCase()} flex={2} />
            ) : null}
          </View>
          <View style={styles.row}>
            <Line label="Seña" value={formatMoney(ticket.paid)} flex={1} />
            <Line label="Saldo" value={formatMoney(balance)} flex={1} />
            <Line label="Precio unitario" value={formatMoney(ticket.price)} flex={1.5} />
          </View>
          <View style={styles.row}>
            <Line label="Total" value={formatMoney(ticket.price)} flex={1} />
            {isPaid ? (
              <View style={styles.stampSlot}>
                <View style={styles.stamp}>
                  <Text style={styles.stampText}>PAGADO</Text>
                </View>
              </View>
            ) : (
              <View style={{ flex: 1 }} />
            )}
          </View>
          {ticket.notes ? <Line label="Observaciones" value={ticket.notes} wrap /> : null}
        </View>

        {/* Firmas */}
        <View style={styles.signatures}>
          <Signature label="Firma pasajero" />
          <Signature label={`Firma ${profile.business_name}`} />
        </View>

        {profile.footer_text ? (
          <>
            <View style={styles.thinRule} />
            <Text style={styles.footer}>“{profile.footer_text.toUpperCase()}”</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Etiqueta en negrita y valor sobre una línea punteada, como un formulario impreso. */
function Line({
  label,
  value,
  flex,
  wrap,
}: {
  label: string;
  value: string;
  flex?: number;
  wrap?: boolean;
}) {
  return (
    <View style={[styles.line, flex !== undefined && { flex }]}>
      <Text style={styles.label}>{label.toUpperCase()}:</Text>
      <View style={styles.blank}>
        <Text style={styles.value} numberOfLines={wrap ? 3 : 1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function Signature({ label }: { label: string }) {
  return (
    <View style={styles.signature}>
      <View style={styles.signLine} />
      <Text style={styles.signLabel} numberOfLines={1}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

const INK = '#111111';
const FRAME_COLOR = '#E5E7EB';

const styles = StyleSheet.create({
  // Marco opaco: WhatsApp convierte las transparencias del PNG en negro.
  frame: { backgroundColor: FRAME_COLOR, padding: TICKET_FRAME, alignSelf: 'center' },
  ticket: {
    width: TICKET_WIDTH,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: INK,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 3,
    borderColor: INK,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: { width: 66, height: 66, resizeMode: 'contain' },
  initials: { fontSize: 30, fontWeight: '900', color: INK },
  brand: { flex: 1, alignItems: 'center' },
  business: {
    fontSize: 28,
    fontWeight: '900',
    color: INK,
    letterSpacing: 2,
    textAlign: 'center',
  },
  tagline: { fontSize: 11, color: INK, letterSpacing: 3, marginTop: 2, textAlign: 'center' },
  contact: { alignItems: 'flex-end', gap: 6 },
  tel: { fontSize: 14, fontWeight: '800', color: INK },
  number: { fontSize: 12, fontWeight: '800', color: INK, letterSpacing: 0.5 },
  rule: { height: 2, backgroundColor: INK, marginTop: 14 },
  thinRule: { height: 1, backgroundColor: INK, marginTop: 12 },
  routes: {
    fontSize: 10.5,
    fontWeight: '700',
    color: INK,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 10,
    paddingHorizontal: 30,
  },
  fields: { marginTop: 14, gap: 10 },
  row: { flexDirection: 'row', gap: 16 },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  label: { fontSize: 12, fontWeight: '800', color: INK },
  blank: {
    flex: 1,
    borderBottomWidth: 1.5,
    borderStyle: 'dotted',
    borderColor: INK,
    paddingHorizontal: 4,
    paddingBottom: 1,
    minHeight: 18,
  },
  value: { fontSize: 13, fontFamily: 'monospace', color: '#333333' },
  stampSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stamp: {
    borderWidth: 3,
    borderColor: '#1B7A3D',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 2,
    transform: [{ rotate: '-8deg' }],
  },
  stampText: { color: '#1B7A3D', fontSize: 18, fontWeight: '900', letterSpacing: 3 },
  signatures: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 34 },
  signature: { width: '40%', alignItems: 'center' },
  signLine: { alignSelf: 'stretch', height: 1, backgroundColor: INK },
  signLabel: { fontSize: 10, fontWeight: '700', color: INK, marginTop: 4 },
  footer: {
    fontSize: 11,
    fontWeight: '800',
    color: INK,
    textAlign: 'center',
    marginTop: 8,
  },
});

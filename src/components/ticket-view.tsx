import { useRef, type ComponentRef, type Ref } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { SEX_LABELS, type Profile, type Ticket } from '@/db/types';
import {
  formatDate,
  formatDateLong,
  formatMoney,
  formatTicketNumber,
  toIsoDate,
} from '@/lib/format';
import { tint } from '@/lib/theme';

/** Ancho fijo en dp: la imagen sale igual en cualquier teléfono. */
export const TICKET_WIDTH = 360;

export type TicketViewRef = ComponentRef<typeof View>;

type Props = {
  ticket: Ticket;
  profile: Profile;
  ref?: Ref<TicketViewRef>;
  /** Se llama cuando el boleto ya está dibujado (y el logo cargado): se puede capturar. */
  onReady?: () => void;
};

/**
 * Diseño único del boleto. Se dibuja siempre con el perfil actual; los datos del
 * pasajero y el precio salen del boleto guardado.
 */
export function TicketView({ ticket, profile, ref, onReady }: Props) {
  const color = profile.primary_color;
  const balance = Math.max(ticket.price - ticket.paid, 0);
  const isPaid = balance === 0;
  const sex = ticket.sex ? SEX_LABELS[ticket.sex] : '';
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
        <View style={[styles.header, { backgroundColor: color }]}>
          {profile.logo ? (
            <View style={styles.logoBox}>
              <Image source={{ uri: profile.logo }} style={styles.logo} onLoadEnd={done} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.business} numberOfLines={2}>
              {profile.business_name}
            </Text>
            <Text style={styles.docTitle}>{profile.document_title.toUpperCase()}</Text>
          </View>
          <View style={styles.numberBox}>
            <Text style={styles.number}>{formatTicketNumber(ticket.number)}</Text>
          </View>
        </View>

        {/* Viaje */}
        <View style={[styles.route, { backgroundColor: tint(color, 0.9) }]}>
          <View style={styles.routeRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.small}>ORIGEN</Text>
              <Text style={styles.city}>{ticket.origin}</Text>
            </View>
            <Text style={[styles.arrow, { color }]}>→</Text>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={styles.small}>DESTINO</Text>
              <Text style={[styles.city, { textAlign: 'right' }]}>{ticket.destination}</Text>
            </View>
          </View>
          <View style={styles.tripGrid}>
            <Cell label="Fecha" value={formatDateLong(ticket.departure_date)} wide />
            <Cell label="Hora" value={`${ticket.departure_time} h`} />
            <Cell label="Empresa" value={ticket.company} wide />
            {ticket.seat ? <Cell label="Asiento" value={ticket.seat} /> : null}
          </View>
        </View>

        {/* Pasajero */}
        <View style={styles.block}>
          <Text style={[styles.blockTitle, { color }]}>PASAJERO</Text>
          <Text style={styles.passenger}>
            {ticket.last_name.toUpperCase()}, {ticket.first_name}
          </Text>
          <View style={styles.grid}>
            <Cell label="DNI" value={ticket.dni} />
            <Cell label="Nacionalidad" value={ticket.nationality || '—'} />
            {sex ? <Cell label="Sexo" value={sex} /> : null}
            {ticket.phone ? <Cell label="Contacto" value={ticket.phone} /> : null}
          </View>
          {ticket.notes ? (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.small}>OBSERVACIONES</Text>
              <Text style={styles.value}>{ticket.notes}</Text>
            </View>
          ) : null}
        </View>

        <Dashed />

        {/* Pago */}
        <View style={[styles.block, styles.payBlock]}>
          <View style={{ flex: 1, gap: 4 }}>
            <MoneyRow label="Total" value={formatMoney(ticket.price)} strong />
            <MoneyRow label="Pagado" value={formatMoney(ticket.paid)} />
            <MoneyRow label="Saldo" value={formatMoney(balance)} strong={!isPaid} />
          </View>
          {isPaid ? (
            <View style={styles.stamp}>
              <Text style={styles.stampText}>PAGADO</Text>
            </View>
          ) : null}
        </View>

        {/* Pie */}
        <View style={[styles.footer, { borderTopColor: tint(color, 0.7) }]}>
          <Text style={styles.footerSeller}>
            {profile.seller_name} · {profile.phone}
          </Text>
          {profile.payment_alias ? (
            <Text style={styles.footerLine}>Alias: {profile.payment_alias}</Text>
          ) : null}
          {profile.footer_text ? (
            <Text style={styles.footerText}>{profile.footer_text}</Text>
          ) : null}
          <Text style={styles.issued}>
            Emitido el {formatDate(toIsoDate(new Date(ticket.created_at)))}
          </Text>
        </View>
      </View>
    </View>
  );
}

function Cell({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <View style={[styles.cell, wide && styles.cellWide]}>
      <Text style={styles.small}>{label.toUpperCase()}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

function MoneyRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.moneyRow}>
      <Text style={[styles.moneyLabel, strong && { fontWeight: '700', color: '#16181D' }]}>
        {label}
      </Text>
      <Text style={[styles.moneyValue, strong && { fontWeight: '800' }]}>{value}</Text>
    </View>
  );
}

function Dashed() {
  return (
    <View style={styles.dashedWrap}>
      <View style={[styles.notch, { left: -10 }]} />
      <View style={styles.dashed} />
      <View style={[styles.notch, { right: -10 }]} />
    </View>
  );
}

const FRAME_COLOR = '#E5E7EB';

const styles = StyleSheet.create({
  // Marco opaco: WhatsApp convierte las transparencias del PNG en negro.
  frame: { backgroundColor: FRAME_COLOR, padding: 12, alignSelf: 'center' },
  ticket: {
    width: TICKET_WIDTH,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  logoBox: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: { width: 46, height: 46, resizeMode: 'contain' },
  business: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  docTitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: 2,
  },
  numberBox: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  number: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  route: { paddingHorizontal: 16, paddingVertical: 14 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: { fontSize: 26, fontWeight: '800' },
  city: { fontSize: 20, fontWeight: '800', color: '#16181D' },
  tripGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  cell: { width: '50%', paddingVertical: 4, paddingRight: 8 },
  cellWide: { width: '70%' },
  small: { fontSize: 10, fontWeight: '700', color: '#6B7280', letterSpacing: 0.8 },
  value: { fontSize: 14, color: '#16181D', fontWeight: '600', marginTop: 1 },
  block: { paddingHorizontal: 16, paddingVertical: 12 },
  blockTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  passenger: { fontSize: 18, fontWeight: '800', color: '#16181D', marginTop: 2 },
  dashedWrap: { height: 20, justifyContent: 'center' },
  dashed: {
    marginHorizontal: 16,
    borderTopWidth: 1.5,
    borderColor: '#C9CED6',
    borderStyle: 'dashed',
  },
  notch: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: FRAME_COLOR,
  },
  payBlock: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  moneyRow: { flexDirection: 'row', justifyContent: 'space-between' },
  moneyLabel: { fontSize: 15, color: '#6B7280' },
  moneyValue: { fontSize: 15, color: '#16181D', fontWeight: '600' },
  stamp: {
    borderWidth: 3,
    borderColor: '#2E7D32',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    transform: [{ rotate: '-12deg' }],
  },
  stampText: { color: '#2E7D32', fontSize: 20, fontWeight: '900', letterSpacing: 2 },
  footer: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  footerSeller: { fontSize: 14, fontWeight: '700', color: '#16181D' },
  footerLine: { fontSize: 13, color: '#16181D' },
  footerText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
    fontStyle: 'italic',
  },
  issued: { fontSize: 11, color: '#9AA0A8', marginTop: 6 },
});

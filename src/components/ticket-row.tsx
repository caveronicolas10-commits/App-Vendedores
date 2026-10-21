import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Ticket } from '@/db/types';
import { formatDateShort, formatMoney, formatTicketNumber } from '@/lib/format';
import { colors } from '@/lib/theme';
import { PayBadge } from './ui';

export function TicketRow({ ticket, onPress }: { ticket: Ticket; onPress: () => void }) {
  const balance = ticket.price - ticket.paid;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.top}>
          <Text style={styles.number}>{formatTicketNumber(ticket.number)}</Text>
          <PayBadge price={ticket.price} paid={ticket.paid} />
        </View>
        <Text style={styles.name} numberOfLines={1}>
          {ticket.last_name.toUpperCase()}, {ticket.first_name}
        </Text>
        <Text style={styles.route} numberOfLines={1}>
          {ticket.origin} → {ticket.destination}
        </Text>
        <View style={styles.bottom}>
          <Text style={styles.meta}>
            <Ionicons name="calendar-outline" size={13} /> {formatDateShort(ticket.departure_date)}{' '}
            {ticket.departure_time} h{ticket.seat ? `  ·  Asiento ${ticket.seat}` : ''}
          </Text>
          {balance > 0 ? <Text style={styles.balance}>Debe {formatMoney(balance)}</Text> : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#B8BEC6" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  number: { fontSize: 13, fontWeight: '700', color: colors.muted },
  name: { fontSize: 17, fontWeight: '700', color: colors.text },
  route: { fontSize: 15, color: colors.text },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  meta: { fontSize: 14, color: colors.muted, flexShrink: 1 },
  balance: { fontSize: 14, fontWeight: '700', color: colors.danger },
});

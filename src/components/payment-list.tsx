import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PaymentDraft } from '@/db/tickets';
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/db/types';
import { formatDate, formatMoney, moneyInput, parseMoney, toIsoDate } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes, radii } from '@/lib/theme';
import { Button, Chips, DateField, Field } from './ui';

export const METHOD_OPTIONS = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => ({
  value: m,
  label: PAYMENT_METHOD_LABELS[m],
}));

type Props = {
  price: number;
  payments: PaymentDraft[];
  onChange: (payments: PaymentDraft[]) => void;
};

/** Lista de pagos del boleto con agregar, corregir y borrar. Se guarda junto con el boleto. */
export function PaymentList({ price, payments, onChange }: Props) {
  const { accent } = useProfile();
  // null = cerrado; -1 = pago nuevo; n = índice del pago que se corrige.
  const [editing, setEditing] = useState<number | null>(null);

  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const balance = price - paid;

  const remove = (index: number) =>
    Alert.alert(
      'Borrar pago',
      `¿Borrar el pago de ${formatMoney(payments[index].amount)}? Se aplica al guardar los cambios.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: () => onChange(payments.filter((_, i) => i !== index)),
        },
      ],
    );

  return (
    <View>
      <View style={styles.summary}>
        <Line label="Total" value={formatMoney(price)} />
        <Line label="Pagado" value={formatMoney(paid)} />
        <Line
          label="Saldo"
          value={formatMoney(balance)}
          color={balance !== 0 ? colors.danger : colors.success}
          strong
        />
        {balance < 0 ? (
          <Text style={styles.warn}>Los pagos superan el precio. Corregí algún pago.</Text>
        ) : null}
      </View>

      {payments.map((p, i) => (
        <View key={p.id ?? `new-${i}`} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.amount}>{formatMoney(p.amount)}</Text>
            <Text style={styles.meta}>
              {PAYMENT_METHOD_LABELS[p.method]} · {formatDate(p.paid_on)}
            </Text>
          </View>
          <Pressable onPress={() => setEditing(i)} hitSlop={8} style={styles.icon}>
            <Ionicons name="create-outline" size={22} color={accent} />
          </Pressable>
          <Pressable onPress={() => remove(i)} hitSlop={8} style={styles.icon}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        </View>
      ))}
      {payments.length === 0 ? <Text style={styles.meta}>Sin pagos registrados.</Text> : null}

      <Button
        title="Agregar pago"
        icon="add"
        variant="secondary"
        onPress={() => setEditing(-1)}
        disabled={balance <= 0}
        style={{ marginTop: 12 }}
      />

      {editing !== null ? (
        <PaymentModal
          initial={editing >= 0 ? payments[editing] : null}
          // Lo máximo que puede valer este pago: el saldo sin contarlo a él.
          max={balance + (editing >= 0 ? payments[editing].amount : 0)}
          onCancel={() => setEditing(null)}
          onSave={(p) => {
            onChange(
              editing >= 0 ? payments.map((x, i) => (i === editing ? p : x)) : [...payments, p],
            );
            setEditing(null);
          }}
        />
      ) : null}
    </View>
  );
}

function Line(props: { label: string; value: string; color?: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, props.strong && { fontWeight: '700', color: colors.text }]}>
        {props.label}
      </Text>
      <Text style={[styles.lineValue, { color: props.color ?? colors.text }]}>{props.value}</Text>
    </View>
  );
}

function PaymentModal(props: {
  initial: PaymentDraft | null;
  max: number;
  onCancel: () => void;
  onSave: (p: PaymentDraft) => void;
}) {
  const [amount, setAmount] = useState(
    props.initial ? moneyInput(String(props.initial.amount)) : '',
  );
  const [method, setMethod] = useState<PaymentMethod>(props.initial?.method ?? 'efectivo');
  const [date, setDate] = useState(props.initial?.paid_on ?? toIsoDate(new Date()));
  const [error, setError] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  const save = () => {
    const n = parseMoney(amount);
    if (!n) return setError('Ingresá el monto');
    if (n > props.max)
      return setError(`No puede superar el saldo pendiente (${formatMoney(props.max)})`);
    props.onSave({ id: props.initial?.id, amount: n, method, paid_on: date });
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={props.onCancel}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: 18 + insets.bottom }]}>
          <Text style={styles.title}>{props.initial ? 'Corregir pago' : 'Agregar pago'}</Text>
          <Field
            label="Monto ($)"
            required
            value={amount}
            onChangeText={(t) => {
              setAmount(moneyInput(t));
              setError(null);
            }}
            error={error}
            keyboardType="number-pad"
            autoFocus
            hint={`Saldo pendiente: ${formatMoney(props.max)}`}
          />
          {props.max > 0 && !props.initial ? (
            <Pressable
              onPress={() => setAmount(moneyInput(String(props.max)))}
              hitSlop={8}
              style={{ marginTop: -6, marginBottom: 12 }}>
              <Text style={styles.link}>Paga todo el saldo</Text>
            </Pressable>
          ) : null}
          <Chips
            label="Medio de pago"
            options={METHOD_OPTIONS}
            value={method}
            onChange={setMethod}
          />
          <DateField label="Fecha del pago" value={date} onChange={setDate} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title="Cancelar"
              variant="secondary"
              onPress={props.onCancel}
              style={{ flex: 1 }}
            />
            <Button title="Listo" icon="checkmark" onPress={save} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  summary: {
    backgroundColor: colors.soft,
    borderRadius: radii.tile,
    padding: 12,
    marginBottom: 10,
    gap: 2,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineLabel: { fontSize: fontSizes.bodyLarge, color: colors.muted },
  lineValue: { fontSize: fontSizes.bodyLarge, fontWeight: '700' },
  warn: { color: colors.danger, fontSize: fontSizes.label, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  amount: { fontSize: fontSizes.input, fontWeight: '700', color: colors.text },
  meta: { fontSize: fontSizes.body, color: colors.muted, marginTop: 2 },
  icon: { padding: 8 },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    padding: 18,
  },
  title: { fontSize: fontSizes.title, fontWeight: '800', color: colors.text, marginBottom: 14 },
  link: { color: colors.text, fontWeight: '700', fontSize: fontSizes.bodyLarge, textDecorationLine: 'underline' },
});

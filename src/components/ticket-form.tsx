import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { findDniMatch, type PaymentDraft } from '@/db/tickets';
import { SEX_OPTIONS, type PaymentMethod, type TicketInput } from '@/db/types';
import { classifyDni, type DniNotice } from '@/lib/dni-check';
import { formatMoney, MONEY_ERROR, moneyInput, parseMoney, toIsoDate } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes } from '@/lib/theme';
import { cleanDni, dniError, lettersError, phoneError, seatError } from '@/lib/validate';
import { FormScreen } from './form-screen';
import { METHOD_OPTIONS, PaymentList } from './payment-list';
import { Button, Chips, DateField, Field, FieldCell, FieldRow, Section, TimeField } from './ui';

type FormState = Omit<TicketInput, 'price' | 'seat' | 'departure_date' | 'departure_time'> & {
  departure_date: string | null;
  departure_time: string | null;
  seat: string;
  price: string;
};

type Errors = Partial<Record<keyof FormState | 'payment', string | null>>;

/** Validación de formato que se revisa mientras se escribe. */
const LIVE_CHECKS: Partial<Record<keyof FormState, (text: string) => string | null>> = {
  last_name: lettersError,
  first_name: lettersError,
  origin: lettersError,
  destination: lettersError,
  seat: seatError,
  price: (v) => (v && parseMoney(v) === null ? MONEY_ERROR : null),
};

const EMPTY: FormState = {
  last_name: '',
  first_name: '',
  dni: '',
  phone: '',
  sex: '',
  departure_date: null,
  departure_time: null,
  company: '',
  origin: '',
  destination: '',
  seat: '',
  price: '',
  notes: '',
};

type Props = {
  /** Al editar: el boleto y sus pagos. */
  initial?: TicketInput & { id: number };
  initialPayments?: PaymentDraft[];
  /** Al emitir: fecha de salida ya elegida (desde el calendario). */
  initialDate?: string;
  submitLabel: string;
  onSubmit: (input: TicketInput, payments: PaymentDraft[]) => Promise<void>;
};

function confirm(title: string, message: string, okText: string) {
  return new Promise<boolean>((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: 'Revisar', style: 'cancel', onPress: () => resolve(false) },
        { text: okText, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

export function TicketForm({
  initial,
  initialPayments = [],
  initialDate,
  submitLabel,
  onSubmit,
}: Props) {
  const db = useSQLiteContext();
  const { accent } = useProfile();
  const isNew = !initial;
  const [form, setForm] = useState<FormState>(() =>
    initial
      ? { ...initial, seat: initial.seat ?? '', price: moneyInput(String(initial.price)) }
      : { ...EMPTY, departure_date: initialDate ?? null },
  );
  // Alta: un solo pago opcional. Edición: lista completa de pagos.
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('efectivo');
  const [payments, setPayments] = useState<PaymentDraft[]>(initialPayments);
  const [errors, setErrors] = useState<Errors>({});
  const [dniNotice, setDniNotice] = useState<DniNotice | null>(null);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const dniRequest = useRef(0);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    if (['dni', 'last_name', 'first_name', 'departure_date'].includes(key)) {
      dniRequest.current++;
      setDniNotice(null);
    }
    setForm((f) => ({ ...f, [key]: value }));
    const live = LIVE_CHECKS[key]?.(value as string) ?? null;
    setErrors((e) => ({ ...e, [key]: live }));
  };

  /**
   * Revisa si el DNI ya existe y decide el aviso (ver classifyDni). Al editar, solo se
   * revisa lo que cambió: el cliente si cambió el DNI, el mismo día si cambió DNI o fecha.
   */
  const checkDni = async (date: string | null = form.departure_date) => {
    const request = ++dniRequest.current;
    const dniChanged = isNew || cleanDni(form.dni) !== cleanDni(initial.dni);
    const dateChanged = isNew || date !== initial.departure_date;
    if (dniError(form.dni) || (!dniChanged && !dateChanged)) {
      setDniNotice(null);
      return null;
    }
    const notice = classifyDni(await findDniMatch(db, form.dni, date, initial?.id), form, {
      checkClient: dniChanged,
      checkSameDay: dniChanged || dateChanged,
    });
    if (request === dniRequest.current) setDniNotice(notice);
    return notice;
  };

  // La verificación al guardar es obligatoria y maneja sus errores en submit.
  const previewDni = (date = form.departure_date) => {
    if (submitting.current) return;
    void checkDni(date).catch(() => {
      // La consulta se vuelve a ejecutar antes de guardar.
    });
  };

  const required = (v: string | null, msg: string) => (v && v.trim() ? null : msg);
  const text = (v: string, msg: string) => required(v, msg) ?? lettersError(v);

  const submit = async () => {
    if (submitting.current) return;
    const price = parseMoney(form.price);
    const paying = parseMoney(payAmount) ?? 0;
    const paidTotal = isNew ? paying : payments.reduce((s, p) => s + p.amount, 0);
    const next: Errors = {
      last_name: text(form.last_name, 'Ingresá el apellido'),
      first_name: text(form.first_name, 'Ingresá el nombre'),
      dni: dniError(form.dni),
      phone: phoneError(form.phone, false),
      sex: form.sex ? null : 'Elegí una opción',
      departure_date: required(form.departure_date, 'Elegí la fecha de salida'),
      departure_time: required(form.departure_time, 'Elegí la hora de salida'),
      company: required(form.company, 'Ingresá la empresa'),
      origin: text(form.origin, 'Ingresá el origen'),
      destination: text(form.destination, 'Ingresá el destino'),
      seat: seatError(form.seat),
      price: !price
        ? form.price && price === null ? MONEY_ERROR : 'Ingresá el precio'
        : !isNew && price < paidTotal
          ? `No puede ser menor a lo pagado (${formatMoney(paidTotal)}). Corregí los pagos.`
          : null,
      payment: payAmount && parseMoney(payAmount) === null
        ? MONEY_ERROR
        : price && isNew && paying > price ? 'El pago no puede superar el precio' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      Alert.alert('Faltan datos', 'Revisá los campos marcados en rojo.');
      return;
    }

    // Bloquear antes de la primera consulta, incluso si todavía no se dibujó el botón deshabilitado.
    submitting.current = true;
    setSaving(true);
    try {
      const notice = await checkDni();
      if (notice?.tone === 'warn') {
        const go = await confirm(
          'Revisá el DNI',
          `${notice.message}\n\nSi seguís, la ficha del cliente se actualiza con los datos de este boleto.`,
          isNew ? 'Emitir igual' : 'Guardar igual',
        );
        if (!go) {
          submitting.current = false;
          setSaving(false);
          return;
        }
      }
      await onSubmit(
        {
          ...form,
          departure_date: form.departure_date!,
          departure_time: form.departure_time!,
          seat: form.seat,
          price: price!,
        },
        isNew
          ? paying > 0
            ? [{ amount: paying, method: payMethod, paid_on: toIsoDate(new Date()) }]
            : []
          : payments,
      );
    } catch (e) {
      submitting.current = false;
      Alert.alert('No se pudo guardar', String(e));
      setSaving(false);
    }
  };

  // Lo que queda debiendo según lo cargado, para el pie (se actualiza mientras se escribe).
  const priceNow = parseMoney(form.price) ?? 0;
  const paidNow = isNew ? (parseMoney(payAmount) ?? 0) : payments.reduce((s, p) => s + p.amount, 0);
  const owing = Math.max(priceNow - paidNow, 0);

  return (
    <FormScreen
      footer={
        <>
          {priceNow > 0 ? (
            <View style={styles.owing}>
              <Text style={styles.owingLabel}>
                {owing > 0 ? 'Queda debiendo' : 'Pago completo'}
              </Text>
              <Text
                style={[styles.owingAmount, { color: owing > 0 ? colors.danger : colors.success }]}>
                {formatMoney(owing)}
              </Text>
            </View>
          ) : null}
          <Button
            title={submitLabel}
            icon="checkmark"
            onPress={submit}
            loading={saving}
            style={{ flex: 1 }}
          />
        </>
      }>
      {/* Orden del rediseño 2026-11: Viaje, Pasajero, Pago. Los campos y reglas no cambian. */}
      <Section title="Viaje">
        <FieldRow>
          <FieldCell>
            <DateField
              label="Fecha de salida"
              required
              compact
              value={form.departure_date}
              onChange={(v) => {
                set('departure_date', v);
                previewDni(v);
              }}
              error={errors.departure_date}
            />
          </FieldCell>
          <FieldCell>
            <TimeField
              label="Hora de salida"
              required
              value={form.departure_time}
              onChange={(v) => set('departure_time', v)}
              error={errors.departure_time}
            />
          </FieldCell>
        </FieldRow>
        <FieldRow>
          <FieldCell>
            <Field
              label="Origen"
              required
              value={form.origin}
              onChangeText={(t) => set('origin', t)}
              error={errors.origin}
              autoCapitalize="words"
            />
          </FieldCell>
          <FieldCell>
            <Field
              label="Destino"
              required
              value={form.destination}
              onChangeText={(t) => set('destination', t)}
              error={errors.destination}
              autoCapitalize="words"
            />
          </FieldCell>
        </FieldRow>
        <FieldRow>
          <FieldCell>
            <Field
              label="Empresa"
              required
              value={form.company}
              onChangeText={(t) => set('company', t)}
              error={errors.company}
              autoCapitalize="words"
            />
          </FieldCell>
          <FieldCell>
            <Field
              label="Asiento"
              value={form.seat}
              onChangeText={(t) => set('seat', t)}
              error={errors.seat}
              placeholder="Opcional"
            />
          </FieldCell>
        </FieldRow>
      </Section>

      <Section title="Pasajero">
        <FieldRow>
          <FieldCell>
            <Field
              label="Apellido"
              required
              value={form.last_name}
              onChangeText={(t) => set('last_name', t)}
              onBlur={() => previewDni()}
              error={errors.last_name}
              autoCapitalize="words"
            />
          </FieldCell>
          <FieldCell>
            <Field
              label="Nombre"
              required
              value={form.first_name}
              onChangeText={(t) => set('first_name', t)}
              onBlur={() => previewDni()}
              error={errors.first_name}
              autoCapitalize="words"
            />
          </FieldCell>
        </FieldRow>
        <Field
          label="DNI"
          required
          value={form.dni}
          onChangeText={(t) => set('dni', t)}
          onBlur={() => previewDni()}
          error={errors.dni}
          notice={dniNotice}
          autoCapitalize="characters"
        />
        <Field
          label="Celular"
          value={form.phone}
          onChangeText={(t) => set('phone', t)}
          error={errors.phone}
          keyboardType="phone-pad"
        />
        <Chips
          label="Sexo"
          options={SEX_OPTIONS}
          value={form.sex || null}
          onChange={(v) => set('sex', v)}
          error={errors.sex}
        />
      </Section>

      <Section title={isNew ? 'Pago' : 'Precio y pagos'}>
        {isNew ? (
          <>
            <FieldRow>
              <FieldCell>
                <Field
                  label="Precio ($)"
                  required
                  value={form.price}
                  onChangeText={(t) => set('price', moneyInput(t, form.price))}
                  error={errors.price}
                  keyboardType="number-pad"
                  placeholder="0"
                />
              </FieldCell>
              <FieldCell>
                <Field
                  label="Pagó ahora ($)"
                  value={payAmount}
                  onChangeText={(t) => {
                    const next = moneyInput(t, payAmount);
                    setPayAmount(next);
                    setErrors((e) => ({
                      ...e,
                      payment: next && parseMoney(next) === null ? MONEY_ERROR : null,
                    }));
                  }}
                  error={errors.payment}
                  keyboardType="number-pad"
                  placeholder="0"
                />
              </FieldCell>
            </FieldRow>
            <Text style={styles.hint}>Seña o pago total. Dejalo vacío si todavía no pagó.</Text>
            {priceNow > 0 ? (
              <Pressable
                onPress={() => {
                  setPayAmount(form.price);
                  setErrors((e) => ({ ...e, payment: null }));
                }}
                hitSlop={8}
                accessibilityRole="button"
                style={styles.payAll}>
                <Text style={{ color: accent, fontWeight: '800', fontSize: fontSizes.bodyLarge }}>
                  Pagó el total
                </Text>
              </Pressable>
            ) : null}
            {parseMoney(payAmount) ? (
              <Chips
                label="Medio de pago"
                options={METHOD_OPTIONS}
                value={payMethod}
                onChange={setPayMethod}
              />
            ) : null}
          </>
        ) : (
          <>
            <Field
              label="Precio total ($)"
              required
              value={form.price}
              onChangeText={(t) => set('price', moneyInput(t, form.price))}
              error={errors.price}
              keyboardType="number-pad"
              placeholder="0"
            />
            <PaymentList
              price={parseMoney(form.price) ?? 0}
              payments={payments}
              onChange={(p) => {
                setPayments(p);
                setErrors((e) => ({ ...e, price: null }));
              }}
            />
          </>
        )}
      </Section>

      <Section title="Observaciones">
        <Field
          label="Observaciones"
          value={form.notes}
          onChangeText={(t) => set('notes', t)}
          multiline
          style={{ minHeight: 80, textAlignVertical: 'top' }}
        />
      </Section>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  owing: { justifyContent: 'center', paddingRight: 4 },
  owingLabel: { fontSize: fontSizes.small, fontWeight: '600', color: colors.muted },
  owingAmount: { fontSize: fontSizes.heading, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: fontSizes.label, marginTop: -6, marginBottom: 10 },
  payAll: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', marginBottom: 8 },
});

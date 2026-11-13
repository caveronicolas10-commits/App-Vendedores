import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { formatDateLong, fromIsoDate, fromTime, toIsoDate, toTime } from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { colors, shadows, tint } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? <SectionTitle>{title}</SectionTitle> : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

/** Título chico en mayúsculas que va arriba de una sección. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

type FieldProps = TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string;
  /** Aviso que no impide guardar: naranja (warn) o celeste (info). */
  notice?: { tone: 'info' | 'warn'; message: string } | null;
  required?: boolean;
};

export function Field({
  label,
  error,
  hint,
  notice,
  required,
  style,
  onFocus,
  onBlur,
  ...input
}: FieldProps) {
  const { accent } = useProfile();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Label text={label} required={required} />
      <TextInput
        placeholderTextColor={colors.subtle}
        style={[
          styles.input,
          focused && { borderColor: accent, borderWidth: 2, paddingHorizontal: 13 },
          error ? styles.inputError : null,
          style,
        ]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...input}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : notice ? (
        <View
          style={[styles.notice, notice.tone === 'info' ? styles.noticeInfo : styles.noticeWarn]}>
          <Ionicons
            name={notice.tone === 'info' ? 'information-circle' : 'alert-circle'}
            size={18}
            color={notice.tone === 'info' ? '#1D4ED8' : colors.warning}
          />
          <Text
            style={[styles.noticeText, { color: notice.tone === 'info' ? '#1E3A8A' : '#92400E' }]}>
            {notice.message}
          </Text>
        </View>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

function Label({ text, required }: { text: string; required?: boolean }) {
  return (
    <Text style={styles.label}>
      {text}
      {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
    </Text>
  );
}

type PickerFieldProps = {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  error?: string | null;
  required?: boolean;
};

/** Fecha en formato YYYY-MM-DD, con el selector nativo de Android. */
export function DateField({ label, value, onChange, error, required }: PickerFieldProps) {
  const open = () =>
    DateTimePickerAndroid.open({
      value: value ? fromIsoDate(value) : new Date(),
      mode: 'date',
      onValueChange: (_event, date) => onChange(toIsoDate(date)),
    });
  return (
    <PickerButton
      label={label}
      text={value ? formatDateLong(value) : 'Elegir fecha'}
      icon="calendar-outline"
      empty={!value}
      onPress={open}
      error={error}
      required={required}
    />
  );
}

/** Hora en formato HH:MM, 24 h. */
export function TimeField({ label, value, onChange, error, required }: PickerFieldProps) {
  const open = () =>
    DateTimePickerAndroid.open({
      value: value ? fromTime(value) : fromTime('08:00'),
      mode: 'time',
      is24Hour: true,
      onValueChange: (_event, date) => onChange(toTime(date)),
    });
  return (
    <PickerButton
      label={label}
      text={value ? `${value} h` : 'Elegir hora'}
      icon="time-outline"
      empty={!value}
      onPress={open}
      error={error}
      required={required}
    />
  );
}

function PickerButton(props: {
  label: string;
  text: string;
  icon: IconName;
  empty: boolean;
  onPress: () => void;
  error?: string | null;
  required?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Label text={props.label} required={props.required} />
      <Pressable
        onPress={props.onPress}
        style={[styles.input, styles.pickerButton, props.error ? styles.inputError : null]}>
        <Text style={[styles.pickerText, props.empty && { color: colors.subtle }]}>
          {props.text}
        </Text>
        <Ionicons name={props.icon} size={20} color={colors.muted} />
      </Pressable>
      {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
    </View>
  );
}

/** Opciones de selección única (sexo, medio de pago). */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label?: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  error?: string | null;
}) {
  const { accent } = useProfile();
  return (
    <View style={styles.field}>
      {label ? <Label text={label} /> : null}
      <View style={styles.chips}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={[styles.chip, selected && { backgroundColor: accent, borderColor: accent }]}>
              <Text style={[styles.chipText, selected && { color: '#FFFFFF', fontWeight: '700' }]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** Filtro tipo píldora con contador: "Todos (4)". */
export function FilterChip({
  label,
  count,
  selected,
  onPress,
  tone,
}: {
  label: string;
  count?: number;
  selected: boolean;
  onPress: () => void;
  /** Color propio del filtro (ej. rojo para "Con saldo"); elegido, se llena con `fg`. */
  tone?: { fg: string; border: string };
}) {
  const { accent } = useProfile();
  const fill = tone?.fg ?? accent;
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.filter,
        tone && { borderColor: tone.border },
        selected && { backgroundColor: fill, borderColor: fill },
      ]}>
      <Text
        style={[
          styles.filterText,
          tone && { color: tone.fg },
          selected && { color: '#FFFFFF', fontWeight: '700' },
        ]}>
        {label}
        {count !== undefined ? ` (${count})` : ''}
      </Text>
    </Pressable>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  icon?: IconName;
  /** primary: lleno · secondary: borde · soft: fondo suave del color · danger: rojo. */
  variant?: 'primary' | 'secondary' | 'soft' | 'danger';
  size?: 'normal' | 'small';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  color?: string;
};

export function Button({
  title,
  onPress,
  icon,
  variant = 'primary',
  size = 'normal',
  disabled,
  loading,
  style,
  color,
}: ButtonProps) {
  const { accent } = useProfile();
  const main = color ?? (variant === 'danger' ? colors.danger : accent);
  const look =
    variant === 'secondary'
      ? { bg: colors.card, fg: main, border: main }
      : variant === 'soft'
        ? { bg: tint(main, 0.92), fg: main, border: tint(main, 0.8) }
        : { bg: main, fg: '#FFFFFF', border: main };
  const small = size === 'small';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: look.bg, borderColor: look.border },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.75 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={look.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 18 : 20} color={look.fg} /> : null}
          <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color: look.fg }]}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function SearchBox(props: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color={colors.subtle} />
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={colors.subtle}
        style={styles.searchInput}
        autoCorrect={false}
        autoFocus={props.autoFocus}
        returnKeyType="search"
      />
      {props.value ? (
        <Pressable onPress={() => props.onChangeText('')} hitSlop={10}>
          <Ionicons name="close-circle" size={18} color={colors.subtle} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

/** Texto de ayuda con un ícono a la izquierda. */
export function Info({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={22} color={colors.muted} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={44} color={colors.faint} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
    </View>
  );
}

/** Contador en píldora: "4 Pasajeros". */
export function CountPill({ text }: { text: string }) {
  const { accent } = useProfile();
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: tint(accent, 0.92), borderColor: tint(accent, 0.8) },
      ]}>
      <Text style={[styles.pillText, { color: accent }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 18 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.hairline,
    boxShadow: shadows.card,
  },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.strong,
    backgroundColor: colors.card,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 13, marginTop: 4 },
  hint: { color: colors.muted, fontSize: 13, marginTop: 4 },
  notice: { flexDirection: 'row', gap: 6, marginTop: 6, padding: 10, borderRadius: 10 },
  noticeWarn: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  noticeInfo: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#DBEAFE' },
  noticeText: { fontSize: 13, flex: 1 },
  pickerButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pickerText: { fontSize: 16, color: colors.strong, flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  filter: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.card,
  },
  filterText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 52,
  },
  buttonSmall: { minHeight: 40, paddingHorizontal: 10 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  buttonTextSmall: { fontSize: 14 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.hairline,
    boxShadow: shadows.card,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 11, color: colors.strong },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, gap: 12 },
  infoLabel: { color: colors.subtle, fontSize: 14, fontWeight: '500' },
  infoValue: {
    color: colors.strong,
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  info: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  infoText: { flex: 1, fontSize: 14, color: colors.muted, lineHeight: 20 },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, textAlign: 'center' },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  pillText: { fontSize: 12, fontWeight: '700' },
});

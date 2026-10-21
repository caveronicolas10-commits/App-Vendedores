import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { ComponentProps, ReactNode } from 'react';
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
import { colors, tint } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

type FieldProps = TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string;
  /** Aviso que no impide guardar: naranja (warn) o celeste (info). */
  notice?: { tone: 'info' | 'warn'; message: string } | null;
  required?: boolean;
};

export function Field({ label, error, hint, notice, required, style, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      <TextInput
        placeholderTextColor="#9AA0A8"
        style={[styles.input, error ? styles.inputError : null, style]}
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
            color={notice.tone === 'info' ? '#1565C0' : colors.warning}
          />
          <Text
            style={[styles.noticeText, { color: notice.tone === 'info' ? '#0D3C73' : '#7A4A00' }]}>
            {notice.message}
          </Text>
        </View>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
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
      <Text style={styles.label}>
        {props.label}
        {props.required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      <Pressable
        onPress={props.onPress}
        style={[styles.input, styles.pickerButton, props.error ? styles.inputError : null]}>
        <Text style={[styles.pickerText, props.empty && { color: '#9AA0A8' }]}>{props.text}</Text>
        <Ionicons name={props.icon} size={20} color={colors.muted} />
      </Pressable>
      {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
    </View>
  );
}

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
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.chips}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={[
                styles.chip,
                selected && { backgroundColor: tint(accent, 0.85), borderColor: accent },
              ]}>
              <Text style={[styles.chipText, selected && { color: accent, fontWeight: '700' }]}>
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

type ButtonProps = {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'danger';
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
  disabled,
  loading,
  style,
  color,
}: ButtonProps) {
  const { accent } = useProfile();
  const main = color ?? (variant === 'danger' ? colors.danger : accent);
  const filled = variant !== 'secondary';
  const fg = filled ? '#FFFFFF' : main;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        filled ? { backgroundColor: main } : { borderColor: main, borderWidth: 1.5 },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Botón flotante redondo (abajo a la derecha). */
export function Fab({
  icon,
  onPress,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
}) {
  const { accent } = useProfile();
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: accent },
        pressed && { opacity: 0.85 },
      ]}>
      <Ionicons name={icon} size={24} color="#FFFFFF" />
      <Text style={styles.fabText}>{label}</Text>
    </Pressable>
  );
}

export function SearchBox(props: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={20} color={colors.muted} />
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor="#9AA0A8"
        style={styles.searchInput}
        autoCorrect={false}
        returnKeyType="search"
      />
      {props.value ? (
        <Pressable onPress={() => props.onChangeText('')} hitSlop={10}>
          <Ionicons name="close-circle" size={20} color={colors.muted} />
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

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={48} color="#B8BEC6" />
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
    </View>
  );
}

/** Etiqueta de estado de pago. */
export function PayBadge({ price, paid }: { price: number; paid: number }) {
  const balance = price - paid;
  const [bg, fg, text] =
    balance <= 0
      ? ['#E3F4E6', colors.success, 'Pagado']
      : paid > 0
        ? ['#FFF1DC', colors.warning, 'Seña']
        : ['#FDE7E7', colors.danger, 'Debe'];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  section: { marginBottom: 18 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#FAFBFC',
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 13, marginTop: 4 },
  hint: { color: colors.muted, fontSize: 13, marginTop: 4 },
  notice: { flexDirection: 'row', gap: 6, marginTop: 6, padding: 8, borderRadius: 8 },
  noticeWarn: { backgroundColor: '#FFF4E0' },
  noticeInfo: { backgroundColor: '#E6F0FB' },
  noticeText: { fontSize: 13, flex: 1 },
  pickerButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pickerText: { fontSize: 16, color: colors.text, flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFBFC',
  },
  chipText: { fontSize: 15, color: colors.text },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    minHeight: 50,
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    height: 56,
    borderRadius: 28,
    elevation: 5,
  },
  fabText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 11, color: colors.text },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, gap: 12 },
  infoLabel: { color: colors.muted, fontSize: 15 },
  infoValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, alignSelf: 'flex-start' },
  badgeText: { fontSize: 13, fontWeight: '700' },
});

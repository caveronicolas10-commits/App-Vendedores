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

import {
  formatDateCompact,
  formatDateLong,
  fromIsoDate,
  fromTime,
  toIsoDate,
  toTime,
} from '@/lib/format';
import { useProfile } from '@/lib/profile-context';
import { colors, fontSizes, radii, shadows, tint } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Bloque con título en mayúsculas (con un punto del color del perfil) y tarjeta blanca. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? <SectionTitle>{title}</SectionTitle> : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

/** Título chico en mayúsculas, con un punto del color del perfil, arriba de una sección. */
export function SectionTitle({ children }: { children: ReactNode }) {
  const { accent } = useProfile();
  return (
    <View style={styles.sectionHead}>
      <View style={[styles.sectionDot, { backgroundColor: accent }]} />
      <Text style={styles.sectionTitle}>{children}</Text>
    </View>
  );
}

/** Dos (o más) campos en la misma fila, del mismo ancho. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <View style={styles.fieldRow}>{children}</View>;
}

/** Celda de FieldRow: ocupa su parte del ancho. */
export function FieldCell({ children }: { children: ReactNode }) {
  return <View style={styles.fieldCell}>{children}</View>;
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
          focused && {
            borderColor: accent,
            borderWidth: 2,
            paddingHorizontal: 12,
            backgroundColor: colors.card,
          },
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
            color={notice.tone === 'info' ? colors.info : colors.warning}
          />
          <Text
            style={[styles.noticeText, { color: notice.tone === 'info' ? colors.infoText : colors.warningText }]}>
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

/**
 * Fecha en formato YYYY-MM-DD, con el selector nativo de Android. `compact`: para media fila;
 * muestra "Mié 21/10/2026" en un solo renglón en vez de la fecha con todas las letras.
 */
export function DateField({
  label,
  value,
  onChange,
  error,
  required,
  compact,
}: PickerFieldProps & { compact?: boolean }) {
  const open = () =>
    DateTimePickerAndroid.open({
      value: value ? fromIsoDate(value) : new Date(),
      mode: 'date',
      onValueChange: (_event, date) => onChange(toIsoDate(date)),
    });
  return (
    <PickerButton
      label={label}
      text={value ? (compact ? formatDateCompact(value) : formatDateLong(value)) : 'Elegir fecha'}
      icon="calendar-outline"
      oneLine={compact}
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
      oneLine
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
  /** Un solo renglón: si no entra, la letra se achica en vez de cortar el texto. */
  oneLine?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Label text={props.label} required={props.required} />
      <Pressable
        onPress={props.onPress}
        style={[styles.input, styles.pickerButton, props.error ? styles.inputError : null]}>
        <Text
          style={[styles.pickerText, props.empty && { color: colors.subtle }]}
          numberOfLines={props.oneLine ? 1 : undefined}
          adjustsFontSizeToFit={props.oneLine}
          minimumFontScale={0.7}>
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
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/**
 * Filtro tipo píldora con punto de color y contador: "● Todos 4". Elegido: fondo oscuro.
 * `dot`: color del punto (por defecto el del perfil).
 */
export function FilterChip({
  label,
  count,
  selected,
  onPress,
  dot,
}: {
  label: string;
  count?: number;
  selected: boolean;
  onPress: () => void;
  dot?: string;
}) {
  const { accent } = useProfile();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.filter, selected && styles.filterSelected]}>
      <View style={[styles.filterDot, { backgroundColor: dot ?? accent }]} />
      <Text style={[styles.filterText, selected && { color: colors.onColor }]}>{label}</Text>
      {count !== undefined ? (
        <Text style={[styles.filterCount, selected && { color: colors.onColor }]}>{count}</Text>
      ) : null}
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
        : { bg: main, fg: colors.onColor, border: main };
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
  section: { marginBottom: 16 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: {
    fontSize: fontSizes.small,
    fontWeight: '800',
    color: colors.sectionTitle,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    padding: 16,
    boxShadow: shadows.card,
  },
  fieldRow: { flexDirection: 'row', gap: 10 },
  fieldCell: { flex: 1, minWidth: 0 },
  field: { marginBottom: 14 },
  label: { fontSize: fontSizes.label, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.field,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: fontSizes.input,
    fontWeight: '600',
    color: colors.strong,
    backgroundColor: colors.soft,
  },
  inputError: { borderColor: colors.danger, borderWidth: 1.5 },
  error: { color: colors.danger, fontSize: fontSizes.label, fontWeight: '600', marginTop: 4 },
  hint: { color: colors.muted, fontSize: fontSizes.label, marginTop: 4 },
  notice: { flexDirection: 'row', gap: 6, marginTop: 6, padding: 10, borderRadius: radii.tile },
  noticeWarn: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  noticeInfo: { backgroundColor: colors.infoSoft, borderWidth: 1, borderColor: colors.infoBorder },
  noticeText: { fontSize: fontSizes.label, flex: 1 },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pickerText: { fontSize: fontSizes.input, fontWeight: '600', color: colors.strong, flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { borderWidth: 2, borderColor: colors.text, paddingHorizontal: 15 },
  chipText: { fontSize: fontSizes.body, fontWeight: '600', color: colors.text },
  chipTextSelected: { fontWeight: '800' },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  filterSelected: { backgroundColor: colors.dark, borderColor: colors.dark },
  filterDot: { width: 8, height: 8, borderRadius: 4 },
  filterText: { fontSize: fontSizes.label, fontWeight: '700', color: colors.text },
  filterCount: { fontSize: fontSizes.label, fontWeight: '800', color: colors.text },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    borderWidth: 1,
    minHeight: 52,
  },
  buttonSmall: { minHeight: 44, paddingHorizontal: 10, borderRadius: radii.field },
  buttonText: { fontSize: fontSizes.bodyLarge, fontWeight: '800' },
  buttonTextSmall: { fontSize: fontSizes.label },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radii.button,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: fontSizes.bodyLarge, paddingVertical: 11, color: colors.strong },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, gap: 12 },
  infoLabel: { color: colors.muted, fontSize: fontSizes.body, fontWeight: '500' },
  infoValue: {
    color: colors.strong,
    fontSize: fontSizes.body,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  info: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  infoText: { flex: 1, fontSize: fontSizes.body, color: colors.muted, lineHeight: 20 },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: fontSizes.input, fontWeight: '700', color: colors.text, textAlign: 'center' },
  emptyText: { fontSize: fontSizes.body, color: colors.muted, textAlign: 'center' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  pillText: { fontSize: fontSizes.small, fontWeight: '700' },
});

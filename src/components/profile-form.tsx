import Ionicons from '@expo/vector-icons/Ionicons';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { saveProfile } from '@/db/profile';
import type { Profile } from '@/db/types';
import { useProfile } from '@/lib/profile-context';
import { BRAND_COLORS, colors, DEFAULT_BRAND_COLOR } from '@/lib/theme';
import { cleanPhone, phoneError } from '@/lib/validate';
import { Button, Field, Section } from './ui';
import { FormScreen } from './form-screen';

export const DEFAULT_FOOTER = 'El valor de los equipajes no está incluido en el pasaje.';

const EMPTY: Profile = {
  business_name: '',
  seller_name: '',
  phone: '',
  payment_alias: '',
  logo: null,
  primary_color: DEFAULT_BRAND_COLOR,
  document_title: 'Boleto',
  footer_text: DEFAULT_FOOTER,
  tagline: 'Servicio de transporte',
  routes: '',
};

type Errors = Partial<Record<keyof Profile, string | null>>;

export function ProfileForm({
  submitLabel,
  onSaved,
}: {
  submitLabel: string;
  onSaved: () => void;
}) {
  const db = useSQLiteContext();
  const { profile, reload } = useProfile();
  const [form, setForm] = useState<Profile>(profile ?? EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: null }));
  };

  const pickLogo = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (result.canceled) return;
    try {
      // Se achica y se guarda dentro de la base, así el logo viaja con el respaldo.
      const image = await ImageManipulator.manipulate(result.assets[0].uri)
        .resize({ width: 360 })
        .renderAsync();
      const saved = await image.saveAsync({
        format: SaveFormat.PNG,
        base64: true,
      });
      set('logo', `data:image/png;base64,${saved.base64}`);
    } catch {
      Alert.alert('No se pudo cargar la imagen', 'Probá con otra imagen.');
    }
  };

  const submit = async () => {
    const next: Errors = {
      business_name: form.business_name.trim() ? null : 'Ingresá el nombre del negocio',
      seller_name: form.seller_name.trim() ? null : 'Ingresá tu nombre',
      phone: phoneError(form.phone),
      document_title: form.document_title.trim() ? null : 'Ingresá un título',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      await saveProfile(db, {
        ...form,
        business_name: form.business_name.trim(),
        seller_name: form.seller_name.trim(),
        phone: cleanPhone(form.phone),
        payment_alias: form.payment_alias.trim(),
        document_title: form.document_title.trim(),
        footer_text: form.footer_text.trim(),
        tagline: form.tagline.trim(),
        routes: form.routes.trim(),
      });
      await reload();
      onSaved();
    } catch (e) {
      Alert.alert('No se pudo guardar', String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormScreen
      footer={
        <Button
          title={submitLabel}
          icon="checkmark"
          onPress={submit}
          loading={saving}
          color={form.primary_color}
          style={{ flex: 1 }}
        />
      }>
      <Section title="Tu negocio">
        <Field
          label="Nombre del negocio"
          required
          value={form.business_name}
          onChangeText={(t) => set('business_name', t)}
          error={errors.business_name}
          placeholder="Ej: Pasajes Don Carlos"
          autoCapitalize="words"
        />
        <Field
          label="Nombre del vendedor"
          required
          value={form.seller_name}
          onChangeText={(t) => set('seller_name', t)}
          error={errors.seller_name}
          placeholder="Tu nombre"
          autoCapitalize="words"
        />
        <Field
          label="Celular"
          required
          value={form.phone}
          onChangeText={(t) => set('phone', t)}
          error={errors.phone}
          placeholder="Ej: 11 2345 6789"
          keyboardType="phone-pad"
        />
        <Field
          label="Alias de cobro"
          value={form.payment_alias}
          onChangeText={(t) => set('payment_alias', t)}
          placeholder="Ej: pasajes.carlos.mp"
          autoCapitalize="none"
          hint="Para tus cobros. El boleto actual no lo muestra."
        />
      </Section>

      <Section title="Apariencia del boleto">
        <Text style={styles.label}>Logo</Text>
        <View style={styles.logoRow}>
          <Pressable onPress={pickLogo} style={styles.logoBox}>
            {form.logo ? (
              <Image source={{ uri: form.logo }} style={styles.logo} />
            ) : (
              <Ionicons name="image-outline" size={32} color={colors.muted} />
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 8 }}>
            <Button
              title={form.logo ? 'Cambiar logo' : 'Elegir logo'}
              variant="secondary"
              icon="images-outline"
              onPress={pickLogo}
              color={form.primary_color}
            />
            {form.logo ? (
              <Button
                title="Quitar"
                variant="secondary"
                icon="trash-outline"
                onPress={() => set('logo', null)}
                color={colors.muted}
              />
            ) : null}
          </View>
        </View>

        <Text style={[styles.label, { marginTop: 16 }]}>Color de la app</Text>
        <View style={styles.swatches}>
          {BRAND_COLORS.map((c) => (
            <Pressable
              key={c}
              accessibilityLabel={`Color ${c}`}
              onPress={() => set('primary_color', c)}
              style={[styles.swatch, { backgroundColor: c }]}>
              {form.primary_color === c ? (
                <Ionicons name="checkmark" size={22} color="#FFFFFF" />
              ) : null}
            </Pressable>
          ))}
        </View>

        <Text style={styles.hintText}>El boleto sale en blanco y negro, como un talonario.</Text>

        <View style={{ height: 16 }} />
        <Field
          label="Subtítulo"
          value={form.tagline}
          onChangeText={(t) => set('tagline', t)}
          placeholder="Ej: Servicio de transporte"
          hint="Va debajo del nombre del negocio."
        />
        <Field
          label="Recorridos"
          value={form.routes}
          onChangeText={(t) => set('routes', t)}
          placeholder="Ej: Buenos Aires – Salta – Tucumán – Jujuy"
          multiline
          hint="Las ciudades que cubrís. Van debajo del encabezado."
        />
        <Field
          label="Título del documento"
          required
          value={form.document_title}
          onChangeText={(t) => set('document_title', t)}
          error={errors.document_title}
          placeholder="Boleto"
          hint='Va junto al número: "BOLETO N° 0012".'
        />
        <Field
          label="Texto final"
          value={form.footer_text}
          onChangeText={(t) => set('footer_text', t)}
          placeholder={DEFAULT_FOOTER}
          multiline
          hint="Se muestra al pie del boleto, entre comillas."
        />
      </Section>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 8 },
  hintText: { fontSize: 13, color: colors.muted, marginTop: 8 },
  logoRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  logoBox: {
    width: 96,
    height: 96,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#FAFBFC',
  },
  logo: { width: 96, height: 96, resizeMode: 'contain' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

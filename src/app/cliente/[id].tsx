import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { PassengerCard } from '@/components/passenger-card';
import { useTicketSender } from '@/components/ticket-sender';
import { Button, Chips, Field, InfoRow, Section, styles as uiStyles } from '@/components/ui';
import { dniTakenByOther, getClient, updateClient } from '@/db/clients';
import { listTicketsByClient } from '@/db/tickets';
import { SEX_LABELS, type Client, type Sex, type Ticket } from '@/db/types';
import { formatDni, formatPhone } from '@/lib/format';
import { colors } from '@/lib/theme';
import { dniError, lettersError, phoneError } from '@/lib/validate';

const SEX_OPTIONS = (Object.keys(SEX_LABELS) as Exclude<Sex, ''>[]).map((s) => ({
  value: s,
  label: SEX_LABELS[s],
}));

type Draft = Pick<
  Client,
  'last_name' | 'first_name' | 'dni' | 'phone' | 'nationality' | 'sex' | 'notes'
>;

export default function ClienteFicha() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [client, setClient] = useState<Client | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string | null>>>({});
  const [saving, setSaving] = useState(false);
  const sender = useTicketSender();

  const load = useCallback(async () => {
    setClient(await getClient(db, Number(id)));
    setTickets(await listTicketsByClient(db, Number(id)));
  }, [db, id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!client) return null;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
    const live = key === 'last_name' || key === 'first_name' ? lettersError(value as string) : null;
    setErrors((e) => ({ ...e, [key]: live }));
  };

  const save = async () => {
    if (!draft) return;
    const next = {
      last_name: draft.last_name.trim() ? lettersError(draft.last_name) : 'Ingresá el apellido',
      first_name: draft.first_name.trim() ? lettersError(draft.first_name) : 'Ingresá el nombre',
      dni: dniError(draft.dni, draft.nationality),
      phone: phoneError(draft.phone, false),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    if (await dniTakenByOther(db, draft.dni, client.id)) {
      setErrors({ dni: 'Ya hay otro cliente con ese DNI' });
      return;
    }
    setSaving(true);
    try {
      await updateClient(db, client.id, draft);
      setDraft(null);
      await load();
    } catch (e) {
      Alert.alert('No se pudo guardar', String(e));
    } finally {
      setSaving(false);
    }
  };

  if (draft) {
    return (
      <>
        <Stack.Screen options={{ title: 'Editar cliente' }} />
        <FormScreen
          footer={
            <>
              <Button
                title="Cancelar"
                variant="secondary"
                onPress={() => setDraft(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Guardar"
                icon="checkmark"
                onPress={save}
                loading={saving}
                style={{ flex: 1.4 }}
              />
            </>
          }>
          <Section>
            <Field
              label="Apellido"
              required
              value={draft.last_name}
              onChangeText={(t) => set('last_name', t)}
              error={errors.last_name}
              autoCapitalize="words"
            />
            <Field
              label="Nombre"
              required
              value={draft.first_name}
              onChangeText={(t) => set('first_name', t)}
              error={errors.first_name}
              autoCapitalize="words"
            />
            <Field
              label="DNI"
              required
              value={draft.dni}
              onChangeText={(t) => set('dni', t)}
              error={errors.dni}
              autoCapitalize="characters"
            />
            <Field
              label="Contacto (celular)"
              value={draft.phone}
              onChangeText={(t) => set('phone', t)}
              error={errors.phone}
              keyboardType="phone-pad"
            />
            <Field
              label="Nacionalidad"
              value={draft.nationality}
              onChangeText={(t) => set('nationality', t)}
              autoCapitalize="words"
            />
            <Chips
              label="Sexo"
              options={SEX_OPTIONS}
              value={draft.sex || null}
              onChange={(v) => set('sex', v)}
            />
            <Field
              label="Notas"
              value={draft.notes}
              onChangeText={(t) => set('notes', t)}
              multiline
              style={{ minHeight: 70, textAlignVertical: 'top' }}
              hint="Solo para vos, no aparecen en el boleto."
            />
          </Section>
          <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center' }}>
            Los boletos ya emitidos conservan los datos con que se cargaron.
          </Text>
        </FormScreen>
      </>
    );
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: `${client.first_name} ${client.last_name}` }} />
      {sender.element}
      <Section title="Datos">
        <InfoRow label="Apellido" value={client.last_name} />
        <InfoRow label="Nombre" value={client.first_name} />
        <InfoRow label="DNI" value={formatDni(client.dni)} />
        <InfoRow label="Contacto" value={client.phone ? formatPhone(client.phone) : '—'} />
        <InfoRow label="Nacionalidad" value={client.nationality || '—'} />
        <InfoRow label="Sexo" value={client.sex ? SEX_LABELS[client.sex] : '—'} />
        {client.notes ? <InfoRow label="Notas" value={client.notes} /> : null}
        <View style={{ marginTop: 10 }}>
          <Button
            title="Editar datos"
            icon="create-outline"
            variant="secondary"
            onPress={() =>
              setDraft({
                last_name: client.last_name,
                first_name: client.first_name,
                dni: client.dni,
                phone: client.phone,
                nationality: client.nationality,
                sex: client.sex,
                notes: client.notes,
              })
            }
          />
        </View>
      </Section>

      <Text style={uiStyles.sectionTitle}>Boletos ({tickets.length})</Text>
      <View style={{ gap: 12 }}>
        {tickets.map((t) => (
          <PassengerCard
            key={t.id}
            ticket={t}
            showDate
            onOpen={() => router.push(`/boleto/${t.id}`)}
            onWhatsApp={() => sender.send(t, 'whatsapp')}
            sending={sender.sendingId === t.id}
          />
        ))}
      </View>
    </FormScreen>
  );
}

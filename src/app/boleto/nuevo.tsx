import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { TicketForm } from '@/components/ticket-form';
import { createTicket } from '@/db/tickets';

export default function NuevoBoleto() {
  const db = useSQLiteContext();
  // Desde un día del calendario llega la fecha de salida ya elegida.
  const { fecha } = useLocalSearchParams<{ fecha?: string }>();
  return (
    <TicketForm
      initialDate={fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : undefined}
      submitLabel="Emitir boleto"
      onSubmit={async (input, payments) => {
        const id = await createTicket(db, input, payments);
        router.replace(`/boleto/${id}`);
      }}
    />
  );
}

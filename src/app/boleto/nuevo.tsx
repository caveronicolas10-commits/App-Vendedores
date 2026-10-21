import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { TicketForm } from '@/components/ticket-form';
import { createTicket } from '@/db/tickets';

export default function NuevoBoleto() {
  const db = useSQLiteContext();
  return (
    <TicketForm
      submitLabel="Emitir boleto"
      onSubmit={async (input, payments) => {
        const id = await createTicket(db, input, payments);
        router.replace(`/boleto/${id}`);
      }}
    />
  );
}

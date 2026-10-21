import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { TicketForm } from '@/components/ticket-form';
import { getTicket, listPayments, updateTicket, type PaymentDraft } from '@/db/tickets';
import type { Ticket } from '@/db/types';

export default function EditarBoleto() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<{ ticket: Ticket; payments: PaymentDraft[] } | null>(null);

  useEffect(() => {
    (async () => {
      const ticket = await getTicket(db, Number(id));
      if (!ticket) return;
      const payments = (await listPayments(db, ticket.id)).map(
        ({ id, amount, paid_on, method }) => ({ id, amount, paid_on, method }),
      );
      setData({ ticket, payments });
    })();
  }, [db, id]);

  if (!data) return null;

  return (
    <TicketForm
      initial={data.ticket}
      initialPayments={data.payments}
      submitLabel="Guardar cambios"
      onSubmit={async (input, payments) => {
        await updateTicket(db, data.ticket.id, input, payments);
        router.back();
      }}
    />
  );
}

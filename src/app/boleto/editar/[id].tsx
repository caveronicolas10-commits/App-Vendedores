import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { QueryState } from '@/components/query-state';
import { TicketForm } from '@/components/ticket-form';
import { getTicket, listPayments, updateTicket, type PaymentDraft } from '@/db/tickets';
import type { Ticket } from '@/db/types';

export default function EditarBoleto() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<{ ticket: Ticket; payments: PaymentDraft[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Una sola carga por edición para no perder un borrador si cambia el foco.
  useEffect(() => {
    let active = true;
    async function load() {
      const ticket = await getTicket(db, Number(id));
      if (!active) return;
      if (!ticket || ticket.voided_at) {
        setMissing(true);
        return;
      }
      const payments = await listPayments(db, ticket.id);
      if (active) setData({ ticket, payments });
    }
    load().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [db, id, attempt]);

  if (!data || data.ticket.id !== Number(id)) {
    return (
      <QueryState
        failed={failed}
        missing={missing ? 'Este boleto ya no se puede editar.' : undefined}
        retry={() => {
          setFailed(false);
          setMissing(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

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

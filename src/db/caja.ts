import type { SQLiteDatabase } from 'expo-sqlite';

import type { PaymentMethod } from './types';

/** Un cobro registrado, con los datos del boleto al que pertenece (pantalla Caja). */
export type CashMovement = {
  id: number;
  amount: number;
  /** Fecha del pago (YYYY-MM-DD). */
  paid_on: string;
  method: PaymentMethod;
  created_at: string;
  ticket_id: number;
  number: number;
  last_name: string;
  first_name: string;
  departure_date: string;
};

/**
 * Cobros con fecha de pago entre dos fechas (inclusive), el más nuevo primero. No cuenta los
 * pagos de boletos en la papelera: anular saca el boleto con sus pagos de todos lados.
 */
export async function listPaymentsBetween(
  db: SQLiteDatabase,
  from: string,
  to: string,
): Promise<CashMovement[]> {
  return db.getAllAsync<CashMovement>(
    `SELECT p.id, p.amount, p.paid_on, p.method, p.created_at, p.ticket_id,
            t.number, t.last_name, t.first_name, t.departure_date
       FROM payments p
       JOIN tickets t ON t.id = p.ticket_id
      WHERE t.voided_at IS NULL AND p.paid_on BETWEEN ? AND ?
      ORDER BY p.paid_on DESC, p.created_at DESC, p.id DESC`,
    from,
    to,
  );
}

export type PendingBalance = {
  /** Suma de saldos por cobrar, en pesos. */
  amount: number;
  /** Boletos que deben algo. */
  tickets: number;
};

/** Lo que falta cobrar de los boletos activos que salen desde `fromDate` (inclusive). */
export async function getPendingBalance(
  db: SQLiteDatabase,
  fromDate: string,
): Promise<PendingBalance> {
  const row = await db.getFirstAsync<PendingBalance>(
    `SELECT COALESCE(SUM(price - paid), 0) AS amount, COUNT(*) AS tickets
       FROM (SELECT t.price,
                    COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.ticket_id = t.id), 0)
                      AS paid
               FROM tickets t
              WHERE t.voided_at IS NULL AND t.departure_date >= ?)
      WHERE price - paid > 0`,
    fromDate,
  );
  return { amount: row?.amount ?? 0, tickets: row?.tickets ?? 0 };
}

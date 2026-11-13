import type { PaymentMethod } from '@/db/types';
import { MONTHS } from './calendar';
import { formatDateLong, fromIsoDate, toIsoDate } from './format';

/** Período de la pantalla Caja. */
export type CashPeriod = 'hoy' | 'semana' | 'mes';

/**
 * Fechas (inclusive) de cada período, siempre hasta hoy:
 * hoy; semana = desde el lunes; mes = desde el día 1.
 */
export function periodRange(period: CashPeriod, today: string): { from: string; to: string } {
  if (period === 'hoy') return { from: today, to: today };
  if (period === 'mes') return { from: `${today.slice(0, 8)}01`, to: today };
  const d = fromIsoDate(today);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lunes = 0
  return { from: toIsoDate(d), to: today };
}

/** Título de la tarjeta de total: "Cobrado hoy · sábado 7 de noviembre". */
export function periodTitle(period: CashPeriod, today: string): string {
  if (period === 'hoy') return `Cobrado hoy · ${formatDateLong(today).replace(/ de \d{4}$/, '')}`;
  if (period === 'semana') return 'Cobrado esta semana';
  return `Cobrado en ${MONTHS[Number(today.slice(5, 7)) - 1].toLowerCase()}`;
}

export type CashTotals = Record<PaymentMethod, number> & { total: number; count: number };

/** Suma de cobros por medio de pago, el total y la cantidad de cobros. */
export function totalsByMethod(payments: { amount: number; method: PaymentMethod }[]): CashTotals {
  const totals: CashTotals = { efectivo: 0, transferencia: 0, mercadopago: 0, total: 0, count: 0 };
  for (const p of payments) {
    totals[p.method] += p.amount;
    totals.total += p.amount;
    totals.count++;
  }
  return totals;
}

/** Días que un boleto anulado queda en la papelera antes de borrarse definitivamente. */
export const TRASH_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Momento a partir del cual un boleto anulado en `voidedAt` se borra. */
export function trashDeadline(voidedAt: string): Date {
  return new Date(new Date(voidedAt).getTime() + TRASH_DAYS * DAY_MS);
}

/** Días que le quedan en la papelera (anulado hoy: 30; último día: 1; vencido: 0). */
export function trashDaysLeft(voidedAt: string, now: Date = new Date()): number {
  const ms = trashDeadline(voidedAt).getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / DAY_MS);
}

/** Fecha ISO antes de la cual los anulados ya vencieron. */
export function trashCutoff(now: Date = new Date()): string {
  return new Date(now.getTime() - TRASH_DAYS * DAY_MS).toISOString();
}

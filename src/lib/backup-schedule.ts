import { fromIsoDate, toIsoDate } from './format';

/** Frecuencias que puede elegir el vendedor para el respaldo automático a Drive. */
export const DRIVE_FREQUENCIES = [1, 3, 7] as const;
export const DEFAULT_DRIVE_FREQUENCY = 1;
/** Respaldos que se guardan en Drive; los más viejos se borran. */
export const DRIVE_KEEP = 10;
/** Días sin ningún respaldo para que aparezca el recordatorio. */
export const REMINDER_DAYS = 7;

/** Días de calendario (fecha local) entre dos momentos: ayer 23:59 → hoy 00:01 = 1. */
export function calendarDaysBetween(fromIso: string, to: Date): number {
  const a = fromIsoDate(toIsoDate(new Date(fromIso))).getTime();
  const b = fromIsoDate(toIsoDate(to)).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function parseFrequency(value: string | null): number {
  const n = Number(value);
  return (DRIVE_FREQUENCIES as readonly number[]).includes(n) ? n : DEFAULT_DRIVE_FREQUENCY;
}

/**
 * ¿Toca subir a Drive? Cada 1 día = la primera vez que se abre la app cada día; cada 3 o 7 =
 * cuando pasaron esos días de calendario desde el último respaldo en Drive.
 */
export function isDriveBackupDue(
  lastDriveBackupAt: string | null,
  frequencyDays: number,
  now: Date,
): boolean {
  if (!lastDriveBackupAt) return true;
  return calendarDaysBetween(lastDriveBackupAt, now) >= frequencyDays;
}

/**
 * ¿Mostrar el recordatorio al abrir? Cuando pasaron 7 días sin ningún respaldo (archivo o
 * Drive). Si nunca hubo, se cuenta desde la primera vez que se abrió la app. "Recordarme
 * mañana" lo oculta hasta el día siguiente.
 */
export function shouldShowReminder(
  s: { lastBackupAt: string | null; firstOpenAt: string | null; snoozedUntil: string | null },
  now: Date,
): boolean {
  const since = s.lastBackupAt ?? s.firstOpenAt;
  if (!since) return false;
  if (calendarDaysBetween(since, now) < REMINDER_DAYS) return false;
  return !s.snoozedUntil || toIsoDate(now) >= s.snoozedUntil;
}

/** Fecha (AAAA-MM-DD) hasta la que "Recordarme mañana" oculta el recordatorio. */
export function snoozeUntilTomorrow(now: Date): string {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  return toIsoDate(d);
}

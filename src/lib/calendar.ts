import { toIsoDate } from './format';

export const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** Semana de lunes a domingo. */
export const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export type CalendarDay = { iso: string; day: number; inMonth: boolean };

/**
 * Semanas del mes (lunes a domingo), completando con días del mes anterior y siguiente.
 * month: 0 = enero.
 */
export function monthGrid(year: number, month: number): CalendarDay[][] {
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7; // lunes = 0
  const daysInMonth = new Date(year, month + 1, 0, 12).getDate();
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const grid: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const week: CalendarDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(year, month, 1 - offset + w * 7 + d, 12);
      week.push({ iso: toIsoDate(date), day: date.getDate(), inMonth: date.getMonth() === month });
    }
    grid.push(week);
  }
  return grid;
}

export function monthLabel(year: number, month: number): string {
  return `${MONTHS[month]} ${year}`;
}

/** Suma meses: (2026, 11) + 1 -> (2027, 0). */
export function addMonths(year: number, month: number, delta: number) {
  const d = new Date(year, month + delta, 1, 12);
  return { year: d.getFullYear(), month: d.getMonth() };
}

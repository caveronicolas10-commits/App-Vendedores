import type { Ticket } from '@/db/types';
import { formatMoney, fromIsoDate, toIsoDate } from './format';
import { groupTrips } from './trips';

/**
 * Avisos (notificaciones del teléfono), sin internet ni tareas en segundo plano: cada vez que
 * se abre o se deja la app se vuelven a programar los de los próximos días con los datos de
 * ese momento. Si el vendedor no abre la app en ese lapso, dejan de llegar.
 */
export const AVISOS_DAYS = 14;

/** Horarios por defecto; el vendedor los cambia en Ajustes → Avisos. */
export const DEFAULT_RESUMEN_TIME = '08:00';
export const DEFAULT_SALDOS_TIME = '21:00';

/** Configuración de este teléfono: hora "HH:MM" de cada aviso, o null si está apagado. */
export type AvisosConfig = {
  resumen: string | null;
  saldos: string | null;
};

/** Lo que hace falta de cada día con pasajeros. */
export type AvisoDay = {
  date: string;
  passengers: number;
  trips: number;
  owingCount: number;
  owingAmount: number;
};

export type PlannedAviso = {
  /** Fijo por tipo y día: si se programa dos veces, el segundo reemplaza al primero. */
  id: string;
  /** Momento en que sale la notificación. */
  at: Date;
  title: string;
  body: string;
  /** Día de la lista que se abre al tocarla. */
  date: string;
};

/** Agrupa los boletos (activos) por día de salida. */
export function summarizeDays(tickets: Ticket[]): AvisoDay[] {
  const byDate = new Map<string, Ticket[]>();
  for (const t of tickets) {
    const list = byDate.get(t.departure_date) ?? [];
    list.push(t);
    byDate.set(t.departure_date, list);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const owing = list.filter((t) => t.price - t.paid > 0);
      return {
        date,
        passengers: list.length,
        trips: groupTrips(list).length,
        owingCount: owing.length,
        owingAmount: owing.reduce((sum, t) => sum + (t.price - t.paid), 0),
      };
    });
}

/** "2026-10-28" + "08:30" -> Date local. */
function at(date: string, time: string): Date {
  const d = fromIsoDate(date);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

function addDays(date: string, n: number): string {
  const d = fromIsoDate(date);
  d.setDate(d.getDate() + n);
  return toIsoDate(d);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Qué notificaciones programar desde `now`, para los próximos AVISOS_DAYS días:
 * - Resumen del día: a la hora elegida, el mismo día, si viaja alguien.
 * - Saldos de mañana: a la hora elegida, el día anterior, si alguien que viaja tiene saldo.
 * Las que ya pasaron no se programan.
 */
export function planAvisos(now: Date, config: AvisosConfig, days: AvisoDay[]): PlannedAviso[] {
  const today = toIsoDate(now);
  const last = addDays(today, AVISOS_DAYS - 1);
  const out: PlannedAviso[] = [];

  for (const day of days) {
    if (day.passengers === 0 || day.date < today) continue;

    if (config.resumen && day.date <= last) {
      const when = at(day.date, config.resumen);
      if (when > now) {
        out.push({
          id: `resumen-${day.date}`,
          at: when,
          title:
            day.passengers === 1 ? 'Hoy viaja 1 pasajero' : `Hoy viajan ${day.passengers} pasajeros`,
          body:
            `${plural(day.trips, 'viaje', 'viajes')} · ` +
            (day.owingCount > 0
              ? `${formatMoney(day.owingAmount)} por cobrar (${plural(day.owingCount, 'pasajero', 'pasajeros')})`
              : 'todos pagaron'),
          date: day.date,
        });
      }
    }

    if (config.saldos && day.owingCount > 0) {
      const eve = addDays(day.date, -1);
      const when = at(eve, config.saldos);
      if (eve >= today && eve <= last && when > now) {
        out.push({
          id: `saldos-${day.date}`,
          at: when,
          title: `Mañana: ${plural(day.owingCount, 'pasajero', 'pasajeros')} con saldo`,
          body: `${formatMoney(day.owingAmount)} por cobrar. Tocá para ver la lista.`,
          date: day.date,
        });
      }
    }
  }

  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * Hace que las llamadas a `fn` corran de a una: si llega otra mientras corre, espera a que
 * termine. Reprogramar borra todo y vuelve a programar: dos a la vez duplicaban los avisos.
 */
export function oneAtATime<A extends unknown[]>(fn: (...args: A) => Promise<void>) {
  let queue: Promise<void> = Promise.resolve();
  return (...args: A): Promise<void> => {
    const run = queue.then(() => fn(...args));
    queue = run.catch(() => {});
    return run;
  };
}

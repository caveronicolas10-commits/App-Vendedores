import type { Ticket } from '@/db/types';
import { normalize } from './format';
import { cleanDni } from './validate';

export type PayStatus = 'paid' | 'partial' | 'unpaid';

/** Pagado (saldo 0), seña (pagó algo) o sin pago. */
export function payStatus(t: Pick<Ticket, 'price' | 'paid'>): PayStatus {
  if (t.price - t.paid <= 0) return 'paid';
  return t.paid > 0 ? 'partial' : 'unpaid';
}

export type Trip = {
  key: string;
  departure_time: string;
  origin: string;
  destination: string;
  tickets: Ticket[];
};

/** Dentro de un día, un viaje es hora de salida + origen + destino (sin mayúsculas ni tildes). */
export function tripKey(t: Pick<Ticket, 'departure_time' | 'origin' | 'destination'>): string {
  return `${t.departure_time}|${normalize(t.origin)}|${normalize(t.destination)}`;
}

/**
 * No existe la entidad "viaje": un viaje es fecha + origen + destino + hora de salida.
 * Agrupa los boletos de un mismo día respetando el orden en que vienen.
 */
export function groupTrips(tickets: Ticket[]): Trip[] {
  const trips = new Map<string, Trip>();
  for (const t of tickets) {
    const key = tripKey(t);
    let trip = trips.get(key);
    if (!trip) {
      trip = {
        key,
        departure_time: t.departure_time,
        origin: t.origin,
        destination: t.destination,
        tickets: [],
      };
      trips.set(key, trip);
    }
    trip.tickets.push(t);
  }
  return [...trips.values()];
}

/**
 * Texto del botón "Lista del día" para copiar: un pasajero por línea, "APELLIDO NOMBRE DNI" en
 * mayúsculas, en el orden de la lista. Solo esos datos y sin separar por viaje (pedido del
 * usuario).
 */
export function dayListText(tickets: Pick<Ticket, 'last_name' | 'first_name' | 'dni'>[]): string {
  return tickets
    .map((t) =>
      [t.last_name, t.first_name, t.dni]
        .map((s) => s.trim().replace(/\s+/g, ' '))
        .filter(Boolean)
        .join(' ')
        .toUpperCase(),
    )
    .join('\n');
}

/** Filtro local de la lista del día: nombre, apellido, DNI o número de boleto. */
export function matchesQuery(t: Ticket, query: string): boolean {
  const q = normalize(query).replace(/^#/, '');
  if (!q) return true;
  const document = cleanDni(q);
  if (document && t.dni.includes(document)) return true;
  if (/^\d+$/.test(document)) return String(t.number) === String(Number(document));
  return normalize(`${t.first_name} ${t.last_name}`).includes(q);
}

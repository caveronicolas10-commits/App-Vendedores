import type { DniMatch } from '@/db/tickets';
import { formatDateShort, formatTicketNumber, normalize } from './format';

export type DniNotice = {
  /** info: solo se muestra. warn: además pide confirmación al emitir. */
  tone: 'info' | 'warn';
  message: string;
};

const clean = (s: string) => normalize(s).replace(/\s+/g, ' ');

/**
 * Mismo apellido y mismo nombre, sin importar mayúsculas, tildes ni espacios.
 * "Juan" y "Juan Carlos" cuentan como el mismo (uno empieza con el otro).
 */
export function sameName(lastA: string, firstA: string, lastB: string, firstB: string) {
  if (clean(lastA) !== clean(lastB)) return false;
  const a = clean(firstA);
  const b = clean(firstB);
  return a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `);
}

/**
 * Decide qué aviso mostrar para un DNI que ya existe:
 * - Cliente que vuelve (mismo nombre, otra fecha): solo informa.
 * - Mismo DNI con otro nombre: pide confirmar (suele ser un DNI mal tipeado).
 * - Mismo DNI y misma fecha: pide confirmar (posible boleto duplicado).
 */
export function classifyDni(
  match: DniMatch,
  passenger: { last_name: string; first_name: string },
  opts: { checkClient: boolean; checkSameDay: boolean },
): DniNotice | null {
  const warnings: string[] = [];
  let info: string | null = null;

  if (opts.checkClient && match.client) {
    const c = match.client;
    const who = `${c.last_name.toUpperCase()}, ${c.first_name}`;
    const n = c.ticket_count;
    const typed = passenger.last_name.trim() && passenger.first_name.trim();
    if (!typed) {
      info = `Este DNI ya está registrado a nombre de ${who}.`;
    } else if (sameName(passenger.last_name, passenger.first_name, c.last_name, c.first_name)) {
      info = `Cliente frecuente: ${who} · ${n} ${n === 1 ? 'boleto anterior' : 'boletos anteriores'}.`;
    } else {
      warnings.push(`Este DNI está registrado a nombre de ${who}. ¿Está bien el DNI?`);
    }
  }

  if (opts.checkSameDay && match.sameDay.length) {
    const t = match.sameDay[0];
    warnings.push(
      `Ya tiene un boleto para ese día: ${formatTicketNumber(t.number)} · ${t.origin} → ${t.destination} · ${formatDateShort(t.departure_date)} ${t.departure_time} h.`,
    );
  }

  if (warnings.length) return { tone: 'warn', message: warnings.join('\n\n') };
  if (info) return { tone: 'info', message: info };
  return null;
}

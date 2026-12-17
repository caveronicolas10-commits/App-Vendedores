// Formatos de pesos, fechas y textos. Sin Intl para no depender del soporte de Hermes.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Punto cada tres cifras: "12345" -> "12.345". */
const thousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** 12345 -> "$ 12.345" */
export function formatMoney(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const digits = Math.abs(Math.round(amount)).toString();
  return `${sign}$ ${thousands(digits)}`;
}

/** Pesos enteros en formato argentino. Nunca concatenar centavos con los pesos. */
export function parseMoney(text: string): number | null {
  const match = text.trim().match(/^\$?\s*(\d+|\d{1,3}(?:\.\d{3})+)(?:,00?)?$/);
  if (!match) return null;
  const value = Number(match[1].replace(/\./g, ''));
  return Number.isSafeInteger(value) ? value : null;
}

export const MONEY_ERROR = 'Usá pesos enteros, por ejemplo 45.000, sin centavos ni signos.';

/** Al teclear, los puntos insertados por la app se desplazan. Al pegar, validar el texto completo. */
export function moneyInput(text: string, previous = ''): string {
  if (!text.trim()) return '';
  let value = parseMoney(text);
  if (value === null && previous.includes('.') && parseMoney(previous) !== null) {
    const [short, long] = text.length < previous.length ? [text, previous] : [previous, text];
    if (long.length === short.length + 1) {
      let i = 0;
      while (i < short.length && short[i] === long[i]) i++;
      if (/\d/.test(long[i]) && short.slice(i) === long.slice(i + 1)) {
        value = parseMoney(text.replace(/\./g, ''));
      }
    }
  }
  // Mantener los valores inválidos visibles para que el vendedor pueda corregirlos.
  return value === null ? text : thousands(String(value));
}

const pad = (n: number, len = 2) => n.toString().padStart(len, '0');

/** Date -> "2026-10-21" (fecha local, no UTC) */
export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "2026-10-21" -> Date local a mediodía (evita saltos por horario de verano) */
export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** "2026-10-21" -> "21/10/2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/** Momento (Date o texto ISO con hora) -> "21/10/2026", en fecha local. */
export function formatDateOf(when: Date | string): string {
  return formatDate(toIsoDate(typeof when === 'string' ? new Date(when) : when));
}

/** "2026-10-21" -> "miércoles 21 de octubre de 2026" */
export function formatDateLong(iso: string): string {
  const d = fromIsoDate(iso);
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/** "2026-10-21" -> "Mié 21/10" */
export function formatDateShort(iso: string): string {
  const d = fromIsoDate(iso);
  const dia = DIAS[d.getDay()].slice(0, 3);
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** "2026-10-21" -> "Mié 21/10/2026": fecha con año que entra en un campo de media fila. */
export function formatDateCompact(iso: string): string {
  return `${formatDateShort(iso)}/${iso.slice(0, 4)}`;
}

/** Date -> "08:30" */
export function toTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "08:30" -> Date de hoy a esa hora */
export function fromTime(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

/** DNI argentino con puntos: "32456789" -> "32.456.789". Otros documentos quedan igual. */
export function formatDni(dni: string): string {
  return /^\d{7,8}$/.test(dni) ? thousands(dni) : dni;
}

/** Características argentinas de 3 cifras; salvo 11, las demás que empiezan con 2 o 3 son de 4. */
const AREA_3 = new Set(
  (
    '220 221 223 230 236 237 249 260 261 263 264 266 280 291 294 297 298 299 ' +
    '336 341 342 343 345 348 351 353 358 362 364 370 376 379 380 381 383 385 387 388'
  ).split(' '),
);

/**
 * Celular argentino (característica + número, 10 cifras), para mostrar: "1161060670" ->
 * "11 6106-0670"; "3514123456" -> "351 412-3456"; "2966123456" -> "2966 12-3456".
 * Todo lo demás queda como se cargó: extranjeros (con "+" y código de país, u otro largo), con
 * 0 o 15 adelante, o que no empieza como una característica argentina (11, 2 o 3).
 */
export function formatPhone(phone: string): string {
  if (!/^(?=\d{10}$)(11|[23])/.test(phone)) return phone;
  const area = phone.startsWith('11') ? 2 : AREA_3.has(phone.slice(0, 3)) ? 3 : 4;
  const local = phone.slice(area);
  const split = local.length - 4;
  return `${phone.slice(0, area)} ${local.slice(0, split)}-${local.slice(split)}`;
}

/** Número de boleto con cuatro cifras: 12 -> "0012". */
export function padTicketNumber(n: number): string {
  return pad(n, 4);
}

export function formatTicketNumber(n: number): string {
  return `N° ${padTicketNumber(n)}`;
}

/** plural(1, 'viaje', 'viajes') -> "1 viaje"; con 2 -> "2 viajes". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Minúsculas y sin tildes, para buscar. */
export function normalize(text: string): string {
  // Separa las tildes de las letras (NFD) y las borra (rango de marcas diacríticas).
  return text
    .normalize('NFD')
    .replace(new RegExp('[\\u0300-\\u036f]', 'g'), '')
    .toLowerCase()
    .trim();
}

export function nowIso(): string {
  return new Date().toISOString();
}

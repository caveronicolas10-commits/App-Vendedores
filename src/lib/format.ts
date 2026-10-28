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

/** 12345 -> "$ 12.345" */
export function formatMoney(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const digits = Math.abs(Math.round(amount)).toString();
  return `${sign}$ ${digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** Texto del usuario ("12.500", "$12500") -> 12500. Vacío o inválido -> null. */
export function parseMoney(text: string): number | null {
  const digits = text.replace(/[^\d]/g, '');
  if (!digits) return null;
  return parseInt(digits, 10);
}

/** Para mostrar un monto dentro de un campo de texto mientras se escribe. */
export function moneyInput(text: string): string {
  const n = parseMoney(text);
  return n === null ? '' : n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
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
  return /^\d{7,8}$/.test(dni) ? dni.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : dni;
}

/**
 * Celular argentino de 10 números, para mostrar: "1161060670" -> "11 6106-0670";
 * "3514123456" -> "351 412-3456" (sin tabla de características, el resto se agrupa como 3).
 * Con "+" u otro largo queda igual.
 */
export function formatPhone(phone: string): string {
  if (!/^\d{10}$/.test(phone)) return phone;
  return phone.startsWith('11')
    ? `11 ${phone.slice(2, 6)}-${phone.slice(6)}`
    : `${phone.slice(0, 3)} ${phone.slice(3, 6)}-${phone.slice(6)}`;
}

export function formatTicketNumber(n: number): string {
  return `N° ${pad(n, 4)}`;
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

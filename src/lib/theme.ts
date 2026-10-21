export const colors = {
  background: '#F3F4F6',
  card: '#FFFFFF',
  text: '#16181D',
  muted: '#6B7280',
  border: '#DDE1E6',
  danger: '#C62828',
  success: '#2E7D32',
  warning: '#B26A00',
};

/** Colores principales que puede elegir el vendedor. */
export const BRAND_COLORS = [
  '#1E6FD9', // azul
  '#283593', // azul oscuro
  '#00838F', // turquesa
  '#0F8A4B', // verde
  '#E53935', // rojo
  '#F57C00', // naranja
  '#C2185B', // magenta
  '#6A1B9A', // violeta
  '#5D4037', // marrón
  '#37474F', // gris
];

export const DEFAULT_BRAND_COLOR = BRAND_COLORS[0];

/** Mezcla el color con blanco (0 = color, 1 = blanco), para fondos suaves. */
export function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

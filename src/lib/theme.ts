// Paleta del diseño "MisPasajes". El color de acento (botones, calendario, +) es el color
// principal que elige el vendedor en su perfil; el resto es fijo.

export const colors = {
  background: '#F3F6FA',
  card: '#FFFFFF',
  /** Azul marino: títulos y textos principales. */
  text: '#0F2942',
  /** Textos de datos dentro de tarjetas. */
  strong: '#1E293B',
  muted: '#64748B',
  subtle: '#94A3B8',
  faint: '#CBD5E1',
  border: '#E2E8F0',
  hairline: '#F1F5F9',
  soft: '#F8FAFC',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',
  success: '#059669',
  successSoft: '#ECFDF5',
  successBorder: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
  warningBorder: '#FDE68A',
};

/** Sombras suaves (RN soporta boxShadow en Android con la nueva arquitectura). */
export const shadows = {
  card: '0px 4px 20px -2px rgba(15, 41, 66, 0.06), 0px 1px 3px 0px rgba(15, 41, 66, 0.04)',
  soft: '0px 8px 24px -4px rgba(15, 41, 66, 0.08), 0px 2px 6px -1px rgba(15, 41, 66, 0.04)',
  /** Tarjeta del pasajero: más marcada, para que se separe del fondo a simple vista. */
  raised: '0px 4px 14px -2px rgba(15, 41, 66, 0.14), 0px 1px 3px 0px rgba(15, 41, 66, 0.10)',
  bar: '0px -4px 25px -5px rgba(15, 41, 66, 0.10)',
};

/** Colores principales que puede elegir el vendedor. El primero es el del diseño. */
export const BRAND_COLORS = [
  '#0066FF', // azul (diseño)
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

/** El mismo color con transparencia: "#0066FF" + 0.4 -> "rgba(0, 102, 255, 0.4)". */
export function alpha(hex: string, opacity: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacity})`;
}

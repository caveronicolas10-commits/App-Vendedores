// Paleta del rediseño "Destino" (2026-11): fondo cálido claro, tarjetas blancas sin borde y
// textos casi negros. El color de acento (botones, (+), calendario, filtros) sigue siendo el
// color que elige el vendedor en su perfil; el resto es fijo.

export const colors = {
  background: '#F5F4EF',
  card: '#FFFFFF',
  /** Casi negro: títulos y textos principales. */
  text: '#17171A',
  /** Textos de datos dentro de tarjetas. */
  strong: '#17171A',
  /** Textos secundarios (cumple contraste 4.5:1 sobre blanco y sobre el fondo). */
  muted: '#6B6B70',
  /** Íconos y textos de apoyo; no usar para texto chico importante. */
  subtle: '#76767B',
  faint: '#BDBCB6',
  border: '#E7E5DD',
  hairline: '#F0EEE7',
  /** Fondo de campos de texto y de celdas. */
  soft: '#FAFAF7',
  /** Fondo de controles segmentados y días pasados del calendario. */
  sunken: '#EFEDE6',
  /** Tarjetas oscuras (resumen del mes, total de caja, encabezado de viaje). */
  dark: '#17171A',
  /** Texto secundario sobre tarjetas oscuras. */
  onDarkMuted: '#BDBCB6',
  /** Texto de apoyo sobre tarjetas oscuras, más claro que onDarkMuted. */
  onDarkSoft: '#DAD9D3',
  /** Parte vacía de una barra dentro de una tarjeta oscura. */
  darkTrack: '#33332F',
  /** Texto e íconos sobre el color del perfil o sobre fondo oscuro. */
  onColor: '#FFFFFF',
  /** Texto de lectura sobre tarjetas, más oscuro que muted. */
  body: '#4A4A4F',
  /** Títulos de sección en mayúsculas. */
  sectionTitle: '#5F5F64',
  /** Fondo detrás de las hojas y ventanas que se abren encima. */
  backdrop: 'rgba(23, 23, 26, 0.4)',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',
  /** Texto sobre dangerSoft. */
  dangerText: '#991B1B',
  success: '#059669',
  successSoft: '#ECFDF5',
  successBorder: '#D1FAE5',
  /** Texto sobre successSoft. */
  successText: '#14532D',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
  warningBorder: '#FDE68A',
  /** Texto sobre warningSoft; warningStrong es el mismo tono más vivo, para etiquetas cortas. */
  warningText: '#92400E',
  warningStrong: '#B45309',
  /** Aviso informativo (cliente frecuente). */
  info: '#1D4ED8',
  infoSoft: '#EFF6FF',
  infoBorder: '#DBEAFE',
  infoText: '#1E3A8A',
  /**
   * Puntos de estado de pago (calendario y filtros): más vivos que success y danger. El saldo va
   * en rojo, no en naranja: el naranja se confundía con el color de la app.
   */
  dotPaid: '#10B981',
  dotOwing: '#EF4444',
  /** Etiqueta de cantidad de pasajeros en un día pasado del calendario. */
  pastCount: '#DAD8CF',
  pastCountText: '#3D3D42',
};

/**
 * Colores fijos por medio de pago en Caja (no el del perfil: tienen que verse sobre la tarjeta
 * oscura y distinguirse entre sí aunque el vendedor elija cualquier color). `bar`: tramo de la
 * barra; `soft`: fondo de la etiqueta en la lista de cobros.
 */
export const methodColors = {
  efectivo: { bar: '#FAC638', soft: '#FDF1CF' },
  transferencia: { bar: '#FFFFFF', soft: '#E7E5DD' },
  mercadopago: { bar: '#7DD3FC', soft: '#BAE6FD' },
};

/**
 * Tamaños de letra de la app (fuente del sistema). La imagen del boleto (`ticket-view.tsx`)
 * tiene los suyos y no usa esta escala.
 */
export const fontSizes = {
  /** Siglas dentro de etiquetas muy chicas. */
  micro: 10,
  /** Rótulos en mayúsculas y contadores. */
  caption: 11,
  /** Textos de apoyo y títulos de sección. */
  small: 12,
  /** Etiquetas de campos, ayudas, errores y datos secundarios. */
  label: 13,
  /** Texto corrido. */
  body: 14,
  /** Nombres en listas y texto de botones. */
  bodyLarge: 15,
  /** Lo que se escribe en los campos y títulos de fila. */
  input: 16,
  /** Subtítulos de lista y trayecto del viaje. */
  subtitle: 17,
  /** Títulos de tarjeta y de hoja. */
  title: 18,
  /** Títulos de pantalla e importes destacados. */
  heading: 20,
  /** Mes del calendario. */
  display: 22,
  /** Título de la pantalla Caja. */
  screenTitle: 24,
  /** Total cobrado en Caja. */
  hero: 32,
};

/**
 * Radios de las esquinas. Los círculos (avatar, botón de WhatsApp, puntos) no están acá: su
 * radio es la mitad de su tamaño y va junto a ese tamaño.
 */
export const radii = {
  /** Cuadros chicos: asiento, ícono de fila, etiqueta, aviso dentro de una tarjeta. */
  tile: 10,
  /** Campos, opciones, botón chico y celdas del calendario. */
  field: 12,
  /** Botón normal, buscador y control segmentado. */
  button: 14,
  /** Recuadros dentro de la pantalla que no son tarjeta principal. */
  box: 16,
  /** Resumen del mes y cuadro del logo. */
  panel: 18,
  /** Tarjetas y grupos. */
  card: 20,
  /** Hojas que suben desde abajo. */
  sheet: 24,
  /** Píldoras: filtros, estados y contadores. */
  pill: 999,
};

/** Sombras suaves (RN soporta boxShadow en Android con la nueva arquitectura). */
export const shadows = {
  card: '0px 2px 10px -2px rgba(23, 23, 26, 0.05)',
  soft: '0px 6px 20px -4px rgba(23, 23, 26, 0.08)',
  /** Tarjeta que tiene que separarse del fondo a simple vista (lista del día). */
  raised: '0px 4px 14px -2px rgba(23, 23, 26, 0.10), 0px 1px 3px 0px rgba(23, 23, 26, 0.06)',
  bar: '0px -2px 12px -4px rgba(23, 23, 26, 0.08)',
  /** Botón (+) de la barra inferior. */
  fab: '0px 6px 16px 0px rgba(23, 23, 26, 0.20)',
  /** Opción elegida de un control segmentado (Hoy / Semana / Mes). */
  segment: '0px 1px 3px rgba(0, 0, 0, 0.08)',
  /** Ventana que flota sobre la pantalla (selector de mes). */
  popup: '0px 12px 32px 0px rgba(23, 23, 26, 0.16)',
};

/** Sombra del color del perfil, para el logo de la pantalla de entrada. */
export function accentGlow(accent: string): string {
  return `0px 10px 25px -4px ${alpha(accent, 0.45)}`;
}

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

/** Nombre de cada color, en el mismo orden (se muestra en el Perfil al elegirlo). */
export const BRAND_COLOR_NAMES = [
  'Azul',
  'Azul oscuro',
  'Turquesa',
  'Verde',
  'Rojo',
  'Naranja',
  'Magenta',
  'Violeta',
  'Marrón',
  'Gris',
];

export const DEFAULT_BRAND_COLOR = BRAND_COLORS[0];

/** Nombre del color del perfil ("Azul"); un color que no está en la lista: "Personalizado". */
export function brandColorName(hex: string): string {
  const i = BRAND_COLORS.findIndex((c) => c.toLowerCase() === hex.toLowerCase());
  return i >= 0 ? BRAND_COLOR_NAMES[i] : 'Personalizado';
}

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

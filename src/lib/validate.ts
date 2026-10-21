// Validaciones mínimas de formato. No se consulta nada externo.

/** Saca puntos, espacios y guiones: "30.123.456" -> "30123456" */
export function cleanDni(text: string): string {
  return text.replace(/[.\s-]/g, '').toUpperCase();
}

/**
 * DNI argentino: 7 u 8 dígitos. Para otras nacionalidades se acepta un documento
 * o pasaporte de 5 a 15 letras y números.
 */
export function dniError(text: string, nationality: string): string | null {
  const dni = cleanDni(text);
  if (!dni) return 'Ingresá el DNI';
  const isArgentina = /^argentin/i.test(nationality.trim()) || nationality.trim() === '';
  if (isArgentina) {
    if (!/^\d{7,8}$/.test(dni)) return 'El DNI debe tener 7 u 8 números';
  } else if (!/^[A-Z0-9]{5,15}$/.test(dni)) {
    return 'El documento debe tener entre 5 y 15 letras o números';
  }
  return null;
}

// Letras (con tildes, ñ y ü), espacios, apóstrofo, punto y guion: "D'Angelo", "Gral. Roca", "San José-Norte".
const LETTERS = new RegExp(
  "^[A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u00FF\\s'\\u00B4.\\-]*$",
);

/** Error si el texto tiene números u otros símbolos. Vacío no es error (lo controla "requerido"). */
export function lettersError(text: string): string | null {
  return LETTERS.test(text) ? null : 'Solo se permiten letras (sin números ni símbolos)';
}

/** Asiento: letras y números, con espacio o guion ("12", "12A", "12-B", "Semicama"). */
const SEAT = new RegExp('^[A-Za-z0-9\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u00FF\\s-]*$');

export function seatError(text: string): string | null {
  return SEAT.test(text) ? null : 'Solo letras y números (sin símbolos)';
}

/** Saca todo lo que no sea número o el + inicial. */
export function cleanPhone(text: string): string {
  const trimmed = text.trim();
  const plus = trimmed.startsWith('+') ? '+' : '';
  return plus + trimmed.replace(/\D/g, '');
}

export function phoneError(text: string, required = true): string | null {
  const digits = text.replace(/\D/g, '');
  if (!digits) return required ? 'Ingresá un celular' : null;
  if (digits.length < 8 || digits.length > 15) return 'El celular debe tener entre 8 y 15 números';
  return null;
}

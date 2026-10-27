/**
 * Convierte el celular cargado al formato que usa WhatsApp: código de país + número, solo
 * dígitos. Para Argentina: 549 + característica + número (10 dígitos), sin 0 ni 15.
 *
 * "11 2345-6789" -> "5491123456789"; "0388 15 412-3456" -> "5493884123456";
 * "+595 981 123456" -> "595981123456". Devuelve null si no se puede saber el número completo.
 */
export function whatsAppNumber(phone: string): string | null {
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  // Internacional: "+..." o "00...".
  if (trimmed.startsWith('+') || digits.startsWith('00')) {
    digits = digits.replace(/^00/, '');
    if (digits.startsWith('54')) return argentina(digits.slice(2));
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }

  // Ya escrito con 54 adelante, sin "+".
  if (digits.startsWith('54') && digits.length >= 12) return argentina(digits.slice(2));

  return argentina(digits);
}

/** Número argentino sin el 54 (puede traer 9, 0 o 15) -> "549" + 10 dígitos. */
function argentina(national: string): string | null {
  let n = national.replace(/^9(?=\d{10}$)/, ''); // 9 de celular ya incluido
  n = n.replace(/^0/, '');
  if (n.length === 12) {
    // Característica de 2 a 4 dígitos seguida de "15".
    for (const area of [2, 3, 4]) {
      if (n.slice(area, area + 2) === '15') {
        n = n.slice(0, area) + n.slice(area + 2);
        break;
      }
    }
  }
  // Ninguna característica empieza con 15: "15 2345 6789" no trae la característica.
  return n.length === 10 && !n.startsWith('15') ? `549${n}` : null;
}

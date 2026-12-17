import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as f from '@/lib/format';
import * as v from '@/lib/validate';

describe('formatos', () => {
  it('pesos', () => {
    assert.equal(f.formatMoney(1234567), '$ 1.234.567');
    assert.equal(f.formatMoney(0), '$ 0');
    assert.equal(f.moneyInput('$12500'), '12.500');
    assert.equal(f.parseMoney(f.moneyInput('$12500a')), null);
    assert.equal(f.moneyInput('1.2345', '1.234'), '12.345');
    assert.equal(f.moneyInput('12.34', '12.345'), '1.234');
    assert.equal(f.moneyInput('1.23', '1.234'), '123');
    assert.equal(f.parseMoney('12.500'), 12500);
    assert.equal(f.parseMoney(''), null);
  });

  it('no convierte centavos ni signos en pesos', () => {
    assert.equal(f.moneyInput('$ 45.000,00'), '45.000');
    assert.equal(f.parseMoney('45000,00'), 45000);
    for (const v of ['-100', '45.000,50', '1.25', '99,99', '9007199254740992']) {
      assert.equal(f.parseMoney(f.moneyInput(v)), null, v);
    }
  });

  it('fechas', () => {
    assert.equal(f.formatDate('2026-10-21'), '21/10/2026');
    assert.equal(f.formatDateLong('2026-10-21'), 'miércoles 21 de octubre de 2026');
    assert.equal(f.formatDateShort('2026-10-21'), 'Mié 21/10');
    assert.equal(f.formatDateCompact('2026-10-21'), 'Mié 21/10/2026');
    assert.equal(f.formatDateCompact('2027-01-03'), 'Dom 03/01/2027');
    assert.equal(f.toIsoDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
    // Fecha local de un momento, venga como Date o como texto ISO con hora.
    const moment = new Date(2026, 0, 5, 23, 59);
    assert.equal(f.formatDateOf(moment), '05/01/2026');
    assert.equal(f.formatDateOf(moment.toISOString()), '05/01/2026');
  });

  it('celular para mostrar', () => {
    assert.equal(f.formatPhone('1161060670'), '11 6106-0670');
    assert.equal(f.formatPhone('3514123456'), '351 412-3456');
    assert.equal(f.formatPhone('2214123456'), '221 412-3456');
    // Característica de 4 cifras: número local de 6.
    assert.equal(f.formatPhone('2966123456'), '2966 12-3456');
    assert.equal(f.formatPhone('3757123456'), '3757 12-3456');
    // No es un número argentino completo: queda como se cargó.
    assert.equal(f.formatPhone('1561060670'), '1561060670');
    assert.equal(f.formatPhone('0351412345'), '0351412345');
    assert.equal(f.formatPhone('12345678'), '12345678');
    assert.equal(f.formatPhone(''), '');
    // Extranjeros: con "+" o con su propio largo, sin tocar.
    assert.equal(f.formatPhone('+5491161060670'), '+5491161060670');
    assert.equal(f.formatPhone('+595981123456'), '+595981123456');
    assert.equal(f.formatPhone('+59171234567'), '+59171234567');
    assert.equal(f.formatPhone('0981123456'), '0981123456'); // Paraguay sin código
    assert.equal(f.formatPhone('71234567'), '71234567'); // Bolivia sin código
    assert.equal(f.formatPhone('912345678'), '912345678'); // Chile sin código
  });

  it('número de boleto y búsqueda sin tildes', () => {
    assert.equal(f.formatTicketNumber(7), 'N° 0007');
    assert.equal(f.padTicketNumber(12), '0012');
    assert.equal(f.padTicketNumber(12345), '12345');
    assert.equal(f.normalize('  Pérez MUÑOZ '), 'perez munoz');
  });

  it('singular y plural', () => {
    assert.equal(f.plural(1, 'viaje', 'viajes'), '1 viaje');
    assert.equal(f.plural(0, 'viaje', 'viajes'), '0 viajes');
    assert.equal(f.plural(3, 'pasajero', 'pasajeros'), '3 pasajeros');
  });
});

describe('validaciones', () => {
  it('documento: 5 a 15 letras o números, acepta puntos', () => {
    assert.equal(v.dniError('30.123.456'), null);
    assert.equal(v.dniError('1234567'), null);
    assert.notEqual(v.dniError('123'), null);
    assert.notEqual(v.dniError(''), null);
  });

  it('documento: la misma regla para DNI, cédulas y pasaportes de cualquier país', () => {
    assert.equal(v.dniError('AB12345'), null);
    assert.equal(v.dniError('ab 123-456'), null);
    assert.equal(v.dniError('123456'), null); // cédula de 6 cifras
    assert.equal(v.dniError('12345'), null);
    assert.equal(v.dniError('123456789012345'), null);
    assert.notEqual(v.dniError('AB1'), null);
    assert.notEqual(v.dniError('1234'), null);
    assert.notEqual(v.dniError('1234567890123456'), null);
    assert.notEqual(v.dniError('AB#12345'), null);
  });

  it('celular: 8 a 15 números, opcional en el boleto', () => {
    assert.equal(v.phoneError('11 2345-6789'), null);
    assert.equal(v.phoneError('', false), null);
    assert.notEqual(v.phoneError(''), null);
    assert.notEqual(v.phoneError('1234'), null);
    assert.equal(v.cleanPhone('+54 9 11 2345-6789'), '+5491123456789');
  });

  it('solo letras: apellido, nombre, origen y destino', () => {
    assert.equal(v.lettersError("María José D'Ángelo-Núñez"), null);
    assert.equal(v.lettersError('Gral. Roca'), null);
    assert.equal(v.lettersError(''), null);
    assert.notEqual(v.lettersError('Perez2'), null);
    assert.notEqual(v.lettersError('Juan@'), null);
    assert.notEqual(v.lettersError('9 de Julio'), null);
  });

  it('asiento: letras y números, sin símbolos', () => {
    for (const ok of ['', '12', '12A', '12-B', 'Semicama', 'Cama 3']) {
      assert.equal(v.seatError(ok), null, ok);
    }
    for (const bad of ['12#', '@', '1/2']) assert.notEqual(v.seatError(bad), null, bad);
  });
});

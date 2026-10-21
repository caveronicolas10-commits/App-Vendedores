# Mis Pasajeros — Reglas y decisiones

Referencia de lo acordado. Si una regla cambia, se actualiza acá en el mismo cambio de código.
El plan general (etapas, alcance) está en `contextplan.md`.

## Plataforma y datos

- App solo Android, todo local: sin internet, sin servidor, sin cuentas.
- Expo SDK 58 + Expo Router + SQLite (`expo-sqlite`). Base: `mispasajeros.db`.
- Paquete Android **`com.mispasajeros.app`**: no se cambia nunca. Cada APK nuevo se instala
  encima del anterior y conserva los datos solo si el paquete y la firma son los mismos.
- La base evoluciona con **migraciones numeradas** (`src/db/schema.ts`, `PRAGMA user_version`).
  Una migración ya publicada en un APK no se modifica: los cambios van en una migración nueva.
- El logo se guarda dentro de la base (como imagen PNG codificada), para que el respaldo sea un
  solo archivo.

## Perfil

- Se completa en el primer arranque; sin perfil solo se ve la pantalla de bienvenida.
- Obligatorios: nombre del negocio, nombre del vendedor, celular, título del documento
  (por defecto "Boleto"). Opcionales: alias de cobro, logo, texto final.
- Color principal a elegir entre 10 colores fijos; también tiñe la app.
- Es editable desde Ajustes. Al reenviar un boleto se dibuja con el perfil **actual**.

## Boleto

- **Número**: correlativo desde 1, sale de un contador propio (`meta.next_ticket_number`).
  Nunca se reutiliza, aunque el boleto se borre.
- El boleto guarda una **copia** de los datos del pasajero tal como se escribieron. Editar la
  ficha del cliente no cambia boletos ya emitidos.
- Cada boleto se escribe completo: **no hay autocompletado** desde la ficha del cliente.
- Se comparte como **imagen PNG** (botón "Enviar boleto"). El PDF se quitó a pedido.
- La imagen lleva un marco gris opaco: WhatsApp convierte las transparencias en negro.
- Muestra total, pagado y saldo; con saldo 0 aparece el sello **PAGADO**.

### Campos y validaciones

| Campo | Obligatorio | Regla |
|---|---|---|
| Apellido, Nombre | Sí | Solo letras (tildes, ñ, espacio, `'`, `.`, `-`). Sin números ni símbolos. |
| DNI | Sí | Se guardan sin puntos. Nacionalidad argentina (o vacía): 7 u 8 números. Otra nacionalidad: 5 a 15 letras o números. |
| Contacto (celular) | No | Si se carga: 8 a 15 números. |
| Nacionalidad | No | Texto libre, sugerida "Argentina". |
| Sexo | Sí | Femenino / Masculino / X. |
| Fecha y hora de salida | Sí | Selector nativo; hora en formato 24 h. |
| Empresa | Sí | Texto libre. |
| Origen, Destino | Sí | Solo letras, igual que Apellido. Decisión: localidades como "9 de Julio" se escriben sin números. |
| Asiento | No | Letras y números, con espacio o guion ("12", "12A", "Semicama"). Si está vacío no aparece en el boleto. |
| Precio | Sí | Pesos enteros, mayor a 0. |
| Observaciones | No | Texto libre. |

Las reglas de formato se marcan en rojo mientras se escribe y no dejan guardar.

### Aviso de DNI repetido

| Situación | Aviso | ¿Frena? |
|---|---|---|
| Mismo DNI, mismo nombre, otra fecha (cliente que vuelve) | Celeste: "Cliente frecuente: …" | No |
| Mismo DNI con otro nombre | Naranja: "registrado a nombre de …" | Sí: "Revisar" / "Emitir igual" |
| Mismo DNI y misma fecha de salida | Naranja: "Ya tiene un boleto para ese día …" | Sí: "Revisar" / "Emitir igual" |

- Los nombres se comparan sin mayúsculas, tildes ni espacios de más; "Juan" y "Juan Carlos"
  (mismo apellido) cuentan como la misma persona.
- Al editar, solo se revisa lo que cambió: el cliente si cambió el DNI; el mismo día si cambió
  el DNI o la fecha.
- Si se emite igual, la ficha del cliente se actualiza con los datos del boleto nuevo.

## Pagos

- Saldo = precio − suma de pagos, en pesos.
- Cada pago: monto, fecha y medio (efectivo, transferencia, Mercado Pago).
- Al emitir: un pago opcional ("Pagado ahora", con atajo "Pagó el total").
- Al editar: lista de pagos para agregar, corregir y borrar (con confirmación). Los cambios se
  aplican al tocar "Guardar cambios".
- Un pago no puede superar el saldo pendiente; el precio no puede quedar debajo de lo pagado.

## Clientes

- La ficha se crea sola al emitir un boleto y se identifica por DNI (uno por DNI).
- Cada boleto nuevo con ese DNI actualiza la ficha con los últimos datos escritos.
- La ficha es editable (incluye notas privadas que no salen en el boleto) y lista sus boletos.

## Búsqueda

- Un solo campo: apellido (parcial, sin tildes), DNI (desde 1 número, parcial) o fecha de
  salida (`25/10` cualquier año, `25/10/2026` exacta).
- Sin texto: últimos emitidos primero.

## Calidad

- `npm run check` corre typecheck, lint y las pruebas automáticas (`tests/`). Se corre antes de
  cada APK y de cada versión guardada.

# Mis Pasajeros — Reglas y decisiones

Referencia de lo acordado. Si una regla cambia, se actualiza acá en el mismo cambio de código.
El plan general (etapas, alcance) está en `contextplan.md`.

## Plataforma y datos

- App solo Android, todo local: funciona sin internet, sin servidor y sin cuentas propias. Lo
  único que usa internet es el respaldo opcional en Google Drive, con la cuenta de Google del
  vendedor (ver "Respaldo y recuperación").
- Expo SDK 58 + Expo Router + SQLite (`expo-sqlite`). Base: `mispasajeros.db`.
- Paquete Android **`com.mispasajeros.app`**: no se cambia nunca. Cada APK nuevo se instala
  encima del anterior y conserva los datos solo si el paquete y la firma son los mismos.
- La base evoluciona con **migraciones numeradas** (`src/db/schema.ts`, `PRAGMA user_version`).
  Una migración ya publicada en un APK no se modifica: los cambios van en una migración nueva.
- La migración 3 agrega índices para consultar cobros por fecha, pagos por boleto, clientes
  por apellido y nombre, y boletos anulados. Las filas y las columnas permanecen iguales.
  Los respaldos anteriores se pueden importar. Un APK que solo conoce la versión 2 de la
  base rechaza los respaldos generados con la versión 3.
- El logo se guarda dentro de la base (como imagen PNG codificada), para que el respaldo sea un
  solo archivo.

## Diseño y navegación

- **Rediseño "Destino" (2026-11, pedido del usuario)**, a partir del diseño armado con Claude:
  fondo cálido claro `#F5F4EF`, tarjetas blancas sin borde, textos casi negros `#17171A`,
  tarjetas oscuras para resúmenes (mes, caja, encabezado de viaje), títulos de sección en
  mayúsculas con un punto del color del perfil. Paleta en `src/lib/theme.ts`. Reemplaza el
  estilo "MisPasajes" (azul marino `#0F2942`).
- **Los valores de diseño viven en `src/lib/theme.ts`**: colores (`colors`, `methodColors`),
  tamaños de letra (`fontSizes`), radios (`radii`) y sombras (`shadows`). Las pantallas no
  escriben colores ni tamaños de letra sueltos. Única excepción, a propósito: la imagen del
  boleto (`ticket-view.tsx`), que es blanco y negro y tiene su propia paleta. Tipografía: la
  del sistema (la Plus Jakarta Sans de la maqueta no se instaló).
- Las hojas que suben desde abajo (recordatorio de respaldo, pago, respaldos de Drive) son
  una sola pieza, `src/components/bottom-sheet.tsx`.
- **Tamaños de pantalla.** Las medidas son en puntos de Android (dp), así que el diseño
  mantiene sus proporciones en teléfonos chicos y grandes; los anchos se reparten (no hay
  anchos fijos de pantalla). Donde un texto puede no entrar (pantalla angosta o letra grande
  del sistema) la regla es **no cortar el dato**: los importes de Caja, el mes del calendario y
  la fecha y la hora del formulario achican la letra hasta entrar en un renglón; el nombre del
  pasajero y el trayecto del viaje pasan a dos renglones. La fecha de salida del formulario se
  muestra corta ("Mié 21/10/2026"). En las celdas del calendario la letra del sistema agranda
  hasta 1,3 veces como máximo (son siete por fila) y la celda crece en alto.
- **El color del perfil tiñe toda la app** (botones, calendario, +, filtros); por defecto
  `#0066FF`, el azul del diseño. El resto de la paleta es fija (`src/lib/theme.ts`).
- **Ícono de la app** (desde la 1.0.2, imagen de referencia del usuario): asiento con círculo y
  check, blanco sobre negro `#121212`. El mismo dibujo es el ícono de las notificaciones y el de
  la pantalla de carga (sobre su azul `#1E6FD9`). Sin cuadrado redondeado propio: la forma la
  pone Android. Los archivos de `assets/images` se armaron con un script de Python a partir de
  la referencia (el script no está en el repositorio).
- Encabezado del calendario **como el diseño** (decisión del usuario, 2026-11): "Salidas" + mes
  y año grandes (tocarlo abre el selector de mes), botón "Hoy" junto a "Salidas" si se ve otro
  mes (al lado de las flechas le sacaba lugar al nombre del mes), flechas y
  **engranaje → Ajustes**. Sin logo, lupa ni menú ⋮: **Clientes** y **Todos los boletos**
  (búsqueda) pasaron a Ajustes → Pasajeros; el Perfil se abre desde Ajustes.
- Barra inferior: **Calendario · (+) Emitir · Caja** (decisión del usuario, 2026-11; antes
  Clientes). El (+) es redondo, del color del perfil, con su nombre debajo.
- Pantalla principal = **calendario mensual** (lunes a domingo). Cada día con pasajeros muestra
  una etiqueta con la **cantidad de pasajeros** (con ícono de persona, para no confundirla con
  el número del día) y puntos: verde = hay pasajeros pagados, **rojo** = hay saldos por cobrar.
  Días pasados en gris (punto rojo si quedó saldo). Hoy lleva un **borde del color del perfil**.
  Debajo: referencias y un resumen del mes (días con viajes, pasajeros, días con saldo). Se
  cambia de mes con las flechas, deslizando o tocando el nombre del mes.
- **Caja** (pestaña): lo cobrado **hoy / esta semana (desde el lunes) / este mes (desde el
  día 1)** por medio de pago (efectivo, transferencia, Mercado Pago), por fecha del pago; lo que
  falta cobrar de las salidas de hoy en adelante; y la lista de cobros (tocar uno abre el
  boleto). Los pagos de boletos anulados no cuentan. Solo lee datos: no cambia la base.
- **"Saldo" siempre en rojo** (puntos del calendario, filtro "Con saldo", fila y tarjeta del
  pasajero, "Queda debiendo" al emitir):
  el naranja se confundía con el color de la app (pedido del usuario, 2026-10-28).
- Celulares argentinos de 10 números se muestran agrupados según la característica
  (`11 6106-0670`, `351 412-3456`, `2966 12-3456`); se guardan solo con números. Los
  **extranjeros** (cargados con "+" y código de país, o con otro largo) y lo que no empieza como
  una característica argentina (11, 2 o 3) se muestran tal como se cargaron (pedido del
  usuario, 2026-10-28).
- Tocar un día abre la **lista de pasajeros del día** (rediseño 2026-11): encabezado con la
  fecha ("Hoy", "Mañana"…) y flechas al día con pasajeros anterior y siguiente; búsqueda
  (nombre, DNI o N° de boleto); filtros Todos / Cobrados / Con saldo con contador. Cada viaje
  (hora, origen y destino) va en un bloque con **encabezado oscuro** (hora, trayecto, empresa,
  cantidad): las filas ya no muestran trayecto ni salida, por eso vuelve el encabezado de viaje
  que se había sacado el 2026-10-28. Una fila por pasajero: asiento, "Apellido, Nombre", DNI,
  estado de pago y botón de WhatsApp. "Cobrado" va en verde y el **saldo pendiente en rojo**
  ("Debe $ …"; con seña, debajo dice "Seña $ …"), para no confundirlo con el color de la app.
  Un día vacío ofrece "Emitir boleto para este día" con la fecha ya cargada.
- Botón **"Lista del día"** (ícono de copiar, fijo al pie de la lista del día): copia a todos
  los que viajan ese día (sin anulados, sin importar búsqueda ni filtro), una línea por
  pasajero, `APELLIDO NOMBRE DNI` en mayúsculas, sin separar por viaje. Reemplaza la
  exportación a CSV que estaba planeada (pedido del usuario, 2026-10-28).
- El dato opcional del boleto se sigue llamando **"Asiento"** (no "Categoría").

- **Emitir / editar boleto** (rediseño 2026-11): secciones en el orden del diseño, **Viaje**
  (fecha y hora, origen y destino, empresa y asiento) · **Pasajero** · **Pago** ·
  Observaciones, con campos de a dos por fila. Mismos campos y validaciones que antes (sin
  Nacionalidad, que ya se había quitado; el campo "Contacto (celular)" ahora dice
  "Celular"). El pie muestra "Queda debiendo $ …" (o "Pago completo") mientras se carga,
  junto al botón.

## WhatsApp

- El botón **WhatsApp** abre el chat del pasajero (su celular del boleto) **con la imagen del
  boleto adjunta**. Usa `react-native-share` (nativo): funciona en el APK, **no en Expo Go**.
- Si no se puede (Expo Go, sin celular cargado, número incompleto, sin WhatsApp instalado), abre
  el menú de compartir para elegir el contacto a mano.
- El celular se convierte al formato de WhatsApp (`src/lib/phone.ts`): Argentina → 549 +
  característica + número, sacando 0 y 15. Con "+" se respeta el código de país.
- En el detalle del boleto hay además **Compartir** (menú de Android, para cualquier contacto).

## Perfil

- Se completa en el primer arranque; sin perfil solo se ve la pantalla de bienvenida.
- Obligatorios: nombre del negocio, nombre del vendedor, celular, título del documento
  (por defecto "Boleto"). Opcionales: alias de cobro, logo, subtítulo (por defecto "Servicio
  de transporte"), recorridos, texto final (por defecto sobre el equipaje).
- Subtítulo y recorridos se agregaron con la **migración 2** (columnas `tagline`, `routes`).
- Color de la app a elegir entre 10 colores fijos (el primero, `#0066FF`, es el del diseño).
  El boleto no lo usa: sale en blanco y negro.
- Es editable desde Ajustes. Al reenviar un boleto se dibuja con el perfil **actual**.

## Boleto

- **Número**: correlativo desde 1, sale de un contador propio (`meta.next_ticket_number`).
  Nunca se reutiliza, aunque el boleto se borre.
- El boleto guarda una **copia** de los datos del pasajero tal como se escribieron. Editar la
  ficha del cliente no cambia boletos ya emitidos.
- Cada boleto se escribe completo: **no hay autocompletado** desde la ficha del cliente.
- Se envía como **imagen PNG** (ver "WhatsApp"). El PDF se quitó a pedido.
- La imagen lleva un marco gris opaco: WhatsApp convierte las transparencias en negro.
- **Diseño talonario** (referencia del usuario, 2026-10-27): apaisado (560 dp de ancho), en
  **blanco y negro**, valores en letra de máquina sobre líneas punteadas.
  - Encabezado: círculo con el logo (o las iniciales del negocio), nombre del negocio, subtítulo,
    "TEL:" con el celular del perfil y "BOLETO N° 0012" (título del documento + número).
  - Línea de recorridos del perfil.
  - Campos: apellido y nombre, DNI, fecha de viaje, hora, origen, destino, empresa, asiento
    (si hay), seña (= pagado), saldo, precio unitario y total (**unitario = total**: un pasaje
    por boleto), observaciones (si hay).
  - Sello verde **PAGADO** con saldo 0. Firmas "pasajero" y del negocio. Texto final entre
    comillas al pie.
  - **Sin QR** y **sin fecha de regreso** (decisión del usuario).
  - No salen en la imagen (se siguen guardando): contacto, sexo, alias de cobro.

### Campos y validaciones

| Campo | Obligatorio | Regla |
|---|---|---|
| Apellido, Nombre | Sí | Solo letras (tildes, ñ, espacio, `'`, `.`, `-`). Sin números ni símbolos. |
| DNI | Sí | Se guarda sin puntos. **5 a 15 letras o números**, la misma regla para cualquier documento (DNI, cédula, pasaporte). |
| Celular | No | Si se carga: 8 a 15 números. |
| Sexo | Sí | Femenino / Masculino / X. |
| Fecha y hora de salida | Sí | Selector nativo; hora en formato 24 h. |
| Empresa | Sí | Texto libre. |
| Origen, Destino | Sí | Solo letras, igual que Apellido. Decisión: localidades como "9 de Julio" se escriben sin números. |
| Asiento | No | Letras y números, con espacio o guion ("12", "12A", "Semicama"). Si está vacío no aparece en el boleto. |
| Precio | Sí | Pesos enteros, mayor a 0. |
| Observaciones | No | Texto libre. |

Las reglas de formato se marcan en rojo mientras se escribe y no dejan guardar.

**Sin campo Nacionalidad** (decisión del usuario, 2026-11-13): se quitó del formulario de boleto
y de la ficha del cliente. Antes decidía la regla del DNI (argentino: 7 u 8 números; otra
nacionalidad: 5 a 15 letras o números); ahora hay una sola regla para todos. Consecuencias:
- Ya no se avisa si a un DNI argentino le falta o le sobra un número (uno de 6 cifras pasa).
- El campo DNI abre el teclado de letras (antes, numérico con nacionalidad argentina).
- Las columnas `nationality` de `tickets` y `clients` siguen en la base (migración 1, ya
  publicada) sin uso: lo cargado con versiones anteriores se conserva y viaja en el respaldo,
  pero no se muestra ni se edita.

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
- Los precios y pagos son pesos enteros positivos. Al pegar `45.000,00` se toma `45.000`.
  Los importes negativos, con centavos distintos de cero o formato inválido deben corregirse.
- Cada pago: monto, fecha y medio (efectivo, transferencia, Mercado Pago).
- Al emitir: un pago opcional ("Pagado ahora", con atajo "Pagó el total").
- Al editar: lista de pagos para agregar, corregir y borrar (con confirmación). Los cambios se
  aplican al tocar "Guardar cambios".
- Un pago no puede superar el saldo pendiente; el precio no puede quedar debajo de lo pagado.

## Clientes

- La ficha se crea sola al emitir un boleto y se identifica por DNI (uno por DNI).
- Cada boleto nuevo con ese DNI actualiza la ficha con los últimos datos escritos.
- Al editar un boleto, solo se actualizan en la ficha los datos del pasajero que se corrigieron
  expresamente, siempre que el DNI de la ficha siga coincidiendo. Cobrar o cambiar el asiento
  conserva los datos actuales de la ficha. Cambiar el DNI del boleto lo vincula al nuevo DNI.
- La ficha es editable (incluye notas privadas que no salen en el boleto) y lista sus boletos.

## Búsqueda

- "Todos los boletos" (Ajustes): apellido parcial sin tildes, documento parcial con letras o
  números, o fecha de salida (`25/10` cualquier año, `25/10/2026` exacta).
  Sin texto: últimos emitidos primero.
- Clientes y Todos los boletos cargan de a 60 resultados. «Ver más» permite continuar
  hasta el final. El signo + en el contador de clientes indica que quedan más resultados.
  Si falla una página se puede reintentar sin perder los resultados ya cargados.
- Lista del día: filtro local por nombre o apellido, DNI o número de boleto (`#12`, `0012`).

## Papelera

- **Anular** (botón rojo al pie del detalle del boleto, con confirmación) manda el boleto con
  sus pagos a la papelera (`tickets.voided_at`). Deja de aparecer en calendario, lista del día,
  búsqueda, ficha del cliente y avisos de DNI.
- La papelera está en **Ajustes → Papelera** (con contador) y muestra los días que le quedan a
  cada boleto (naranja; rojo con 3 días o menos). Cada uno se puede **restaurar** con sus pagos.
- A los **30 días** de anulado se borra definitivamente con sus pagos. Se revisa cada vez que se
  abre la app (`purgeExpiredTrash` en el arranque de la base).
- El número del boleto borrado **nunca se reutiliza**.
- Un boleto anulado se puede abrir (desde la papelera) pero no editar ni enviar; muestra un aviso
  y el botón "Restaurar boleto".
- No hay "vaciar papelera" ni borrado manual: solo el automático de los 30 días.

## Respaldo y recuperación

- **Ajustes → Respaldo.** "Hacer respaldo ahora" guarda todo en un archivo JSON **sin
  contraseña** (`respaldo-mis-pasajeros-AAAA-MM-DD.json`) y abre el menú de compartir
  (WhatsApp, mail, Drive…). Incluye perfil (con logo), clientes, boletos (también los de la
  papelera), pagos y el contador de numeración. Todas las tablas se leen en la misma transacción.
  Al regresar del menú, el vendedor confirma si guardó o envió el archivo. Solo al confirmarlo
  se actualiza la fecha del último respaldo manual.
- "Restaurar desde un archivo" abre el selector de archivos (acepta cualquier tipo: el contenido
  se valida). Antes de restaurar muestra: negocio, **fecha y hora** del respaldo, **pasajeros y
  viajes**, clientes y boletos en la papelera, que se **reemplaza todo**, y **cuántos boletos de
  este teléfono no están en el respaldo y se perderían** (comparados por número).
  También se indican los boletos con cambios y los pagos actuales sin equivalente en el respaldo
  por número de boleto, fecha, monto y medio. Se muestran hasta diez números afectados.
  El monto indicado suma los pagos actuales afectados, no la diferencia entre ambos totales.
- Restaurar es **todo o nada** (una transacción): si el archivo falla a mitad, el teléfono queda
  como estaba.
- Al restaurar se conserva el mayor de los contadores del teléfono y del archivo, como mínimo
  uno más que el último número del respaldo. Esto puede dejar saltos si se cambia de negocio en
  el mismo teléfono. Un teléfono nuevo no puede deducir números emitidos después de la copia.
- Archivos rechazados con mensaje: no son de la app, están dañados o incompletos (sin perfil), o
  son de una versión más nueva de la app.
- Compatibilidad: un respaldo de una versión **anterior** de la base se restaura (las columnas
  nuevas quedan con su valor por defecto). Por eso las migraciones nuevas deben agregar
  columnas con valor por defecto; si alguna transforma datos, hay que adaptar `restoreBackup`.
- El archivo **no** incluye la configuración de este teléfono (cuenta de Drive, frecuencia,
  fechas de respaldo, recordatorio): de `meta` solo viaja `next_ticket_number`
  (`DATA_META_KEYS` en `src/db/settings.ts`). Restaurar no la pisa.

### Respaldo automático en Google Drive (decidido el 2026-10-27; el plan lo dejaba para v2)

- Opcional. En Ajustes → Respaldo: "Conectar Google Drive" (elige cuenta y acepta el permiso
  `drive.file`: la app solo ve sus propios archivos). La configuración de Google Cloud la hace
  una vez el dueño del proyecto (`docs/GOOGLE_DRIVE.md`); el vendedor solo conecta su cuenta.
- Cada vendedor respalda en **su propio Drive**, con su cuenta. El dueño del proyecto no ve sus
  datos. Conviene que cada vendedor use una cuenta distinta (con la misma cuenta compartirían
  la carpeta y los últimos 10).
- La app de Google está publicada **"En producción"**: entra cualquier cuenta. Google exige una
  página principal y una política de privacidad públicas: están en `web/` y publicadas en
  GitHub Pages (`caveronicolas10-commits.github.io/mis-pasajeros-web`). Si la app empieza a
  guardar o compartir otros datos, hay que actualizar la política.
- Al conectar se sube el primer respaldo enseguida.
- **Frecuencia elegida por el vendedor: cada 1, 3 o 7 días** (por defecto 1). Se sube **al
  abrir la app o volver a ella** cuando corresponde (días de calendario: "cada 1 día" = la
  primera apertura de cada día). No se usan tareas en segundo plano (Android las posterga).
- Carpeta **"Mis Pasajeros"** en el Drive del vendedor; se guardan **los últimos 10**.
- Sin internet o con error: no molesta, guarda el error (se muestra en la pantalla de
  Respaldo) y reintenta en la próxima apertura.
- "Subir ahora", "Restaurar de Drive" (lista con fecha/hora; misma confirmación que el
  archivo) y "Desconectar" (no borra lo que ya está en Drive).
- Usa `react-native-nitro-google-signin` (nativo): funciona en el APK y en la build de
  desarrollo, **no en Expo Go** (ahí la sección lo explica). El plugin de la librería no se
  usa: solo agrega datos de iOS.

### Recordatorio de respaldo

- Si pasaron **7 días sin ningún respaldo** (archivo o Drive), al abrir la app aparece una
  pantalla con "Hacer respaldo ahora" y "Recordarme mañana".
- Si nunca hubo respaldo, los 7 días se cuentan desde la primera vez que se abrió la app.
- **"Recordarme mañana" lo oculta hasta el día siguiente**; después vuelve a aparecer al abrir
  hasta que se haga un respaldo (decisión del usuario).
- "Hacer respaldo ahora": con Drive conectado sube a Drive; si no se puede, guarda el archivo
  y abre el menú de compartir.

## Avisos (notificaciones del teléfono)

Decidido con el usuario el 2026-10-28. En **Ajustes → Avisos**.

- **Resumen del día**: a la hora elegida, cada día que viaja alguien. Ej.: "Hoy viajan 2
  pasajeros — 1 viaje · $ 35.000 por cobrar (1 pasajero)" o "… · todos pagaron".
- **Saldos de mañana**: a la hora elegida, la noche anterior, solo si alguien que viaja debe.
  Ej.: "Mañana: 3 pasajeros con saldo — $ 105.000 por cobrar".
- Cada aviso se prende o apaga y **la hora la elige el vendedor**. Por defecto encendidos:
  resumen 08:00, saldos 21:00. Es configuración del teléfono: **no viaja en el respaldo**.
- Tocar un aviso abre la **lista de pasajeros de ese día**.
- Sin internet ni tareas en segundo plano: se programan los de los **próximos 14 días** cada vez
  que se abre la app, se vuelve a ella o se la deja, con los datos de ese momento. Si no se abre
  la app en 14 días, dejan de llegar.
- El permiso de notificaciones se pide **una sola vez** al abrir la app; si se rechaza, la
  pantalla Avisos ofrece pedirlo de nuevo o abrir los ajustes del teléfono.
- Llegan a la hora aproximada (Android puede demorarlos unos minutos): no se pide el permiso de
  "alarmas exactas", que Play Store reserva para apps de alarma.
- Usa `expo-notifications` (nativo): hace falta una build nueva; en una build vieja la pantalla
  lo explica y la app sigue funcionando.

## Calidad

- `npm run check` corre typecheck, lint y las pruebas automáticas (`tests/`). Se corre antes de
  cada APK y de cada versión guardada.

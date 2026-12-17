# Progreso — Mis Pasajeros

Bitácora del trabajo: qué se hizo, cómo se probó y qué sigue. Se actualiza con cada feature,
prueba o decisión, para poder retomar en otra sesión sin perder contexto.

- Plan general: `contextplan.md` (en `OneDrive\Escritorio\MisPasajes`, fuera del repo).
- Reglas de negocio acordadas: [docs/DECISIONES.md](docs/DECISIONES.md).
- Instrucciones de trabajo para Claude: [CLAUDE.md](CLAUDE.md).

---

## Segunda revisión en `fix/integridad-ventas` (2026-12-16)

- Migración 3 de índices para Caja, calendario, clientes y papelera. Se conservan los datos
  y las dos migraciones ya publicadas. La app actualizada lee respaldos anteriores. Antes
  de actualizar, conservar una copia de la versión 2 para poder volver a un APK anterior.
- Clientes y Todos los boletos comparten la búsqueda en páginas de 60, con pausa de 180 ms
  al escribir, reintento y descarte de respuestas tardías. La consulta del calendario cuenta
  los saldos una sola vez. Caja y calendario vuelven a consultar al regresar a la app.
- Manejo de errores de carga en perfil, listas y detalles. Un fallo de Caja ya no parece
  un total de cero. La validación del DNI al guardar sigue siendo obligatoria.
- Prueba local en SQLite de Node con datos ficticios (100.000 boletos, 150.000 pagos y
  20.000 clientes, mediana de 15 lecturas). Consulta de cobros de hoy de 13,38 a 0,73 ms,
  calendario de 11,83 a 4,06 ms y primeros 300 clientes de 74,81 a 2,40 ms.
- `npm run check` pasó con 136 pruebas. Exportación de Android correcta. Falta medir en
  teléfono y probar el regreso desde segundo plano y el botón «Ver más» en listas largas.
  Sin APK nueva.

## Correcciones en `fix/integridad-ventas` (2026-12-16)

- Respaldo consistente durante una venta, validación previa a la restauración y aviso de
  cobros afectados. El contador de esta instalación ya no retrocede al recuperar una copia.
  El respaldo manual se registra después de la confirmación del vendedor.
- Al editar un boleto se conservan los datos de la ficha que no se corrigieron expresamente.
  Se controlan los importes en el formulario y al escribir, y se bloquea el doble envío
  durante la consulta del DNI. Búsqueda de documentos alfanuméricos en las tres listas.
- `npm run check` pasó con 128 pruebas. Incluye una venta intercalada en el respaldo con dos
  conexiones SQLite y recuperación de ambas copias. Exportación local de Android correcta.
- Pendiente en Android con datos de prueba: cancelar y confirmar el envío manual, restaurar
  desde archivo y Drive, pegar importes y tocar dos veces Emitir. Sin APK nueva ni cambios de
  migraciones, identificador de Android o versión.

## Estado anterior (2026-11-14)

**Al 2026-11-14:** rediseño "Destino" y limpieza **unidos a `main`** y **subidos a
GitHub** (pedido del usuario). Revisado cómo se adapta a pantallas angostas y a la letra
grande del sistema, con seis ajustes (feature 22). **APK v1.0.3 compilado** (build
23865d1b, versionCode 6). **Nada de esto está probado en el celular todavía.**

**Al 2026-11-13:** APK **v1.0.2** compilado y en prueba con un vendedor. Código en GitHub.
**Auditoría y limpieza previa al rediseño visual** hecha en la rama `limpieza-base`: primero
lo de riesgo bajo y después las decisiones del usuario una por una (incluye **quitar el campo
Nacionalidad**, que es un cambio de regla). Todavía **sin unir a `main`**, sin subir a GitHub
y sin probar en el celular. Detalle y pendientes en "Auditoría y
limpieza previa al rediseño", más abajo.
**Rediseño "Destino" aplicado** en la rama `rediseno` (sale de `limpieza-base`; unida a
`main` el 2026-11-14): paleta nueva, barra Calendario · (+) Emitir · Caja, pantalla
Caja, lista del día por viaje, formulario reordenado, y los valores de diseño centralizados
en `src/lib/theme.ts`. `npm run check` con 116 pruebas y `expo export` de Android sin
errores. **Sin probar en el celular.** Detalle en la feature 22.

**Al 2026-10-28:** **Etapa 1 (Base) completa. Features 1–18 implementadas, con pruebas automáticas (107) y
probadas por el usuario en la build de desarrollo** (rediseño, talonario, WhatsApp directo,
animaciones, papelera, respaldo por archivo, Drive con respaldo automático diario). Sin probar
en el celular: ficha de clientes (8) y recordatorio de 7 días (18). APK v1.0.0 compilado (con
el diseño anterior y la base en versión 1). Google Cloud configurado y **publicado "En
producción"**. Nuevo: **Avisos (19)**, con pruebas automáticas y probado en el celular (build
de desarrollo 8ba47ac7). **APK v1.0.1 compilado** (build 0bdaef19, versionCode 3, con los 10
parches de Expo), **instalado encima del 1.0.0 y probado por el usuario (2026-10-28): todo
OK** 📱 (datos conservados, permiso de avisos, Drive con la firma de producción, avisos).

**Respuestas del usuario (2026-10-27):** aplicar primero los parches de Expo y después lanzar
la build de desarrollo. Parches aplicados (`npx expo install --fix`: expo 58.0.20,
expo-file-system 58.0.12, expo-font 58.0.10, expo-router 58.0.27, expo-sqlite 58.0.14);
`expo-doctor` 20/20 y `npm run check` sin fallas.

**Parches de Expo (2026-10-28), pedido del usuario:** aplicados los 10 nuevos con
`npx expo install --fix` (expo 58.0.21, expo-dev-client 58.0.17, expo-file-system 58.0.13,
expo-font 58.0.11, expo-image-manipulator 58.0.16, expo-linking 58.0.15, expo-router 58.0.28,
expo-sharing 58.0.21, expo-splash-screen 58.0.12, expo-system-ui 58.0.7). React Native sigue en
0.88.0. `expo-doctor` 20/20 y `npm run check` 105/105. Son parches con código nativo: la build
de desarrollo 8ba47ac7 no los tiene (el APK v1.0.1 sí los va a llevar).

### Próximos pasos

1. [x] Pruebas del usuario en la **build de desarrollo** (2026-10-28), todas OK 📱:
   animaciones, emitir boleto, anular, restaurar de Drive, boleto talonario (imagen), WhatsApp
   directo, calendario, lista del día, papelera (restaurar), respaldo por archivo,
   validaciones, pagos y DNI repetido. Único cambio pedido: saldo pendiente en rojo en la
   tarjeta (hecho). Siguiente: con el OK del usuario, compilar el APK v1.0.1.
2. [x] (2026-10-28, OK del usuario) Compilar APK **v1.0.1** e instalarlo **encima** del v1.0.0 (sin desinstalar): verifica a
   la vez que se conservan los datos (incluye la **migración 2**) y que el botón WhatsApp abre
   el chat del pasajero con la imagen (eso no funciona en Expo Go).
   - Antes: el usuario instala el v1.0.0 y carga perfil + 2–3 boletos (seña, pagado, sin pago).
2b. [x] Ajustes de diseño pedidos tras ver capturas (2026-10-28), hechos y vistos por el
   usuario en el celular ("se ven bien"): puntos de pago de **hoy** visibles debajo del círculo (antes un punto
   blanco), **saldo en rojo** también en el calendario (puntos y leyenda) y en el filtro "Con
   saldo", texto de Ajustes → Respaldo "En Google Drive o en un archivo", etiquetas de la
   tarjeta más oscuras, celular agrupado en Clientes y ficha (`formatPhone`, con prueba).
   Después (2026-10-28, pedido del usuario): tarjeta del pasajero con **borde gris visible
   (#D5DEE8) y sombra más marcada** (`shadows.raised`) porque se confundía con el fondo; el
   fondo no cambia. Visto por el usuario: "se ve bien". También se sacó el **encabezado de
   viaje** ("Buenos Aires → Jujuy · 16:00 h (1)") de la lista del día, porque la tarjeta ya
   muestra esa info; los del mismo viaje siguen juntos. Visto por el usuario: "se ve bien".
   Propuestos y no pedidos: calendario más compacto con resumen de hoy, sacar "Próximamente:
   Avisos", sacar el rojo de los colores de la app, totales del día en la lista.
   - Si el celular no conecta al servidor ("Host unreachable"): celular y PC en distinta
     Wi-Fi. La IP de la PC cambia según la red (usar la que muestra `npx expo start`).
3. [x] Etapa 2 (Control): el usuario cambió el CSV por el botón **"Lista del día"** que
   copia los pasajeros del día (feature 20, 2026-10-28). Ya hechos: pagos, calendario, lista
   del día, papelera (16), respaldo por archivo (17), Drive + recordatorio (18).
4. [x] (Incluido en el paso 1) papelera (16) y respaldo por archivo (17).
5. [x] **Google Drive (18)**: el usuario configura Google Cloud siguiendo
   `docs/GOOGLE_DRIVE.md`. Hecho: proyecto `Mis Pasajeros`, cliente web (ID ya en `app.json`,
   `extra.googleWebClientId`), Drive API habilitada, información de marca y permiso
   `drive.file`, cliente Android `Mis Pasajeros (APK)` (`com.mispasajeros.app` + SHA-1 de
   Expo), cliente Android `Mis Pasajeros (dev)` (`com.mispasajeros.app.dev` + su SHA-1) y app
   publicada (paso 7). Google Cloud completo. Probado en la build de desarrollo (ver feature
   18), incluido el automático al abrir otro día, y después en el APK v1.0.1 con la firma de
   producción (2026-10-28, ver "Estado actual").
6. [x] Build de desarrollo compilada (ver tabla "Builds") e instalada en el celular; se usa
   con `$env:APP_VARIANT = 'development'; npx expo start` (sin `--go`).
7. [x] **App de Google publicada "En producción"** (2026-10-27). Google pedía **página
   principal** y **política de privacidad** públicas: Claude las redactó (`web/index.html`,
   `web/privacidad.html`) y el usuario las publicó en GitHub Pages, repo público
   `caveronicolas10-commits/mis-pasajeros-web`. Dominio autorizado
   `caveronicolas10-commits.github.io`. Ya entra cualquier cuenta de Google, sin anotarla.
8. [ ] Juntar lo que reporte el vendedor que prueba el APK 1.0.2.
9. [ ] Limpieza previa al rediseño: unida a `main` junto con el rediseño. Falta subir
   `web/privacidad.html` al repo `mis-pasajeros-web`.
10. [ ] Rediseño "Destino" (feature 22): unido a `main` (2026-11-14, pedido del usuario) y
    **APK v1.0.3 compilado**. Falta: instalar el APK **encima** del 1.0.2 y probarlo
    (lista en la feature 22; mirar sobre todo cómo se ve en el teléfono). `main` ya está
    subida a GitHub (2026-11-14).

---

## Cómo retomar

| Qué | Cómo |
|---|---|
| Código | `C:\dev\MisPasajeros` (fuera de OneDrive a propósito: `node_modules` rompe la sincronización). |
| Probar en el celular | `npm start` → escanear el QR con **Expo Go 58.0.5** (si cambia la IP de la PC hay que volver a escanear). La de Play Store estaba atrasada: el APK oficial está en https://github.com/expo/expo-go-releases/releases (`Expo-Go-58.0.5.apk`). Celular y PC en la misma Wi-Fi. |
| Verificar | `npm run check` (typecheck + lint + 116 pruebas). Tiene que dar 0 fallas antes de guardar o compilar. |
| Compilar APK | `npx eas-cli@latest build -p android --profile production` (15–30 min en la nube gratuita). |
| Cuenta Expo | `carp1713` (entra con Google → en la terminal `npx eas-cli@latest login --device`). Proyecto: https://expo.dev/accounts/carp1713/projects/mis-pasajeros |
| Git | Rama `main`, autor local `carp1713`. Remoto `origin`: https://github.com/caveronicolas10-commits/App-Vendedores. Punto de vuelta anterior a la limpieza: etiqueta local `pre-limpieza-2026-11-13`. `main` tiene la limpieza y el rediseño y está subida a GitHub (2026-11-14); las ramas locales `limpieza-base` y `rediseno` quedaron adentro de `main` y se pueden borrar. |

**Cuidado:**
- No cambiar `android.package` (`com.mispasajeros.app`) ni la firma: los APK nuevos dejarían de
  instalarse encima y se perderían los datos.
- No editar migraciones ya publicadas en `src/db/schema.ts` (la 1 ya está en el APK v1.0.0):
  agregar una nueva.
- PowerShell 5.1 rompe tildes al reescribir archivos con `Get-Content`/`Set-Content`.

---

## Entorno y versiones

| Pieza | Versión / dato |
|---|---|
| Expo SDK | 58 (React Native 0.88, React 19.3, Expo Router 58) |
| Node / npm | 24.16 / 11.13 |
| Base de datos | `expo-sqlite`, archivo `mispasajeros.db`, `PRAGMA user_version = 2` (dos migraciones) |
| Librerías principales | expo-sqlite, expo-router, react-native-view-shot (PNG), expo-sharing, expo-image-picker, expo-image-manipulator (logo), @react-native-community/datetimepicker, expo-file-system, react-native-share (WhatsApp directo, solo APK), expo-build-properties |
| Pruebas | Runner nativo de Node (`node --test`) con `node:sqlite` en memoria (`tests/sqlite.ts` imita la API de expo-sqlite) |

---

## Builds (APK)

| Fecha | Versión | versionCode | Build | Resultado | Notas |
|---|---|---|---|---|---|
| 2026-11-14 | 1.0.3 | 6 | [23865d1b](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/23865d1b-f22c-45c5-9359-bbe606017059) | ✅ Compilado | APK de producción (commit c285f7d): limpieza (sin Nacionalidad), rediseño "Destino" con Caja y ajustes para pantallas angostas. Misma firma: se instala encima del 1.0.2. Sin migración nueva. Instalación en el celular: pendiente. |
| 2026-10-21 | 1.0.0 | 2 | [80517061](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/80517061-354a-48fe-ad7f-04b8b37c3b0f) | ✅ Compilado | Primera build. Firma (keystore) generada en la nube de Expo, guardada en la cuenta. versionCode lo incrementa EAS solo (`appVersionSource: remote`). Instalación en el celular: pendiente de confirmar. |
| 2026-10-27 | 1.0.0 (dev) | — | [57afd0f2](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/57afd0f2-8318-4156-955c-4377907b9af8) | ✅ Compilado | Build de desarrollo (`com.mispasajeros.app.dev`, "Mis Pasajeros (dev)") con los parches de Expo. Keystore propio generado en EAS. Para probar Drive y WhatsApp directo. |
| 2026-10-28 | 1.0.2 | 5 | [cb5dfafe](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/cb5dfafe-3984-42fd-a915-058ae09f7ecf) | ✅ Compilado | APK de producción (commit 8ae3eb3): botón "Lista del día", tarjeta con más contraste, lista sin encabezado de viaje, arreglos de respaldo y celulares, ícono nuevo. La build anterior 4eee3647 (versionCode 4, ícono viejo) se canceló. |
| 2026-10-28 | 1.0.1 (dev) | — | [0f470e61](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/0f470e61-6371-4f52-ad5a-b1425c782dac) | ✅ Compilado | Build de desarrollo con `expo-clipboard` (botón "Lista del día", feature 20) y los 10 parches de Expo. Incluye los cambios sin commitear. |
| 2026-10-28 | 1.0.1 | 3 | [0bdaef19](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/0bdaef19-942d-49f2-99e0-1c9cf4255bce) | ✅ Compilado | APK de producción (commit 3542e83): rediseño, WhatsApp directo, Drive con respaldo automático, avisos, ajustes de diseño y los 10 parches de Expo. Se instala encima del 1.0.0. |
| 2026-10-28 | 1.0.0 (dev) | — | [8ba47ac7](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/8ba47ac7-e3ec-48ff-bd94-963daf1f5fad) | ✅ Compilado | Build de desarrollo con `expo-notifications` (Avisos, feature 19). Incluye los cambios sin commitear (EAS sube el directorio de trabajo). Sin los 10 parches nuevos de Expo. |

---

## Features — Etapa 1

Leyenda: ✅ hecho y probado · 🧪 prueba automática (`tests/`) · 📱 probado por el usuario en el
celular · ⏳ pendiente de probar en el celular

### 1. Proyecto y base de datos ✅
- Expo SDK 58 + Expo Router + TypeScript; pantallas en `src/app/`, lógica en `src/db/` y `src/lib/`.
- Tablas: `meta` (contador de boletos), `profile`, `clients`, `tickets`, `payments`. La Etapa 2
  ya tiene tablas listas: `payments` y `tickets.voided_at` (papelera).
- Migraciones con `PRAGMA user_version`; se pueden correr varias veces sin romper.
- 🧪 "las migraciones se pueden correr dos veces sin romper".

### 2. Perfil inicial ✅ 📱
- Primer arranque: bienvenida con nombre del negocio, vendedor, celular, alias, logo, color
  (10 fijos), título ("Boleto") y texto final. Editable en Ajustes → Perfil.
- El logo se achica a 360 px y se guarda dentro de la base (viaja con el respaldo).
- 🧪 "el perfil se crea y se edita".
- 📱 Usuario: "Funciona bien" (2026-10-21).

### 3. Emisión de boletos ✅ 📱
- Formulario completo; número correlativo que nunca se reutiliza; pago inicial opcional
  ("Pagado ahora" + medio, atajo "Pagó el total").
- 🧪 numeración 1, 2, 3 y no reutiliza tras borrar; DNI y celular se guardan limpios; asiento
  vacío no se guarda.
- 📱 Usuario: emitir y enviar por WhatsApp funcionan.

### 4. Imagen del boleto y envío ✅ 📱
- Diseño único (`src/components/ticket-view.tsx`) dibujado con el perfil actual; se captura como
  PNG con marco opaco (WhatsApp vuelve negras las transparencias) y se comparte con nombre
  legible (`boleto-0012-perez.png`).
- **PDF eliminado** a pedido del usuario (2026-10-21); se desinstaló `expo-print`.
- 📱 Usuario: envío por WhatsApp funciona. El diseño se rehace más adelante con su referencia.

### 5. Validaciones de campos ✅ 📱
- Apellido, Nombre, Origen y Destino: **solo letras** (tildes, ñ, espacio, `'`, `.`, `-`), en
  rojo mientras se escribe. Decisión: "9 de Julio" no se permite con números.
- Asiento: letras y números ("12", "12A", "Semicama"), sin símbolos.
- DNI: argentino 7–8 números (acepta puntos); extranjero 5–15 letras/números. Celular 8–15.
- 🧪 suite "validaciones" (DNI, extranjero, celular, solo letras, asiento).
- 📱 Usuario (2026-10-28, build de desarrollo): asiento, solo letras y DNI funcionan.

### 6. Listado y búsqueda ✅ 📱
- Un campo: apellido (parcial, sin tildes), DNI (**desde 1 número**, antes pedía 3) o fecha
  (`25/10` o `25/10/2026`). Sin texto: últimos emitidos primero.
- 🧪 suite "búsqueda" (4 pruebas).
- 📱 Usuario: búsqueda por nombre OK; reportó que DNI pedía 3 números → corregido.

### 7. Edición de boleto y pagos ✅ 📱
- Editar conserva número; sección "Precio y pagos" con lista para agregar, corregir (monto,
  medio, fecha) y borrar (con confirmación). Se aplica al "Guardar cambios".
- Un pago no supera el saldo; el precio no queda debajo de lo pagado.
- Origen: el usuario reportó que al editar solo podía cambiar el precio, no corregir lo pagado.
- 🧪 "editar conserva número y pagos", "corregir, agregar y borrar pagos", "al borrar un boleto
  se borran sus pagos".
- 🐛 Las pruebas detectaron que borrar *todos* los pagos no borraba nada (`NOT IN (NULL)` en
  SQL). Corregido.
- 📱 Usuario (2026-10-28, build de desarrollo): agregar, corregir y borrar pagos, y los límites
  de saldo y precio funcionan.

### 8. Ficha de clientes ✅ ⏳
- Se crea sola por DNI al emitir; cada boleto nuevo la actualiza. Editable (con notas
  privadas); muestra sus boletos. Editar la ficha no cambia boletos emitidos.
- Regla del usuario: **sin autocompletado**, cada boleto se escribe completo.
- 🧪 suite "clientes" (una ficha por DNI, edición no toca boletos, DNI de otro cliente).

### 9. Aviso de DNI repetido ✅ 📱
- Origen: el usuario pidió avisar si el DNI ya existe, y luego planteó el caso del cliente que
  vuelve a viajar. Se acordó esta tabla:

  | Caso | Aviso | ¿Frena? |
  |---|---|---|
  | Mismo DNI, mismo nombre, otra fecha | Celeste "Cliente frecuente" | No |
  | Mismo DNI, otro nombre | Naranja, confirmar | Sí |
  | Mismo DNI, misma fecha | Naranja, confirmar | Sí |

- Lógica en `src/lib/dni-check.ts`; al editar solo revisa lo que cambió.
- 🧪 suites "avisos de DNI repetido" (7) y "comparación de nombres" (2).
- 📱 Usuario (2026-10-28, build de desarrollo): los tres avisos funcionan.

---

## Features — Rediseño "MisPasajes" (2026-10-27)

Referencia del usuario: `screen_principal_and_calendar` y `screen_for_day` (capturas + HTML +
`DESIGN.md`). Decisiones (preguntadas al usuario): color del perfil tiñe toda la app; WhatsApp
abre el chat del pasajero con la imagen; el campo sigue llamándose "Asiento"; el encabezado
muestra logo y nombre del negocio.

### 10. Navegación y estilo ✅ 📱
- Barra inferior propia (`src/components/tab-bar.tsx`): Calendario · (+) · Clientes. El (+)
  sobresale de la barra: el contenedor incluye esa franja porque en Android lo que sale del
  contenedor no recibe toques.
- Encabezado propio (`app-header.tsx`): logo/nombre del negocio, lupa → "Todos los boletos",
  menú ⋮ → Todos los boletos / Perfil / Ajustes. Ajustes dejó de ser pestaña.
- Paleta y sombras en `src/lib/theme.ts`; componentes base restilizados (`ui.tsx`); encabezados
  de pantallas en fondo claro con título azul marino.
- 📱 Usuario (2026-10-28, build de desarrollo): encabezado, menú y barra inferior funcionan.

### 11. Calendario (pantalla principal) ✅ 🧪 📱
- `month-calendar.tsx` + `getDaySummaries` (cuenta pasajeros, pagados y con saldo por día).
- Puntos verde/naranja; días pasados en gris (naranja si quedó saldo); hoy en círculo del color
  del perfil; flechas, deslizar o selector de mes/año; botón "Hoy".
- 🧪 "calendario" (3: octubre 2026, febrero 2027, nombres y cambio de año), "resumen por día".

### 12. Lista de pasajeros del día ✅ 🧪 📱
- `src/app/dia/[fecha].tsx`: búsqueda (nombre, DNI, N° boleto), filtros Todos / Cobrados /
  Con saldo con contador, tarjetas `passenger-card.tsx`, separación por viaje si hay más de uno,
  día vacío con "Emitir boleto para este día" (pre-carga la fecha).
- 🧪 "lista del día ordenada por hora y apellido", "viajes del día" (estado de pago, agrupar
  viajes, filtro).
- 📱 Usuario (2026-10-28, build de desarrollo): calendario, lista del día y filtros funcionan.
  Pidió el **saldo pendiente en rojo** en la tarjeta (antes naranja con seña: se confundía con
  el color de la app) → cambiado en `passenger-card.tsx`.

### 13. WhatsApp directo al pasajero ✅ 🧪 📱 (solo APK o build de desarrollo)
- `src/lib/share.ts` + `react-native-share` (plugin con `expo-build-properties` para que
  Android 11+ vea `com.whatsapp` y `com.whatsapp.w4b`). Se carga solo si el módulo nativo existe
  (`TurboModuleRegistry.get('RNShare')`): en Expo Go cae al menú de compartir.
- Desde listas, el boleto se dibuja fuera de pantalla (`use-ticket-sender.tsx`) y se captura cuando
  `TicketView` avisa `onReady` (dibujado + logo cargado).
- Detalle del boleto: botones **Compartir** y **WhatsApp**.
- 🧪 "celular para WhatsApp" (números argentinos con 0/15/+54, extranjeros, incompletos).
  🐛 Las pruebas detectaron que "15 2345 6789" se aceptaba como número válido: corregido.
- 📱 Usuario (2026-10-28, build de desarrollo): abre el chat del pasajero con la imagen
  adjunta, desde el detalle y desde la lista del día.

### 14. Boleto estilo talonario ✅ 🧪 📱
- Referencia del usuario: imagen "CAMILA VIAJES" (formulario impreso). Decisiones: sin QR, sin
  fecha de regreso, precio unitario = total, blanco y negro; se mantienen N° de boleto, empresa
  y asiento, observaciones y sello PAGADO.
- `ticket-view.tsx` reescrito: 560 dp de ancho (en pantalla se achica; la imagen sale
  completa), círculo con logo o iniciales, TEL del perfil, "BOLETO N° 0012", recorridos,
  campos sobre líneas punteadas, firmas y texto final entre comillas.
- Perfil: campos nuevos **Subtítulo** y **Recorridos** → **migración 2** (`tagline`, `routes`).
  "Color principal" pasa a llamarse "Color de la app".
- 🧪 "el perfil se crea y se edita" (con los campos nuevos) y **"actualizar desde la base del
  APK v1.0.0 conserva perfil, boletos y pagos"** (simula el teléfono con la versión 1).
- 📱 Usuario (2026-10-28, build de desarrollo): con Subtítulo y Recorridos, el boleto "se ve
  bien".

### 15. Animaciones ✅ 📱
- Entrada con logo/micro mientras carga el perfil (`intro-overlay.tsx`, mínimo 600 ms) y fundido
  entre Calendario y Clientes con rebote del ícono activo (`tab-bar.tsx`). Detalle en el
  Historial (2026-10-27). 📱 Usuario (2026-10-28, build de desarrollo): funcionan.

### 16. Papelera ✅ 🧪 📱 (Etapa 2)
- Pedido del usuario (2026-10-27). Sin migración: `tickets.voided_at` y el borrado en cascada
  de pagos existían desde la migración 1.
- Detalle del boleto: "Anular boleto" (rojo, con confirmación) → papelera. Un boleto anulado
  muestra aviso con los días que le quedan y "Restaurar boleto"; no se edita ni se envía.
- `src/app/papelera.tsx` (Ajustes → Papelera, con contador): tarjetas con días restantes
  (naranja, rojo con ≤ 3) y botón "Restaurar".
- Borrado automático a los 30 días al abrir la app (`purgeExpiredTrash` en `initDb` del layout
  raíz). Lógica de fechas en `src/lib/trash.ts`.
- 🧪 `tests/trash.test.ts` (7): anulado no aparece en búsqueda/calendario/día/cliente/avisos de
  DNI; orden de la papelera; restaurar con pagos y número; borrado a los 30 días (no antes) con
  sus pagos; no toca activos; número no reutilizado; días restantes.
- 📱 Usuario (2026-10-28, build de desarrollo): anular, pantalla Papelera y restaurar funcionan.

### 17. Respaldo y recuperación por archivo ✅ 🧪 📱 (Etapa 2)
- Pedido del usuario (2026-10-27): "respaldo y recuperación por archivo" con sus pruebas.
  Según el plan: sin contraseña, compartible por WhatsApp o mail; restaurar reemplaza todo con
  confirmación (fecha, pasajeros, viajes) y aviso de datos que se pierden.
- Lógica en `src/db/backup.ts` (crear, validar, resumir, boletos que se perderían, restaurar en
  una transacción); archivos en `src/lib/backup-file.ts` (`File.write` + `expo-sharing`;
  `File.pickFileAsync` acepta cualquier tipo). Pantalla `src/app/respaldo.tsx` (Ajustes →
  Respaldo). Formato: JSON con `app`, `format`, `schema_version`, `created_at` y todas las tablas.
- 🧪 `tests/backup.test.ts` (17): contenido completo (papelera, pagos, logo, contador); resumen
  (pasajeros, viajes, clientes, papelera); nombre del archivo; **ida y vuelta por archivo deja el
  otro teléfono idéntico**; reemplaza todo; la numeración sigue sin repetir (y corrige un
  contador atrasado); restaurado funciona en búsqueda/calendario/papelera/pagos; **archivo dañado
  no toca nada**; respaldo de la base versión 1 (APK v1.0.0); columnas desconocidas; aviso de
  boletos que se pierden; rechazos (no es JSON, otra app, versión más nueva, incompleto, sin
  perfil, fecha inválida).
- No se hizo (no pedido): pantalla de recordatorio cada 7 días ni guardar la fecha del último
  respaldo.
- 📱 Usuario (2026-10-28, build de desarrollo): crear, guardar y restaurar (con aviso del boleto
  que se pierde) funcionan; un archivo que no es respaldo se rechaza sin tocar nada.

### 18. Respaldo automático en Google Drive + recordatorio ✅ 🧪 ⏳
- Pedido del usuario (2026-10-27): respaldo automático a Drive cada X días además del manual
  (opción A). Decisiones: el vendedor elige **1, 3 o 7 días** (por defecto 1); se guardan los
  **últimos 10**; se mantiene el **recordatorio** cada 7 días; "Recordarme mañana" lo oculta
  hasta el día siguiente. El plan dejaba Drive para v2: el usuario decidió hacerlo ahora.
- Archivos: `src/lib/drive.ts` (cliente REST de Drive v3 con `fetch`, permiso `drive.file`),
  `src/lib/drive-backup.ts` (subir, automático al abrir, listar/bajar, recordatorio),
  `src/lib/backup-schedule.ts` (cuándo toca), `src/db/settings.ts` (config del teléfono en
  `meta`, **fuera del respaldo**), `src/lib/google.ts` (inicio de sesión,
  `react-native-nitro-google-signin`, carga solo si existe el módulo nativo),
  `src/components/backup-watcher.tsx` (al abrir/volver a la app + pantalla de recordatorio),
  sección Drive en `src/app/respaldo.tsx`.
- Build de desarrollo: `app.config.ts` (APP_VARIANT=development → paquete
  `com.mispasajeros.app.dev`, nombre "Mis Pasajeros (dev)"), perfil `development` en
  `eas.json`, `expo-dev-client`. El plugin de la librería de Google se quitó de `app.json`:
  sin Firebase solo agrega datos de iOS y exigía un esquema de iOS.
- Riesgo resuelto: la librería de Google declara compatibilidad probada hasta React Native
  0.87 (usamos 0.88); en la build de desarrollo funciona (2026-10-27).
- 🧪 `tests/drive.test.ts` (26) con un Drive falso en memoria (`tests/fake-drive.ts`): días de
  calendario, frecuencias 1/3/7, recordatorio (primera apertura, último respaldo, "mañana",
  fin de mes), carpeta única y recreada si se borra, subir/listar/bajar/borrar, token en cada
  pedido, reintento con 401, errores de red, **quedan los 10 más nuevos**, cuerpo multipart,
  automático al abrir (no conectado, mismo día, cada 3 días), **el archivo subido se restaura
  idéntico en otro teléfono**, sin internet guarda error y reintenta, Drive cuenta para el
  recordatorio, desconectar, **la configuración del teléfono no viaja en el respaldo**.
- Google Cloud configurado (`docs/GOOGLE_DRIVE.md`) y publicado "En producción", con página
  principal y política de privacidad en GitHub Pages (`web/`).
- 📱 Usuario (2026-10-27, build de desarrollo): "Conectar Google Drive" vincula la cuenta y el
  primer respaldo aparece en su Drive. "Subir ahora" crea otro archivo con el boleto nuevo.
  "Restaurar de Drive" (con un boleto fuera del respaldo): confirmación con aviso de pérdida y
  datos restaurados correctamente. "Desconectar" y volver a conectar: sube un respaldo
  enseguida.
- 📱 Usuario (2026-10-28): pasadas las 00:00, al abrir la app (cada 1 día) el respaldo se
  subió solo a Drive.
- ⏳ Falta probar en el celular: el recordatorio de 7 días (solo aparece sin ningún respaldo
  en 7 días).

### 19. Avisos: resumen del día y saldos de mañana ✅ 🧪 📱
- Pedido del usuario (2026-10-28): implementar la sección Avisos (antes "Próximamente") con
  notificaciones. Elegidos: **resumen del día** y **saldos de mañana**, con **hora elegida por
  el vendedor** (no se eligieron: aviso antes de cada salida, respaldo como notificación).
- `src/lib/avisos.ts` (qué programar, puro), `src/lib/notifications.ts` (`expo-notifications`,
  canal "Avisos", permiso, reprogramar, toque), `src/components/avisos-watcher.tsx` (al abrir,
  volver y dejar la app; tocar → lista del día), `src/app/avisos.tsx` (Ajustes → Avisos),
  config en `meta` (`aviso_resumen`, `aviso_saldos`, `aviso_permission_asked`), consulta
  `listTicketsBetween`. Plugin `expo-notifications` en `app.json` (ícono monocromo, azul).
- 🧪 `tests/avisos.test.ts` (11): textos del resumen (con saldo y todos pagos, singular), saldos
  la noche anterior y solo si alguien debe, lo pasado no se programa, ventana de 14 días y
  orden, id fijo por tipo y día, apagados, reprogramar de a una (y que un error no trabe las
  siguientes), resumen desde la base (viajes, saldos, sin anulados), configuración por
  defecto/cambio/apagado y que no viaja en el respaldo.
- 📱 Probado por el usuario en la build de desarrollo 8ba47ac7 (2026-10-28): los avisos
  llegaron bien. Revisión con agentes (2026-10-28, tras bab7da7): `npm run check` y
  `expo-doctor` OK (solo los 10 parches), sin regresiones en datos ni rutas.
- Arreglos pedidos por el usuario tras la revisión (2026-10-28), probados con Metro sobre la
  build 8ba47ac7 (los avisos llegan; ver abajo):
  1. **Avisos duplicados**: dos reprogramaciones juntas (p. ej. al aceptar el permiso) dejaban
     cada aviso dos veces. Ahora van de a una (`oneAtATime`) y cada aviso tiene id fijo
     (`resumen-<día>`, `saldos-<día>`), así uno repetido reemplaza al anterior.
  2. **Switch que rebotaba**: la pantalla muestra el cambio enseguida y después confirma con lo
     guardado.
  3. **Aviso tocado**: se borra el "último tocado" también con la app abierta (no se vuelve a
     abrir si Android recrea la app) y no se apila la misma lista si ya está abierta.
  4. **Error al reprogramar desde la pantalla**: se atrapa y la pantalla vuelve a mostrar lo
     que quedó guardado.
  Prueba del usuario con Metro (2026-10-28): llegan los dos avisos; el resumen llegó ~4 min
  tarde. Diagnóstico (registro temporal, ya sacado): se programan bien, a la hora justa; la
  demora es de Android, porque sin el permiso de "alarmas exactas" `expo-notifications` usa
  una alarma inexacta (es lo decidido en DECISIONES). Una prueba anterior en la que "no llegó
  el resumen" tenía la hora del resumen ya pasada. **Decisión del usuario: dejarlo con hora
  aproximada** (sin permiso de alarmas exactas).
  Arreglados después, a pedido del usuario (2026-10-28), ⏳ sin probar en el celular:
  restaurar ahora reprograma los avisos al momento; un contador dañado en el archivo (no
  entero) se ignora y la numeración sigue sin repetir (prueba en `backup.test.ts`);
  `formatPhone` agrupa según la característica (lista de las de 3 cifras; las demás de 4:
  `2966 12-3456`) y deja como se cargaron los extranjeros y lo que no empieza con 11, 2 o 3
  (pruebas con Paraguay, Bolivia, Chile, "+", 0 y 15). Sin arreglar (no pedido): celda de hoy
  un poco más alta en pantallas bajas. Es nativo: en builds sin el módulo la pantalla dice que llega con la próxima
  actualización. `expo install` trajo `expo-notifications` 58.1.7. Los 10 parches nuevos de
  Expo se aplicaron después (ver Estado actual).

### 20. Botón "Lista del día" (copiar) ✅ 🧪 📱
- Pedido del usuario (2026-10-28): **en lugar del CSV** de la Etapa 2, un botón "Lista del
  día" con ícono de copiar en la lista de pasajeros del día, que copia a todos los que viajan
  ese día, una línea por pasajero: `APELLIDO NOMBRE DNI`, todo en mayúsculas, sin barras ni
  separar por viaje (respuestas del usuario). Copia siempre el día completo, sin importar la
  búsqueda o el filtro; sin anulados; en el orden de la lista (hora, viaje, apellido).
- `dayListText` en `src/lib/trips.ts`, `copyText` en `src/lib/clipboard.ts` (`expo-clipboard`
  58.0.4; en una build sin el módulo abre el menú de compartir con el texto), botón en
  `src/app/dia/[fecha].tsx` (dice "Lista copiada" 2 segundos). Sin cambios en la base.
- 🧪 `tests/agenda.test.ts`: formato, mayúsculas con tildes, espacios de más, documento
  extranjero, lista vacía.
- 📱 Probado por el usuario en la build de desarrollo 0f470e61 (2026-10-28): funciona. Es
  nativo: para los vendedores hace falta el **APK 1.0.2**.

### Prueba con un vendedor (desde 2026-10-28)
- Decisión del usuario: GitHub queda para después. El APK 1.0.2 se le da a **un vendedor para
  probarlo una semana**. Claude armó el texto con cómo instalarla y usarla (en el chat).
- ⏳ Juntar lo que reporte el vendedor y anotarlo acá.

### Repositorio en GitHub (2026-11-13)
- El código se subió a https://github.com/caveronicolas10-commits/App-Vendedores (rama `main`)
  para poder trabajar desde otra PC. En la PC nueva: `git clone` + `npm install`.
- No se suben `node_modules/`, `.expo/`, `android/`/`ios/` ni claves (`*.jks`, `*.p12`, etc.,
  ver `.gitignore`). La clave de firma del APK la guarda EAS en la nube, no el repo.

### 21. Ícono nuevo de la app ✅ ⏳
- Pedido del usuario (2026-10-28), con una imagen de referencia: asiento con círculo y check.
  Respuestas: fondo **negro** (`#121212`), también en la **pantalla de carga** (dibujo nuevo
  sobre el azul de siempre), y que vaya **en el APK 1.0.2** (se canceló la build 4eee3647, que
  tenía el ícono viejo).
- Se sacó el dibujo de la referencia con Python (PIL), sin el cuadrado redondeado ni la sombra
  (la forma la pone Android), y se regeneraron `icon.png`, `android-icon-foreground.png`,
  `android-icon-background.png`, `android-icon-monochrome.png` (también ícono de las
  notificaciones) y `splash-icon.png`; `adaptiveIcon.backgroundColor` a `#121212`.
- ⏳ Es nativo: se ve recién con el APK 1.0.2.

### Auditoría y limpieza previa al rediseño (2026-11-13) 🧪 ⏳
- Pedido del usuario: auditar y ordenar la base antes de aplicar un rediseño visual, **sin
  cambiar apariencia, comportamiento ni reglas de negocio**. Punto de vuelta: etiqueta local
  `pre-limpieza-2026-11-13` (commit `fc154f1`): `git reset --hard pre-limpieza-2026-11-13`.
- Informe entregado en el chat (mapa, 37 hallazgos con evidencia y riesgo, ambigüedades). Con el
  OK del usuario se aplicó **solo lo de riesgo bajo**, en la rama **`limpieza-base`** (sin unir
  a `main`, sin subir a GitHub), un commit por tipo:
  1. **Sin usar:** `avisosAvailable()`, prop `showSearch` de `AppHeader`, modo `'share'` de
     `useTicketSender`, `export` de más en constantes, `assets/images/favicon.png`, alias
     `@/assets` de `tsconfig.json`, línea `example` de `.gitignore`.
  2. **Duplicados:** en `src/lib/format.ts` quedaron `plural`, `padTicketNumber`,
     `formatDateOf`, `DAY_MS` y el separador de miles; `Info` y `SectionTitle` en
     `components/ui.tsx`; `FooterBar` (barra inferior fija) en `components/form-screen.tsx`;
     `SEX_OPTIONS` en `db/types.ts`; `tripKey` en `lib/trips.ts`; un solo mapeo del permiso en
     `lib/notifications.ts`.
  3. **Claridad:** condición redundante en `payment-list` (entonces `payment-editor`), orden de `db/settings.ts`, color
     repetido en `ajustes`, orden de imports, `View` común en `intro-overlay`.
  4. **Documentación:** comentarios viejos (logo PNG, fondo de la pantalla de carga),
     redacción de `docs/DECISIONES.md` (sin cambiar reglas), README, versión 1.0.2 en
     `package.json`, y esta bitácora (pasos en orden, feature 15 con título, 20 antes de 21).
- No se pudo: que la carga inicial del perfil llame a `reload` (`profile-context.tsx`). El
  linter no deja cambiar estado directo desde un efecto; quedó como estaba, con un comentario.
- 🧪 Verificado: `npm run check` (typecheck, lint, 108 pruebas; se sumó una de formato),
  ningún símbolo sin usar (`tsc --noUnusedLocals`), `npx expo config` **idéntica** a la de
  antes de la limpieza, y `npx expo export --platform android` empaqueta sin errores.
- ⏳ Sin probar en el celular. Los valores de estilo no cambiaron (se movieron tal cual), pero
  conviene abrir la rama en la build de desarrollo antes de unirla.
- **Decisiones del usuario (2026-11-13), una por una, y lo que se hizo** (un commit cada una,
  en la misma rama):
  1. **iPhone: nunca.** Borrados `assets/expo.icon/` y el bloque `ios` de `app.json`.
  2. **Vista previa web: no se usa.** Desinstaladas `react-dom` y `react-native-web`, fuera
     `extra.router.asyncRoutes.web` y borrado `.claude/launch.json` (apuntaba al puerto 3000).
     🧪 El paquete de Android de `expo export` salió idéntico (mismo hash).
  3. **Plugin `expo-build-properties` suelto: quitado** de `app.json`. El paquete sigue (lo usa
     el plugin de `react-native-share`). 🧪 `expo config --type introspect`: manifiesto, gradle,
     colores, estilos y textos de Android idénticos.
  4. **Funciones de las pantallas en inglés:** 13 funciones locales (`anular` → `confirmVoid`,
     `copiar` → `copyList`, `conectar` → `connect`…), dos estilos y los valores del filtro de la
     lista del día. Textos, rutas y comentarios siguen en español.
  5. **Archivos renombrados:** `payment-editor.tsx` → `payment-list.tsx` y `ticket-sender.tsx`
     → `use-ticket-sender.tsx`. `profile-context.tsx` se queda en `lib/`.
  6. **Prettier: se deja como está** (`.prettierrc` sin instalar Prettier en el proyecto).
  7. **`web/`:** la fuente es este repo (ya lo decía `docs/GOOGLE_DRIVE.md`); las dos páginas
     quedan separadas, cada una con su CSS.
  8. **Política de privacidad actualizada** (`web/privacidad.html`): permiso de notificaciones y
     fecha nueva. ⏳ **Falta publicarla:** el usuario la sube al repo `mis-pasajeros-web`.
  9. **Campo Nacionalidad: quitado** (el usuario lo pidió al revisar la regla "¿es argentino?").
     Es un **cambio de regla**, no de limpieza: ver `docs/DECISIONES.md`. El documento se valida
     igual para todos (5 a 15 letras o números); el DNI ya no abre el teclado numérico; las
     columnas `nationality` quedan en la base sin uso y lo cargado antes se conserva (prueba
     nueva en `tests/db.test.ts`). La política de privacidad sigue nombrando la nacionalidad:
     el APK 1.0.2 todavía la pide y lo ya cargado sigue guardado. ⏳ Sin probar en el celular.
  - No se toca (riesgo alto): `react-native-gesture-handler`, `react-native-reanimated` y
    `react-native-worklets` (nativas, opcionales de `expo-router`).
  - Para el rediseño, sin tocar ahora: hoja modal inferior hecha 3 veces con valores distintos,
    tarjeta base repetida en 4 lugares, carga al enfocar con y sin bandera de cancelación,
    fixtures de pruebas repetidos, y 20 colores escritos fuera de `src/lib/theme.ts`.
- 🧪 Después de todo: `npm run check` con 109 pruebas, `expo-doctor` 19/20 (lo único que marca
  son 15 parches nuevos de Expo sin aplicar, que no se tocaron).
- ⏳ Para probar en el celular debería servir la build de desarrollo actual (0f470e61): no
  cambió nada nativo de Android (las dependencias quitadas son solo de web y la configuración
  nativa generada es idéntica). Si no abre, compilar una build de desarrollo nueva.
- **Fase 6** (resumen para el rediseño): entregada, es la sección que sigue.

### Preparación para el rediseño (2026-11-13, listado previo al rediseño)
- **Esta lista describe la app antes del rediseño "Destino".** Lo que se resolvió y lo que
  quedó está en la feature 22, más abajo.
- **Dónde vive cada cosa**
  - Pantallas, `src/app/` (14 rutas; títulos del encabezado en `src/app/_layout.tsx`):
    `(tabs)/index` calendario · `(tabs)/clientes` · `dia/[fecha]` lista del día · `boletos`
    búsqueda · `boleto/nuevo` · `boleto/[id]` detalle · `boleto/editar/[id]` · `cliente/[id]`
    ficha · `perfil` · `ajustes` · `papelera` · `respaldo` · `avisos` · `bienvenida`.
  - Piezas base, `src/components/ui.tsx`: `Section`, `SectionTitle`, `Field`, `DateField`,
    `TimeField`, `Chips`, `FilterChip`, `Button`, `SearchBox`, `InfoRow`, `Info`, `Empty`,
    `CountPill`. `form-screen.tsx`: `FormScreen` y `FooterBar`.
  - Navegación: `app-header.tsx` (encabezado con menú) y `tab-bar.tsx` (barra inferior y +).
  - Con diseño propio: `month-calendar.tsx`, `passenger-card.tsx`, `intro-overlay.tsx`,
    `ticket-form.tsx`, `payment-list.tsx`, `profile-form.tsx`, y el recordatorio de respaldo
    dentro de `backup-watcher.tsx`.
  - Imagen del boleto: `ticket-view.tsx` (blanco y negro, paleta propia a propósito; no sigue
    el tema de la app).
  - Estilos: los valores compartidos están en `src/lib/theme.ts` (`colors`, `shadows`,
    `BRAND_COLORS`, `tint`, `alpha`); el color de acento sale de `useProfile().accent`; el resto
    es un `StyleSheet` al pie de cada archivo.
- **Colores fuera de `theme.ts`** (16 distintos en 26 lugares, sin contar el boleto):
  - `#FFFFFF` ×10: texto e ícono sobre color (hoy igual a `colors.card`; falta un nombre propio).
  - Aviso informativo azul, solo en `ui.tsx`: `#1D4ED8`, `#1E3A8A`, `#EFF6FF`, `#DBEAFE`.
  - Texto sobre fondos de aviso: `#92400E` ×2 (naranja) y `#991B1B` (rojo).
  - Calendario: puntos `#10B981` y `#EF4444` (no son `colors.success` ni `colors.danger`) y
    `#475569` para el número del día.
  - `#D5DEE8` (borde de la tarjeta del pasajero); `#F7F8FA` y `#FAFBFC` (casi `colors.soft`).
  - Fondo de modales: `rgba(15, 41, 66, 0.4)` ×3 y `rgba(0,0,0,0.45)` ×1. Sombras armadas en
    línea con el color de acento en 4 archivos, y una sombra suelta en el selector de mes.
  - Fuera del código: `app.json` (`#1E6FD9` pantalla de carga, `#0066FF` notificaciones,
    `#121212` ícono) y `web/` (`#5B6B7C` y `#F4F7FB` no coinciden con los de la app).
- **Tipografía:** fuente del sistema en toda la app (`monospace` solo en los valores del
  boleto). 10 tamaños: 13 (23 usos), 15 (17), 14 (13), 16 (11), 12 (7), 11, 18 y 20 (4 cada
  uno), 17 y 19 (1 cada uno). Pesos: 700 (35), 600 (14), 800 (12), 500 (8). No hay escala
  con nombres. Diferencias a resolver: etiqueta de campo 13 en `ui.tsx` y 14 en
  `profile-form.tsx`; los enlaces "Pagó el total" y "Paga todo el saldo" tienen estilos distintos.
- **Espaciados y formas:** separaciones más usadas 12, 16, 10, 8, 14 (después 4, 6, 2, 24, 18);
  margen de pantalla 16; entre tarjetas 12 (10 en Clientes). Radios: 12 (campos y botones), 16
  (tarjetas), 24 (calendario, barras y hojas), 999 (píldoras), más 10, 14, 18, 20 y 28 sueltos.
  Alto de botón y de campo 52 (botón chico 40). Íconos Ionicons de 22, 18 y 20.
- **Piezas repetidas que conviene unificar al rediseñar:** hoja modal inferior (3 versiones:
  `backup-watcher`, `payment-list`, `respaldo`; radio 24 o 18), tarjeta base (4: `ui.tsx`,
  `clientes`, `papelera`, `passenger-card`), encabezado "nombre + #número" (2, con grises
  distintos), contador de Ajustes frente a `CountPill`, y los separadores de lista.

### 22. Rediseño "Destino" (2026-11-13) ✅ 🧪 ⏳
- Pedido del usuario: aplicar el diseño "Destino", que entregó como parche ya armado
  (`rediseno.patch`, `APLICAR.md` y los archivos, en `OneDrive\Escritorio\rediseno-mispasajeros`,
  fuera del repo). El parche estaba hecho sobre `main`, sin la limpieza: se trajo a la rama
  **`rediseno`** (sale de `limpieza-base`) y los 8 choques se resolvieron **conservando la
  limpieza** (confirmado por el usuario: "Sí, seguí").
- **No es solo apariencia** (lo trae el diseño y el usuario lo confirmó): pantalla **Caja**
  nueva, **Clientes** y **Todos los boletos** pasan a Ajustes → Pasajeros, se borra el
  encabezado con logo, lupa y menú ⋮ (`app-header.tsx`), y la lista del día suma flechas al
  día con pasajeros anterior y siguiente. Reglas en `docs/DECISIONES.md` → "Diseño y
  navegación". **Sin cambios en la base** (sin migración), ni en `app.json`, ni dependencias.
- Lo que el diseño de muestra traía distinto de lo acordado se dejó como estaba: saldo en
  rojo, filtros Todos / Cobrados / Con saldo, DNI obligatorio, papelera sin borrar ni vaciar a
  mano, color del perfil como acento, Respaldo y Avisos en sus pantallas.
- **Qué cambió, por archivo**
  - `src/lib/theme.ts`: paleta nueva (fondo cálido `#F5F4EF`, textos `#17171A`, tarjetas
    oscuras) y nombres de los 10 colores del perfil (`brandColorName`).
  - `src/components/ui.tsx`: secciones con título en mayúsculas y punto del color del perfil,
    campos con fondo claro, opciones con borde oscuro al elegir, filtros con punto y contador,
    `FieldRow` / `FieldCell` (dos campos por fila).
  - `tab-bar.tsx` y `(tabs)/_layout.tsx`: barra **Calendario · (+) Emitir · Caja**.
  - `(tabs)/index.tsx` y `month-calendar.tsx`: encabezado "Salidas" con mes grande, Hoy,
    flechas y engranaje → Ajustes; cantidad de pasajeros por día; resumen del mes.
  - `(tabs)/caja.tsx`, `db/caja.ts`, `lib/caja.ts` (nuevos): cobrado Hoy / Semana / Mes por
    medio de pago, por cobrar en próximas salidas y lista de cobros. Solo lectura.
  - `dia/[fecha].tsx` y `findAdjacentTripDate` en `db/tickets.ts`: encabezado propio con la
    fecha, un bloque por viaje, WhatsApp por fila, "Lista del día" fijo abajo.
  - `ticket-form.tsx` y `form-screen.tsx`: orden Viaje · Pasajero · Pago · Observaciones y
    "Queda debiendo $ …" en el pie.
  - `profile-form.tsx`, `ajustes.tsx`, `papelera.tsx`: restilizados. `clientes.tsx` dejó de ser
    pestaña (ahora `src/app/clientes.tsx`).
- **Diferencias con el parche tal como llegó** (por la limpieza):
  - **Sin Nacionalidad**: el parche la traía de vuelta en el formulario y en las pruebas nuevas.
    Se dejó quitada; "Celular" queda solo en su fila.
  - Se mantienen `payment-list`, `use-ticket-sender`, las funciones en inglés (`copyList`, filtro
    `all` / `paid` / `owing`), `formatDateOf`, y `SectionTitle` (ahora también lleva el punto de
    color, así la ficha del cliente queda igual al resto).
- **Centralización en `src/lib/theme.ts`** (pedida para el rediseño), después del parche:
  - **Colores:** no queda ninguno escrito fuera del tema (27 lugares). Nombres nuevos:
    `onColor`, `onDarkSoft`, `darkTrack`, `body`, `sectionTitle`, `backdrop`, `dangerText`,
    `successText`, `warningText`, `warningStrong`, `info*`, `dotPaid`, `dotOwing`, `pastCount*`
    y `methodColors` (medios de pago en Caja). Sombras nuevas: `segment`, `popup` y
    `accentGlow()`.
  - **Tamaños de letra:** escala `fontSizes` (13 tamaños con nombre); ninguna pantalla escribe
    el número.
  - **Radios:** escala `radii` (`tile`, `field`, `button`, `box`, `panel`, `card`, `sheet`,
    `pill`). Quedan como número los círculos (su radio es la mitad de su tamaño) y dos
    etiquetas chicas (6 y 8).
  - **Hoja inferior:** una sola pieza, `src/components/bottom-sheet.tsx`, para el recordatorio
    de respaldo, el pago y los respaldos de Drive.
  - Cambios de apariencia mínimos por unificar: fondo del resumen de pagos (`#F7F8FA` →
    `colors.soft`), fondo oscurecido de la hoja de pagos (igual a las otras), radio de esa hoja
    (18 → 24) y márgenes de las tres hojas (16, 18 y 24 → 20).
- **No se hizo**
  - **Espaciados:** no se armó una escala; siguen como números en cada pantalla (son muchos
    valores sueltos de un solo uso y una escala no los ordenaba mejor).
  - **Tarjeta base:** las 4 tarjetas siguen separadas; el diseño les da forma distinta a cada una.
  - **Tipografía Plus Jakarta Sans**, vista previa del boleto en el Perfil y mapa de butacas:
    estaban en la maqueta y no venían en el parche.
  - El detalle del boleto, la ficha del cliente, Respaldo, Avisos y Bienvenida no se rediseñaron
    una por una: toman la paleta y las piezas nuevas. La imagen del boleto no se tocó.
  - Fuera del código: `app.json` (colores de la pantalla de carga y del ícono) y `web/`.
- **Tamaños de pantalla (2026-11-14, pregunta del usuario).** Revisión leyendo los anchos de
  cada pantalla para teléfonos de 320, 360 y 412 dp y con la letra del sistema agrandada (no
  hay emulador: **no se vio en pantalla**). Las medidas son en dp y los anchos se reparten,
  así que las proporciones se mantienen; lo que no entraba y se corrigió:
  1. **Mes del calendario:** con el botón "Hoy" al lado de las flechas, "Septiembre 2026" se
     cortaba incluso en teléfonos grandes. "Hoy" pasó arriba, junto a "Salidas", y el mes
     achica la letra si hace falta.
  2. **Fecha de salida del formulario:** en media fila la fecha larga ocupaba tres renglones
     al lado de la hora de uno. Ahora se muestra corta, "Mié 21/10/2026" (`formatDateCompact`,
     con prueba), en un renglón.
  3. **Trayecto del viaje** en la lista del día: se cortaba el destino ("Buenos Aires → J…");
     ahora puede usar dos renglones.
  4. **Nombre del pasajero** en la lista del día: hasta dos renglones en vez de cortarse.
  5. **Importes de Caja** (total y por medio de pago): achican la letra en vez de partirse.
  6. **Celdas del calendario:** crecen en alto con la letra grande del sistema, que ahí
     agranda hasta 1,3 veces.
  Sin resolver, solo con pantalla muy angosta y letra grande a la vez: las etiquetas de dos
  campos en la misma fila pueden quedar a distinta altura, y la cantidad de pasajeros de dos
  cifras queda justa en la celda.
- 🧪 `tests/caja.test.ts` (6) y `tests/dia.test.ts` (1). `npm run check`: typecheck, lint y
  **116 pruebas** sin fallas; ningún símbolo sin usar (`tsc --noUnusedLocals`);
  `npx expo export --platform android` empaqueta sin errores.
- ⏳ **Sin probar en el celular.** No hay código nativo nuevo, así que sirve la build de
  desarrollo actual (`$env:APP_VARIANT = 'development'; npx expo start`) o Expo Go. Revisar:
  1. Calendario: cantidad de pasajeros por día, puntos, hoy con borde, resumen del mes, flechas,
     deslizar, tocar el mes, engranaje → Ajustes. En un teléfono chico, que entren el calendario
     y la barra.
  2. Barra: Calendario, (+) Emitir (también tocando la palabra), Caja.
  3. Caja: Hoy / Semana / Mes con los totales correctos; "Por cobrar" lleva al calendario; tocar
     un cobro abre el boleto; al anular un boleto pagado su cobro desaparece.
  4. Lista del día: flechas, bloques por viaje, filtros, búsqueda, WhatsApp por fila, "Lista del
     día".
  5. Emitir y editar: orden nuevo, "Queda debiendo" cambia al cargar precio y pago, validaciones
     y avisos de DNI como antes; **la hoja de pago sube con el teclado**.
  6. Ajustes: Perfil, Clientes, Todos los boletos, Respaldo (hoja de respaldos de Drive: se
     cierra tocando afuera), Papelera, Avisos.
  7. Perfil: elegir y quitar logo, cambiar color (cambia toda la app al guardar).
  8. De la limpieza, todavía sin probar: formulario sin Nacionalidad y DNI con teclado de letras.
  9. Tamaños: el mes con "Hoy" visible (ir a otro mes), la fecha de salida en un renglón, un
     trayecto largo y un nombre largo en la lista del día, y Caja con importes grandes. Si se
     puede, también con la letra del teléfono agrandada (Ajustes de Android → Pantalla).

---

## Pruebas automáticas

`npm test` — 116 pruebas en 30 grupos, todas pasando (2026-11-13):

| Archivo | Grupos |
|---|---|
| `tests/db.test.ts` | base y perfil · boletos · pagos · clientes · agenda · búsqueda |
| `tests/dni-check.test.ts` | avisos de DNI repetido · comparación de nombres |
| `tests/format-validate.test.ts` | formatos · validaciones |
| `tests/agenda.test.ts` | calendario · viajes del día · celular para WhatsApp |
| `tests/trash.test.ts` | papelera |
| `tests/backup.test.ts` | crear respaldo · restaurar respaldo · aviso de datos que se pierden · archivos que no sirven |
| `tests/drive.test.ts` | cuándo toca el respaldo automático · recordatorio · cliente de Google Drive · respaldo automático a Drive · configuración fuera del respaldo |
| `tests/avisos.test.ts` | avisos: qué se programa · avisos: reprogramar de a una · avisos: datos de la base |
| `tests/caja.test.ts` | caja: cobros por período · caja: por cobrar · caja: períodos |
| `tests/dia.test.ts` | lista del día: flechas |

Regla: toda lógica nueva de base o validación lleva su prueba.

---

## Historial

### 2026-10-21
- Proyecto creado en `C:\dev\MisPasajeros`; Etapa 1 implementada y probada en Expo Go.
- Problema: Expo Go de Play Store no abría el proyecto ("requires a newer version"). Solución:
  instalar `Expo-Go-58.0.5.apk` desde GitHub oficial de Expo.
- Feedback del usuario aplicado: solo letras en campos, quitar PDF, aviso de DNI repetido,
  corregir pagos al editar, buscar DNI desde 1 número, tabla de avisos para cliente que vuelve.
- Decisiones: asiento con letras y números; ciudades solo letras; sin autocompletado.
- Bases: pruebas movidas al proyecto (`npm run check`), `docs/DECISIONES.md`, `CLAUDE.md`,
  limpieza de la plantilla, parches de Expo, Git inicializado (commits `eb30a2f`, `d75525a`).
- EAS vinculado a `carp1713`; APK v1.0.0 compilado.

### 2026-10-27
- Se crea este `progress.md` a pedido del usuario.
- Rediseño según la referencia del usuario (features 10–13). Se adelantan de la Etapa 2 el
  calendario y la lista del día. Nuevas dependencias: `react-native-share`,
  `expo-build-properties`.
- Boleto estilo talonario (feature 14) y migración 2 de la base.
- Animaciones (feature 15): entrada con logo/micro mientras carga el perfil (mínimo 600 ms, sin
  esperas fijas; `intro-overlay.tsx` reemplaza la pantalla de inicio nativa) y fundido entre
  Calendario y Clientes con rebote del ícono activo (`tab-bar.tsx`). 📱 Usuario (2026-10-28, build
  de desarrollo): funcionan.
- Papelera (feature 16), primera pieza restante de la Etapa 2.
- Respaldo y recuperación por archivo (feature 17). Regla nueva del usuario en `AGENTS.md`: si
  algo no está claro, revisar código y conversación y, si sigue la duda, preguntar; no inventar
  requisitos ni hacer cambios fuera de lo pedido.
- Respaldo automático en Google Drive + recordatorio (feature 18), build de desarrollo
  preparada y guía `docs/GOOGLE_DRIVE.md`.
- Google Cloud configurado paso a paso con el usuario (guía ajustada a la consola actual),
  parches de Expo, build de desarrollo compilada e instalada, Drive probado en el celular.
  Para publicar la app de Google: página principal y política de privacidad (`web/`) en
  GitHub Pages; app "En producción".

### 2026-10-28
- Avisos (19), botón "Lista del día" (20), ícono nuevo (21), ajustes de diseño tras las
  capturas, APK v1.0.1 y v1.0.2. El 1.0.2 queda en prueba con un vendedor.

### 2026-11-13
- Código subido a GitHub (`caveronicolas10-commits/App-Vendedores`).
- Auditoría y limpieza previa al rediseño: informe completo y cambios de riesgo bajo en la
  rama `limpieza-base` (ver la sección con ese nombre). Quedan las decisiones del usuario, la
  prueba en el celular, unir a `main` y la Fase 6 (resumen para el rediseño).
- Rediseño "Destino" (feature 22) en la rama `rediseno`: parche del usuario traído sobre la
  limpieza, valores de diseño centralizados en `theme.ts` y hoja inferior única. Falta
  probarlo en el celular.

### 2026-11-14
- Revisión de tamaños de pantalla y seis ajustes (feature 22). Versión **1.0.3**. Por pedido
  del usuario, `rediseno` (con la limpieza) se unió a `main` y se lanzó el APK de producción
  (build 23865d1b). Después, también por pedido del usuario, `main` se subió a GitHub.

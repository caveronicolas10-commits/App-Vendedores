# Progreso — Mis Pasajeros

Bitácora del trabajo: qué se hizo, cómo se probó y qué sigue. Se actualiza con cada feature,
prueba o decisión, para poder retomar en otra sesión sin perder contexto.

- Plan general: `contextplan.md` (en `OneDrive\Escritorio\MisPasajes`, fuera del repo).
- Reglas de negocio acordadas: [docs/DECISIONES.md](docs/DECISIONES.md).
- Instrucciones de trabajo para Claude: [CLAUDE.md](CLAUDE.md).

---

## Estado actual (2026-10-27)

**Etapa 1 (Base): código completo, probado en Expo Go. Primer APK compilado (v1.0.0).**

En curso: prueba de actualización de APK (que una versión nueva instalada encima conserve los
datos).

### Próximos pasos

1. [ ] El usuario instala el APK v1.0.0, carga perfil y 2–3 boletos (con seña, pagado y sin
   pago) y envía uno por WhatsApp.
2. [ ] Subir `version` a `1.0.1` en `app.json`, compilar y que el usuario lo instale **encima**
   (sin desinstalar). Verificar que perfil, boletos y pagos sigan, y que Ajustes diga 1.0.1.
3. [ ] Diseño: el usuario tiene una referencia visual para adaptar boleto y app (se trabaja en
   Expo Go, sin compilar).
4. [ ] Etapa 2 (Control): agenda por día, lista del día con CSV, papelera, respaldo y pantalla
   de respaldo cada 7 días. Los pagos ya están hechos (se adelantaron).

---

## Cómo retomar

| Qué | Cómo |
|---|---|
| Código | `C:\dev\MisPasajeros` (fuera de OneDrive a propósito: `node_modules` rompe la sincronización). |
| Probar en el celular | `npm start` → escanear el QR con **Expo Go 58.0.5**. La de Play Store estaba atrasada: el APK oficial está en https://github.com/expo/expo-go-releases/releases (`Expo-Go-58.0.5.apk`). Celular y PC en la misma Wi-Fi. |
| Verificar | `npm run check` (typecheck + lint + 31 pruebas). Tiene que dar 0 fallas antes de guardar o compilar. |
| Compilar APK | `npx eas-cli@latest build -p android --profile production` (15–30 min en la nube gratuita). |
| Cuenta Expo | `carp1713` (entra con Google → en la terminal `npx eas-cli@latest login --device`). Proyecto: https://expo.dev/accounts/carp1713/projects/mis-pasajeros |
| Git | Repo local, rama `main`, autor local `carp1713`. Sin repositorio remoto todavía. |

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
| Base de datos | `expo-sqlite`, archivo `mispasajeros.db`, `PRAGMA user_version = 1` |
| Librerías principales | expo-sqlite, expo-router, react-native-view-shot (PNG), expo-sharing, expo-image-picker, expo-image-manipulator (logo), @react-native-community/datetimepicker, expo-file-system |
| Pruebas | Runner nativo de Node (`node --test`) con `node:sqlite` en memoria (`tests/sqlite.ts` imita la API de expo-sqlite) |

---

## Builds (APK)

| Fecha | Versión | versionCode | Build | Resultado | Notas |
|---|---|---|---|---|---|
| 2026-10-21 | 1.0.0 | 2 | [80517061](https://expo.dev/accounts/carp1713/projects/mis-pasajeros/builds/80517061-354a-48fe-ad7f-04b8b37c3b0f) | ✅ Compilado | Primera build. Firma (keystore) generada en la nube de Expo, guardada en la cuenta. versionCode lo incrementa EAS solo (`appVersionSource: remote`). Instalación en el celular: pendiente de confirmar. |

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

### 5. Validaciones de campos ✅ ⏳
- Apellido, Nombre, Origen y Destino: **solo letras** (tildes, ñ, espacio, `'`, `.`, `-`), en
  rojo mientras se escribe. Decisión: "9 de Julio" no se permite con números.
- Asiento: letras y números ("12", "12A", "Semicama"), sin símbolos.
- DNI: argentino 7–8 números (acepta puntos); extranjero 5–15 letras/números. Celular 8–15.
- 🧪 suite "validaciones" (DNI, extranjero, celular, solo letras, asiento).
- ⏳ Falta que el usuario confirme en el celular la regla nueva del asiento.

### 6. Listado y búsqueda ✅ 📱
- Un campo: apellido (parcial, sin tildes), DNI (**desde 1 número**, antes pedía 3) o fecha
  (`25/10` o `25/10/2026`). Sin texto: últimos emitidos primero.
- 🧪 suite "búsqueda" (4 pruebas).
- 📱 Usuario: búsqueda por nombre OK; reportó que DNI pedía 3 números → corregido.

### 7. Edición de boleto y pagos ✅ ⏳
- Editar conserva número; sección "Precio y pagos" con lista para agregar, corregir (monto,
  medio, fecha) y borrar (con confirmación). Se aplica al "Guardar cambios".
- Un pago no supera el saldo; el precio no queda debajo de lo pagado.
- Origen: el usuario reportó que al editar solo podía cambiar el precio, no corregir lo pagado.
- 🧪 "editar conserva número y pagos", "corregir, agregar y borrar pagos", "al borrar un boleto
  se borran sus pagos".
- 🐛 Las pruebas detectaron que borrar *todos* los pagos no borraba nada (`NOT IN (NULL)` en
  SQL). Corregido.
- ⏳ Falta confirmación del usuario en el celular.

### 8. Ficha de clientes ✅ ⏳
- Se crea sola por DNI al emitir; cada boleto nuevo la actualiza. Editable (con notas
  privadas); muestra sus boletos. Editar la ficha no cambia boletos emitidos.
- Regla del usuario: **sin autocompletado**, cada boleto se escribe completo.
- 🧪 suite "clientes" (una ficha por DNI, edición no toca boletos, DNI de otro cliente).

### 9. Aviso de DNI repetido ✅ ⏳
- Origen: el usuario pidió avisar si el DNI ya existe, y luego planteó el caso del cliente que
  vuelve a viajar. Se acordó esta tabla:

  | Caso | Aviso | ¿Frena? |
  |---|---|---|
  | Mismo DNI, mismo nombre, otra fecha | Celeste "Cliente frecuente" | No |
  | Mismo DNI, otro nombre | Naranja, confirmar | Sí |
  | Mismo DNI, misma fecha | Naranja, confirmar | Sí |

- Lógica en `src/lib/dni-check.ts`; al editar solo revisa lo que cambió.
- 🧪 suites "avisos de DNI repetido" (7) y "comparación de nombres" (2).
- ⏳ Falta confirmación del usuario en el celular.

---

## Pruebas automáticas

`npm test` — 31 pruebas en 9 grupos, todas pasando (2026-10-27):

| Archivo | Grupos |
|---|---|
| `tests/db.test.ts` | base y perfil · boletos · pagos · clientes · búsqueda |
| `tests/dni-check.test.ts` | avisos de DNI repetido · comparación de nombres |
| `tests/format-validate.test.ts` | formatos · validaciones |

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

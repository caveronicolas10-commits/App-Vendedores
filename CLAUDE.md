@AGENTS.md

# Mis Pasajeros

App Android para vendedores de pasajes de micro. Todo en español (UI, comentarios, docs).

- **Al empezar una sesión, leer `progress.md`** (estado, próximos pasos, builds). Actualizarlo
  con cada feature, prueba (automática o del usuario en el celular), build o decisión.
- Reglas de negocio acordadas: `docs/DECISIONES.md`. Si cambia una regla, actualizarlo en el
  mismo cambio.
- Antes de dar algo por terminado: `npm run check` (typecheck + lint + pruebas en `tests/`).
  Lógica nueva de base o validaciones lleva su prueba.
- Base de datos: nunca editar una migración publicada en `src/db/schema.ts`; agregar una nueva.
- No cambiar `android.package` en `app.json`: rompe la instalación encima de APKs anteriores.
  La build de desarrollo usa otro paquete (`com.mispasajeros.app.dev`, ver `app.config.ts`).
- Probar en el celular: Expo Go no tiene WhatsApp directo ni Google Drive; para eso está la
  build de desarrollo (`eas build --profile development`, luego `npx expo start` sin `--go`).
- Windows + PowerShell 5.1: no reescribir archivos con `Get-Content`/`Set-Content` (rompe las
  tildes); usar las herramientas de edición.
- Expo Go de Play Store puede atrasarse respecto del SDK; el APK oficial está en
  github.com/expo/expo-go-releases.

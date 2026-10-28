# Configurar Google Drive (una sola vez, la hace el dueño del proyecto)

El respaldo automático a Drive necesita un proyecto en Google Cloud. Se hace **una vez** con tu
cuenta y sirve para todos los vendedores que instalen el APK: ellos solo tocan "Conectar Google
Drive" y eligen su cuenta. Es gratis.

Permiso que usa la app: `drive.file` (solo ve y toca los archivos que crea ella, en la carpeta
"Mis Pasajeros"). Es un permiso básico: Google no pide revisión para publicar.

## 1. Proyecto

1. Entrá a https://console.cloud.google.com con tu cuenta de Google.
2. Arriba, selector de proyectos → **Proyecto nuevo** → nombre `Mis Pasajeros` → Crear.

## 2. Habilitar la API de Drive

1. Menú → **APIs y servicios → Biblioteca**.
2. Buscá **Google Drive API** → **Habilitar**.

## 3. Pantalla de permiso (lo que ve el vendedor al conectar)

Menú → **Google Auth Platform** (o "Pantalla de consentimiento de OAuth"). Su menú de la
izquierda puede verse angosto, solo íconos con la inicial: ▦ Descripción general · 🎨
**Información de marca** · 👤 **Público** · cuadrícula Clientes · lista con engranaje **Acceso a
los datos** · Centro de verificación · Configuración.

1. **Información de marca** (si aparece **Comenzar**, es un asistente con estos mismos datos):
   - Nombre de la aplicación `Mis Pasajeros` y correo de asistencia (el tuyo).
   - **No subir logotipo**: con logo Google exige verificar la app antes de publicarla.
   - **Dominio de la app** (Google los exige para publicar): página principal
     `https://caveronicolas10-commits.github.io/mis-pasajeros-web/` y política de privacidad
     `https://caveronicolas10-commits.github.io/mis-pasajeros-web/privacidad.html`.
     Condiciones del servicio: vacío. Ver "Páginas públicas" más abajo.
   - **Dominios autorizados → Agregar un dominio**: `caveronicolas10-commits.github.io`.
   - **Información de contacto del desarrollador** (al pie, obligatorio): tu mail → **Guardar**.
     Si queda vacío, el botón "Publicar app" aparece gris con el aviso "debes completar la
     configuración en la página de desarrollo de la marca".
2. **Público**: **Externo**.
3. **Acceso a los datos → Agregar o quitar permisos**: buscá y marcá
   `.../auth/drive.file` → Actualizar → Guardar.
4. **Público → Estado de publicación → Publicar app → Confirmar** (estado **"En producción"**).
   Importante: en modo "Prueba" solo entran cuentas anotadas a mano y Google las desconecta
   cada 7 días.
   - "Publicar app" queda en gris mientras falte algo de "Información de marca", incluidas la
     página principal y la política de privacidad.
   - En "Prueba", para probar antes de publicar: **Público → Usuarios de prueba → Add users**
     → el mail de cada cuenta que pruebe → Guardar.

## 4. Credenciales

Menú → **Google Auth Platform → Clientes → Crear cliente** (o, en "Descripción general",
el botón **Crear cliente de OAuth**). Se abre la pantalla "Crear ID de cliente de OAuth":

### a) Cliente web (lo usa la app para pedir permiso)
- Tipo de aplicación: **Aplicación web**, nombre `Mis Pasajeros web` (viene "Cliente web 1").
- "Orígenes autorizados de JavaScript" y "URIs de redireccionamiento autorizados": **vacíos**
  (la app no usa navegador).
- "Use this client for an AI-powered agent": **sin marcar** → Crear.
- Copiá el **ID de cliente** (termina en `.apps.googleusercontent.com`) y pasáselo a Claude:
  va en `app.json` → `expo.extra.googleWebClientId`. El **secreto del cliente** no se usa: no lo
  compartas. Si cerraste la ventana, el ID se ve en **Clientes** → `Mis Pasajeros web`.

### b) Cliente Android — APK real
- Tipo: **Android**, nombre `Mis Pasajeros (APK)`.
- Nombre del paquete: `com.mispasajeros.app`
- Huella SHA-1: en https://expo.dev → proyecto `mis-pasajeros` → **Credentials → Android →
  com.mispasajeros.app** → copiá "SHA-1 Fingerprint".

### c) Cliente Android — build de desarrollo
- Tipo: **Android**, nombre `Mis Pasajeros (dev)`.
- Nombre del paquete: `com.mispasajeros.app.dev`
- Huella SHA-1: la misma página de Expo, en **com.mispasajeros.app.dev** (aparece después de
  la primera build de desarrollo).

Los cambios en Google pueden tardar unos minutos en aplicarse.

## Páginas públicas (página principal y política de privacidad)

- Fuente en el proyecto: `web/index.html` y `web/privacidad.html`.
- Publicadas con GitHub Pages en el repositorio público `caveronicolas10-commits/mis-pasajeros-web`
  (solo esas dos páginas, sin el código de la app): Settings → Pages → Deploy from a branch →
  `main` / `(root)`.
- Si cambia algo (por ejemplo, la app empieza a guardar otro dato o cambia el mail de
  contacto): editar los archivos de `web/`, actualizar la fecha de la política y volver a
  subirlos al repositorio (Add file → Upload files).

## Si algún día se publica en Play Store

Play Store firma la app con otra clave: agregar otro cliente Android con el SHA-1 de
"Play Console → Configuración → Integridad de la app → Certificado de la clave de firma".

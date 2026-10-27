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

Menú → **Google Auth Platform** (o "Pantalla de consentimiento de OAuth"):

1. **Información de la app**: nombre `Mis Pasajeros`, mail de asistencia (el tuyo).
2. **Público**: **Externo**.
3. **Información de contacto**: tu mail → Aceptar y crear.
4. **Acceso a los datos → Agregar o quitar permisos**: buscá y marcá
   `.../auth/drive.file` → Actualizar → Guardar.
5. **Público → Publicar app → Confirmar** (estado **"En producción"**).
   Importante: en modo "Prueba" solo entran cuentas anotadas a mano y Google las desconecta
   cada 7 días.

## 4. Credenciales

Menú → **Google Auth Platform → Clientes → Crear cliente**:

### a) Cliente web (lo usa la app para pedir permiso)
- Tipo: **Aplicación web**, nombre `Mis Pasajeros web` → Crear.
- Copiá el **ID de cliente** (termina en `.apps.googleusercontent.com`) y pasáselo a Claude:
  va en `app.json` → `expo.extra.googleWebClientId`.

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

## Si algún día se publica en Play Store

Play Store firma la app con otra clave: agregar otro cliente Android con el SHA-1 de
"Play Console → Configuración → Integridad de la app → Certificado de la clave de firma".

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * La configuración base está en app.json. Acá solo se arma la variante de desarrollo
 * (APP_VARIANT=development, perfil "development" de eas.json): otro paquete y otro nombre, para
 * que la build de pruebas conviva en el teléfono con el APK real sin tocar sus datos.
 * El paquete de producción (com.mispasajeros.app) no cambia nunca.
 */
const IS_DEV = process.env.APP_VARIANT === 'development';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'Mis Pasajeros (dev)' : (config.name ?? 'Mis Pasajeros'),
  slug: config.slug ?? 'mis-pasajeros',
  android: {
    ...config.android,
    package: IS_DEV ? 'com.mispasajeros.app.dev' : config.android?.package,
  },
});

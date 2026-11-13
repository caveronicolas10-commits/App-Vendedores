import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { AvisosWatcher } from '@/components/avisos-watcher';
import { BackupWatcher } from '@/components/backup-watcher';
import { IntroOverlay } from '@/components/intro-overlay';
import { DATABASE_NAME, migrateDb } from '@/db/schema';
import { purgeExpiredTrash } from '@/db/tickets';
import { ProfileProvider, useProfile } from '@/lib/profile-context';
import { colors, fontSizes } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

/** Al abrir la app: actualiza la base y borra los anulados hace más de 30 días. */
async function initDb(db: SQLiteDatabase) {
  await migrateDb(db);
  await purgeExpiredTrash(db);
}

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDb}>
      <ProfileProvider>
        <RootStack />
      </ProfileProvider>
    </SQLiteProvider>
  );
}

function RootStack() {
  const { loaded, profile } = useProfile();

  // La animación de entrada queda siempre en el mismo lugar para no reiniciarse al cargar.
  return (
    <>
      <StatusBar style="dark" />
      {loaded ? <AppStack hasProfile={!!profile} /> : null}
      {/* Respaldo automático a Drive, recordatorio y avisos: solo con el perfil ya cargado. */}
      {loaded && profile ? <BackupWatcher /> : null}
      {loaded && profile ? <AvisosWatcher /> : null}
      <IntroOverlay />
    </>
  );
}

function AppStack({ hasProfile }: { hasProfile: boolean }) {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700', fontSize: fontSizes.title },
        contentStyle: { backgroundColor: colors.background },
      }}>
      {/* Sin perfil cargado solo se puede ver la bienvenida. */}
      <Stack.Protected guard={hasProfile}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* La lista del día dibuja su propio encabezado (fecha y flechas, como el diseño). */}
        <Stack.Screen name="dia/[fecha]" options={{ headerShown: false }} />
        <Stack.Screen name="clientes" options={{ title: 'Clientes' }} />
        <Stack.Screen name="boletos" options={{ title: 'Todos los boletos' }} />
        <Stack.Screen name="boleto/nuevo" options={{ title: 'Nuevo boleto' }} />
        <Stack.Screen name="boleto/[id]" options={{ title: 'Boleto' }} />
        <Stack.Screen name="boleto/editar/[id]" options={{ title: 'Editar boleto' }} />
        <Stack.Screen name="cliente/[id]" options={{ title: 'Cliente' }} />
        <Stack.Screen name="perfil" options={{ title: 'Perfil del negocio' }} />
        <Stack.Screen name="ajustes" options={{ title: 'Ajustes' }} />
        <Stack.Screen name="papelera" options={{ title: 'Papelera' }} />
        <Stack.Screen name="respaldo" options={{ title: 'Respaldo' }} />
        <Stack.Screen name="avisos" options={{ title: 'Avisos' }} />
      </Stack.Protected>
      <Stack.Protected guard={!hasProfile}>
        <Stack.Screen name="bienvenida" options={{ title: 'Bienvenido' }} />
      </Stack.Protected>
    </Stack>
  );
}

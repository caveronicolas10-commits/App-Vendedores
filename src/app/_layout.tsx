import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { DATABASE_NAME, migrateDb } from '@/db/schema';
import { ProfileProvider, useProfile } from '@/lib/profile-context';
import { colors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDb}>
      <ProfileProvider>
        <RootStack />
      </ProfileProvider>
    </SQLiteProvider>
  );
}

function RootStack() {
  const { loaded, profile, accent } = useProfile();

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: accent },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.background },
        }}>
        {/* Sin perfil cargado solo se puede ver la bienvenida. */}
        <Stack.Protected guard={!!profile}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="boleto/nuevo" options={{ title: 'Nuevo boleto' }} />
          <Stack.Screen name="boleto/[id]" options={{ title: 'Boleto' }} />
          <Stack.Screen name="boleto/editar/[id]" options={{ title: 'Editar boleto' }} />
          <Stack.Screen name="cliente/[id]" options={{ title: 'Cliente' }} />
          <Stack.Screen name="perfil" options={{ title: 'Perfil del negocio' }} />
        </Stack.Protected>
        <Stack.Protected guard={!profile}>
          <Stack.Screen name="bienvenida" options={{ title: 'Bienvenido' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { getProfile } from '@/db/profile';
import type { Profile } from '@/db/types';
import { DEFAULT_BRAND_COLOR } from './theme';

type ProfileState = {
  profile: Profile | null;
  loaded: boolean;
  reload: () => Promise<void>;
  /** Color principal del perfil, usado también como acento de la app. */
  accent: string;
};

const ProfileContext = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    setProfile(await getProfile(db));
    setLoaded(true);
  }, [db]);

  // Una falla de lectura no significa que el vendedor no tenga perfil.
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const saved = await getProfile(db);
        if (!active) return;
        setProfile(saved);
        setLoaded(true);
      } catch {
        if (!active) return;
        Alert.alert(
          'No se pudo abrir el perfil',
          'Volvé a intentar para acceder a tus datos.',
          [{ text: 'Reintentar', onPress: load }],
          { cancelable: false },
        );
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [db]);

  return (
    <ProfileContext.Provider
      value={{ profile, loaded, reload, accent: profile?.primary_color ?? DEFAULT_BRAND_COLOR }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile fuera de ProfileProvider');
  return ctx;
}

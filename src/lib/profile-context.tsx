import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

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

  // Carga inicial. No llama a `reload`: la regla de hooks no deja cambiar estado directo en un
  // efecto, por eso va con `then`.
  useEffect(() => {
    getProfile(db).then((p) => {
      setProfile(p);
      setLoaded(true);
    });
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

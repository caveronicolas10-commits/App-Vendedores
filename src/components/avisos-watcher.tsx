import { router, usePathname } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { getAvisosConfig, getSetting, setSetting, SETTINGS } from '@/db/settings';
import {
  avisosPermission,
  onAvisoTapped,
  requestAvisosPermission,
  rescheduleAvisos,
  takeTappedAviso,
  type TappedAviso,
} from '@/lib/notifications';

/**
 * Avisos del teléfono: los vuelve a programar al abrir la app, al volver y al dejarla (así toman
 * los boletos y pagos cargados en el rato). Tocar un aviso abre la lista de ese día.
 */
export function AvisosWatcher() {
  const db = useSQLiteContext();
  const handled = useRef<string | null>(null);
  const current = usePathname();
  const pathname = useRef(current);
  useEffect(() => {
    pathname.current = current;
  }, [current]);

  useEffect(() => {
    const open = (aviso: TappedAviso | null) => {
      if (!aviso || aviso.id === handled.current) return;
      handled.current = aviso.id;
      // Si esa lista ya está abierta, no se apila otra igual.
      const href = `/dia/${aviso.date}` as const;
      if (pathname.current !== href) router.push(href);
    };

    const refresh = async () => {
      try {
        await rescheduleAvisos(db);
      } catch {
        // Nunca debe frenar el uso de la app.
      }
    };

    const start = async () => {
      try {
        open(takeTappedAviso());
        // El permiso se pide solo una vez al abrir; después, desde Ajustes → Avisos.
        const config = await getAvisosConfig(db);
        const asked = await getSetting(db, SETTINGS.avisoPermissionAsked);
        if (
          (config.resumen || config.saldos) &&
          !asked &&
          (await avisosPermission()) === 'undetermined'
        ) {
          await setSetting(db, SETTINGS.avisoPermissionAsked, '1');
          await requestAvisosPermission();
        }
      } catch {
        // Idem.
      }
      await refresh();
    };

    start();
    const unsubscribe = onAvisoTapped(open);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' || s === 'background') refresh();
    });
    return () => {
      unsubscribe();
      sub.remove();
    };
  }, [db]);

  return null;
}

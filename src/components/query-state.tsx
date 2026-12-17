import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';

import { colors, fontSizes } from '@/lib/theme';
import { Button } from './ui';

type Result<T> = { source: () => Promise<T>; revision: number; data?: T; failed: boolean };

/** Recarga al volver a la pantalla. La respuesta de una consulta anterior nunca reemplaza la actual. */
export function useFocusedQuery<T>(load: () => Promise<T>, refreshOnResume = false) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision((n) => n + 1), []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setResult(null);
      load().then(
        (data) => active && setResult({ source: load, revision, data, failed: false }),
        () => active && setResult({ source: load, revision, failed: true }),
      );
      const sub = refreshOnResume
        ? AppState.addEventListener('change', (state) => {
            if (state === 'active') retry();
          })
        : null;
      return () => {
        active = false;
        sub?.remove();
      };
    }, [load, refreshOnResume, retry, revision]),
  );

  const current = result?.source === load && result.revision === revision ? result : null;
  return { data: current?.data, failed: current?.failed ?? false, retry };
}

type Props = {
  failed: boolean;
  retry: () => void;
  missing?: string;
};

export function QueryState({ failed, retry, missing }: Props) {
  return (
    <View style={styles.container}>
      {failed || missing ? (
        <>
          <Text accessibilityRole="alert" style={styles.message}>
            {failed ? 'No se pudieron cargar los datos.' : missing}
          </Text>
          <Button title="Reintentar" variant="secondary" size="small" onPress={retry} />
        </>
      ) : (
        <ActivityIndicator accessibilityLabel="Cargando datos" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 12, padding: 24 },
  message: { textAlign: 'center', color: colors.text, fontSize: fontSizes.body },
});

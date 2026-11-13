import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, shadows } from '@/lib/theme';

/** Pantalla con scroll que se corre cuando aparece el teclado, y botones fijos abajo. */
export function FormScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <FooterBar>{footer}</FooterBar> : null}
    </KeyboardAvoidingView>
  );
}

/** Barra blanca fija al pie de la pantalla, con los botones principales en fila. */
export function FooterBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 32 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    boxShadow: shadows.bar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
});

import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii } from '@/lib/theme';

type Props = {
  /** Por defecto está visible: quien la usa la muestra solo cuando hace falta. */
  visible?: boolean;
  /** Botón Atrás de Android y, con `closeOnBackdrop`, toque fuera de la hoja. */
  onClose: () => void;
  closeOnBackdrop?: boolean;
  children: ReactNode;
};

/**
 * Hoja que sube desde abajo sobre un fondo oscurecido (recordatorio de respaldo, pago,
 * respaldos de Drive). Si adentro hay campos, sube con el teclado.
 */
export function BottomSheet({ visible = true, onClose, closeOnBackdrop, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        {closeOnBackdrop ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
          />
        ) : null}
        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>{children}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    padding: 20,
  },
});

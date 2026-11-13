import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ProfileForm } from '@/components/profile-form';
import { colors, fontSizes } from '@/lib/theme';

export default function Bienvenida() {
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.intro}>
        <Text style={styles.title}>¡Hola! Configuremos tu boleto</Text>
        <Text style={styles.text}>
          Estos datos aparecen en cada boleto que envíes. Podés cambiarlos cuando quieras desde
          Ajustes.
        </Text>
      </View>
      <ProfileForm submitLabel="Empezar" onSaved={() => router.replace('/')} />
    </View>
  );
}

const styles = StyleSheet.create({
  intro: {
    padding: 16,
    paddingBottom: 4,
    backgroundColor: colors.background,
    gap: 4,
  },
  title: { fontSize: fontSizes.heading, fontWeight: '800', color: colors.text },
  text: { fontSize: fontSizes.bodyLarge, color: colors.muted },
});

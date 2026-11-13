import Ionicons from '@expo/vector-icons/Ionicons';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';

import { useProfile } from '@/lib/profile-context';
import { accentGlow, colors, fontSizes } from '@/lib/theme';

/** Tiempo mínimo en pantalla, para que no parpadee cuando la carga es instantánea. */
const MIN_MS = 600;

/**
 * Animación de entrada sobre la app: aparece el logo (o el micro) y se desvanece cuando el
 * perfil ya cargó. No agrega esperas: dura lo que tarda la carga, con un mínimo corto.
 */
export function IntroOverlay() {
  const { loaded, profile, accent } = useProfile();
  const [visible, setVisible] = useState(true);
  const [minDone, setMinDone] = useState(false);
  const [appear] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));

  useEffect(() => {
    // Se oculta la pantalla de inicio nativa (azul, ver app.json) y sigue esta animación, que
    // va sobre el fondo claro de la app.
    SplashScreen.hideAsync();
    Animated.timing(appear, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.back(1.6)),
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(() => setMinDone(true), MIN_MS);
    return () => clearTimeout(timer);
  }, [appear]);

  useEffect(() => {
    if (!loaded || !minDone) return;
    Animated.timing(fade, {
      toValue: 0,
      duration: 300,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => setVisible(false));
  }, [loaded, minDone, fade]);

  if (!visible) return null;

  const scale = appear.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });

  return (
    <Animated.View style={[styles.overlay, { opacity: fade }]} pointerEvents="none">
      <Animated.View style={{ opacity: appear, transform: [{ scale }], alignItems: 'center' }}>
        {profile?.logo ? (
          <Image source={{ uri: profile.logo }} style={styles.logo} />
        ) : (
          <View
            style={[
              styles.logo,
              { backgroundColor: accent, boxShadow: accentGlow(accent) },
            ]}>
            <Ionicons name="bus" size={48} color={colors.onColor} />
          </View>
        )}
        <Text style={styles.name}>{profile?.business_name ?? 'Mis Pasajeros'}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    resizeMode: 'contain',
  },
  name: { marginTop: 16, fontSize: fontSizes.heading, fontWeight: '800', color: colors.text },
});

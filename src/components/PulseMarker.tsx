import { useEffect, useRef } from 'react';
import { View, Text, Image, Animated, Easing, StyleSheet } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

interface Props {
  label: string; // initiale(s) du nom, utilisées si pas d'avatar
  avatarUrl?: string | null;
  placeLabel?: string | null; // ex: "Maison", "École", "En déplacement"
  color?: string;
  size?: number;
}

/** Anneau de pulsation animé + avatar + libellé de lieu — la signature visuelle du "live". */
export function PulseMarker({ label, avatarUrl, placeLabel, color, size = 40 }: Props) {
  const { colors } = useTheme();
  const ringColor = color ?? colors.live;
  const scale = useRef(new Animated.Value(0)).current;
  const scale2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(scale, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    // Second anneau décalé d'un demi-cycle -> effet concentrique.
    const loop2 = Animated.sequence([
      Animated.delay(900),
      Animated.loop(
        Animated.timing(scale2, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        })
      ),
    ]);
    loop.start();
    loop2.start();
    return () => {
      loop.stop();
      loop2.stop();
    };
  }, [scale, scale2]);

  const ringScale = scale.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const ringOpacity = scale.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });
  const ring2Scale = scale2.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const ring2Opacity = scale2.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size * 2.2, height: size * 2.2, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          style={[
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: ringColor,
              transform: [{ scale: ringScale }],
              opacity: ringOpacity,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: ringColor,
              transform: [{ scale: ring2Scale }],
              opacity: ring2Opacity,
            },
          ]}
        />
        <View
          style={[
            styles.dot,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: avatarUrl ? colors.surfaceAlt : ringColor,
              borderColor: ringColor,
              borderWidth: avatarUrl ? 2 : 2,
            },
          ]}
        >
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }}
            />
          ) : (
            <Text style={[styles.label, { color: colors.onLive }]}>{label}</Text>
          )}
        </View>
      </View>

      {placeLabel && (
        <View style={[styles.placePill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.placeText, { color: colors.textPrimary }]} numberOfLines={1}>
            {placeLabel}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderWidth: 2 },
  dot: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: { fontFamily: 'Manrope-Medium', fontSize: 13, fontWeight: '600' },
  placePill: {
    marginTop: -6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 110,
  },
  placeText: { fontFamily: 'Manrope-Medium', fontSize: 10 },
});

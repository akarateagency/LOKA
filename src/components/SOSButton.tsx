import { useRef, useState } from 'react';
import { View, Text, Pressable, Animated, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { fonts } from '@/theme/tokens';

const SIZE = 84;
const STROKE = 4;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const HOLD_MS = 3000;
// Rouge fixe, indépendant du thème choisi : l'urgence doit rester
// universellement reconnaissable. Cette valeur précise garantit que le
// texte blanc dessus passe 4.5:1 (contrairement à colors.danger de certains
// thèmes, qui échouait ce seuil : blanc sur #FF3B30 ne fait que 3.55:1).
const SOS_RED = '#D70015';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  onConfirm: () => void;
}

/** Bouton SOS "maintenir 3s" — l'anneau qui se remplit EST la confirmation, pas de dialogue séparé. */
export function SOSButton({ onConfirm }: Props) {
  const progress = useRef(new Animated.Value(0)).current;
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const strokeDashoffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [CIRCUMFERENCE, 0],
  });

  const start = () => {
    setHolding(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Animated.timing(progress, {
      toValue: 1,
      duration: HOLD_MS,
      useNativeDriver: false,
    }).start();
    timerRef.current = setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      onConfirm();
      reset();
    }, HOLD_MS);
  };

  const reset = () => {
    setHolding(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };

  return (
    <View style={styles.wrapper}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS - 3} stroke={SOS_RED + '55'} strokeWidth={1} fill="none" />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={SOS_RED + '33'}
          strokeWidth={STROKE}
          fill="none"
        />
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={SOS_RED}
          strokeWidth={STROKE}
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${SIZE / 2}, ${SIZE / 2}`}
        />
      </Svg>
      <Pressable
        onPressIn={start}
        onPressOut={reset}
        style={[styles.button, { backgroundColor: SOS_RED, transform: [{ scale: holding ? 0.94 : 1 }] }]}
      >
        <Text style={styles.sosText}>SOS</Text>
        <Text style={styles.holdText}>Maintenir 3s</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  button: {
    width: SIZE - STROKE * 3,
    height: SIZE - STROKE * 3,
    borderRadius: (SIZE - STROKE * 3) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosText: { fontFamily: fonts.display, color: '#fff', fontSize: 15 },
  holdText: { fontFamily: fonts.body, color: 'rgba(255,255,255,0.85)', fontSize: 8, marginTop: 1 },
});

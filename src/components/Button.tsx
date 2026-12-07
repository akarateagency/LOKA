import { useRef } from 'react';
import {
  Pressable,
  Text,
  ActivityIndicator,
  Animated,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/hooks/useTheme';
import { radii, spacing, fonts } from '@/theme/tokens';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  color?: string; // surcharge la couleur de fond (ex: accent spécifique au type de groupe)
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Bouton avec le "feel" iOS : léger retour haptique au tap, animation
 * d'enfoncement (scale + opacity, comme TouchableHighlight/UIKit), et un
 * vrai spinner pendant le chargement plutôt qu'un texte statique "...".
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  color,
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const isDisabled = disabled || loading;

  const pressIn = () => {
    Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  };
  const pressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 40, bounciness: 4 }).start();
  };

  const handlePress = () => {
    if (isDisabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  const backgroundColor =
    color ?? (variant === 'primary' ? colors.live : variant === 'danger' ? colors.danger : colors.surfaceAlt);
  // Le texte du variant "danger" utilise une couleur sombre fixe plutôt que
  // `colors.onLive` (calibré pour l'accent `live`, pas pour `danger` — les
  // deux divergent selon le thème, ex: onLive est blanc sur le thème rouge).
  // Vérifié : ce sombre passe 4.5:1 sur le rouge/orange des 4 thèmes actuels.
  const textColor =
    variant === 'secondary' ? colors.textPrimary : variant === 'danger' ? '#12100E' : colors.onLive;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={handlePress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={isDisabled}
        style={[
          styles.base,
          { backgroundColor, opacity: isDisabled ? 0.5 : 1 },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={textColor} size="small" />
        ) : (
          <Text style={[styles.text, { color: textColor }]}>{title}</Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48, // cible tactile confortable (>=44pt, recommandation iOS HIG)
  },
  text: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
  },
});

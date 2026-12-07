import { View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { spacing, fonts, radii } from '@/theme/tokens';
import type { ThemeColors, ThemeName } from '@/theme/tokens';

const THEME_OPTIONS: { value: ThemeName; label: string; swatch: string }[] = [
  { value: 'blue', label: 'Bleu', swatch: '#35E0C1' },
  { value: 'red', label: 'Rouge', swatch: '#FF3B30' },
  { value: 'orange', label: 'Orange', swatch: '#F34D18' },
  { value: 'light', label: 'Clair', swatch: '#F34D18' },
];

export default function GlobalSettingsScreen() {
  const router = useRouter();
  const { colors, themeName, setTheme } = useTheme();
  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← Retour</Text>
      </Pressable>
      <Text style={styles.title}>Réglages</Text>

      <Text style={styles.sectionLabel}>Apparence</Text>
      <View style={styles.themeRow}>
        {THEME_OPTIONS.map((opt) => {
          const active = themeName === opt.value;
          return (
            <Pressable
              key={opt.value}
              style={[styles.themeCard, active && { borderColor: opt.swatch }]}
              onPress={() => setTheme(opt.value)}
            >
              <View style={[styles.swatch, { backgroundColor: opt.swatch }]} />
              <Text style={styles.themeLabel}>{opt.label}</Text>
              {active && <Text style={[styles.themeActive, { color: opt.swatch }]}>Actif</Text>}
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>
        Le thème choisi est appliqué à toute l'app et à tous tes groupes, et reste mémorisé au
        prochain lancement.
      </Text>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    back: { color: colors.textSecondary, fontFamily: fonts.body, marginBottom: spacing.sm },
    title: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.lg },
    sectionLabel: { fontFamily: fonts.bodyMedium, color: colors.textSecondary, marginBottom: spacing.sm },
    themeRow: { flexDirection: 'row', gap: spacing.sm },
    themeCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      alignItems: 'center',
      gap: spacing.xs,
    },
    swatch: { width: 28, height: 28, borderRadius: 14 },
    themeLabel: { fontFamily: fonts.bodyMedium, color: colors.textPrimary, fontSize: 14, marginTop: spacing.xs },
    themeActive: { fontFamily: fonts.body, fontSize: 11 },
    hint: { fontFamily: fonts.body, color: colors.textMuted, fontSize: 12, marginTop: spacing.lg, lineHeight: 18 },
  });
}

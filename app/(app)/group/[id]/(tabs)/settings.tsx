import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { leaveGroup } from '@/services/groups';
import { stopLocationSharing } from '@/services/location';
import { useTheme } from '@/hooks/useTheme';
import { spacing, fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function GroupSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const confirmLeave = () => {
    Alert.alert('Quitter le groupe ?', 'Tu ne verras plus les autres membres, et eux non plus.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Quitter',
        style: 'destructive',
        onPress: async () => {
          await leaveGroup(id);
          router.replace('/(app)');
        },
      },
    ]);
  };

  const disableSharing = () => {
    Alert.alert('Désactiver le partage de position ?', 'Tu peux le réactiver à tout moment.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Désactiver',
        onPress: async () => {
          await stopLocationSharing();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← Retour</Text>
      </Pressable>
      <Text style={styles.title}>Réglages</Text>

      <Pressable style={styles.row} onPress={() => router.push(`/(app)/group/${id}/places`)}>
        <Text style={styles.rowText}>Gérer les lieux (maison, école, bureau...)</Text>
      </Pressable>

      <Pressable style={styles.row} onPress={disableSharing}>
        <Text style={styles.rowText}>Désactiver le partage de position</Text>
      </Pressable>

      <Pressable style={[styles.row, { borderColor: colors.danger + '55' }]} onPress={confirmLeave}>
        <Text style={[styles.rowText, { color: colors.danger }]}>Quitter le groupe</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    back: { color: colors.textSecondary, fontFamily: fonts.body, marginBottom: spacing.sm },
    title: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.lg },
    row: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
    },
    rowText: { fontFamily: fonts.bodyMedium, color: colors.textPrimary, fontSize: 15 },
  });
}

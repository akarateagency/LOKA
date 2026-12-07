import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { createGroup } from '@/services/groups';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/Button';
import { radii, spacing, fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import type { GroupType } from '@/types';

const TYPES: { value: GroupType; label: string; blurb: string }[] = [
  { value: 'famille', label: 'Famille', blurb: 'Position exacte, en direct, en permanence' },
  { value: 'amis', label: 'Amis', blurb: 'Exact ou approximatif, au choix de chacun' },
  { value: 'travail', label: 'Travail', blurb: 'Statut de disponibilité uniquement, horaires définis' },
  { value: 'collaborateurs', label: 'Collaborateurs', blurb: 'Statut + zone large, jamais le point exact' },
];

export default function CreateGroupScreen() {
  const router = useRouter();
  const { colors, groupTypeColor } = useTheme();
  const styles = createStyles(colors);
  const [name, setName] = useState('');
  const [type, setType] = useState<GroupType>('famille');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const group = await createGroup(name.trim(), type);
      // On passe par l'écran de consentement même pour le créateur (déjà
      // membre automatiquement via le trigger côté DB — join_group()
      // gère ce cas sans erreur) : c'est ce qui déclenche réellement la
      // demande de permission de localisation / statut. Sans ça, créer un
      // groupe n'activait jamais le partage de position du créateur lui-même.
      router.replace(`/(app)/consent/${group.id}?code=${group.invite_code}&created=true`);
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <Text style={styles.title}>Nouveau groupe</Text>

      <TextInput
        style={styles.input}
        placeholder="Nom du groupe"
        placeholderTextColor={colors.textMuted}
        value={name}
        onChangeText={setName}
      />

      <Text style={styles.sectionLabel}>Type</Text>
      <View style={{ gap: spacing.sm }}>
        {TYPES.map((t) => (
          <Pressable
            key={t.value}
            style={[
              styles.typeCard,
              type === t.value && { borderColor: groupTypeColor[t.value] },
            ]}
            onPress={() => setType(t.value)}
          >
            <View style={[styles.dot, { backgroundColor: groupTypeColor[t.value] }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.typeLabel}>{t.label}</Text>
              <Text style={styles.typeBlurb}>{t.blurb}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Button
        title="Créer le groupe"
        onPress={submit}
        loading={busy}
        style={{ marginTop: spacing.xl }}
      />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    title: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.lg },
    input: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      color: colors.textPrimary,
      fontFamily: fonts.body,
      marginBottom: spacing.lg,
    },
    sectionLabel: { fontFamily: fonts.bodyMedium, color: colors.textSecondary, marginBottom: spacing.sm },
    typeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
    },
    dot: { width: 10, height: 10, borderRadius: 5 },
    typeLabel: { fontFamily: fonts.bodyMedium, color: colors.textPrimary, fontSize: 15 },
    typeBlurb: { fontFamily: fonts.body, color: colors.textSecondary, fontSize: 12, marginTop: 2 },
    submit: {
      backgroundColor: colors.live,
      borderRadius: radii.md,
      padding: spacing.md,
      alignItems: 'center',
      marginTop: spacing.xl,
    },
    submitText: { fontFamily: fonts.bodyMedium, color: colors.onLive, fontSize: 16 },
  });
}

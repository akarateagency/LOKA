import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { previewGroupByCode, joinGroupByCode } from '@/services/groups';
import { startLocationSharing, setAvailabilityStatus } from '@/services/location';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/Button';
import { radii, spacing, fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import type { GroupType, LocationPrecision } from '@/types';

const CONSENT_CONTENT: Record<
  GroupType,
  { tone: string; title: string; body: string; needsPrecisionChoice: boolean }
> = {
  famille: {
    tone: 'Chaleureux',
    title: 'Rejoindre {name}',
    body:
      "En rejoignant ce groupe famille, ta position exacte sera visible en direct et en " +
      'permanence par les autres membres — et tu verras la leur. C’est ce qui permet à ' +
      'chacun de se sentir rassuré et de savoir que tout va bien, sans avoir à s’appeler. ' +
      'Tu pourras désactiver le partage à tout moment depuis les réglages.',
    needsPrecisionChoice: false,
  },
  amis: {
    tone: 'Léger',
    title: 'Rejoindre {name}',
    body:
      "C'est totalement optionnel et ajustable : choisis ci-dessous si tes amis voient ta " +
      'position exacte ou seulement une zone approximative. Tu pourras changer d’avis quand ' +
      'tu veux, et quitter le groupe en un tap.',
    needsPrecisionChoice: true,
  },
  travail: {
    tone: 'Neutre',
    title: 'Rejoindre {name}',
    body:
      "Ce groupe ne partage jamais ta position GPS précise. Tes collègues voient uniquement " +
      'un statut de disponibilité (disponible / en réunion / hors ligne), et seulement entre ' +
      '8h et 17h en semaine par défaut. Rien n’est visible en dehors de ces horaires.',
    needsPrecisionChoice: false,
  },
  collaborateurs: {
    tone: 'Précis sur les limites',
    title: 'Rejoindre {name}',
    body:
      "Ce groupe partage un statut et une zone large (niveau ville), jamais ton point GPS " +
      'exact. Personne ici ne peut voir où tu te trouves précisément.',
    needsPrecisionChoice: false,
  },
};

export default function ConsentScreen() {
  const { groupId, code, created } = useLocalSearchParams<{
    groupId: string;
    code: string;
    created?: string;
  }>();
  const isCreator = created === 'true';
  const router = useRouter();
  const { colors, groupTypeColor } = useTheme();
  const styles = createStyles(colors);
  const [group, setGroup] = useState<{ id: string; name: string; type: GroupType } | null>(null);
  const [precisionChoice, setPrecisionChoice] = useState<LocationPrecision>('exact');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!code) return;
    previewGroupByCode(code).then(setGroup);
  }, [code]);

  if (!group) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.live} />
      </View>
    );
  }

  const content = CONSENT_CONTENT[group.type];
  const accent = groupTypeColor[group.type];

  const confirm = async () => {
    setBusy(true);
    try {
      await joinGroupByCode(
        code,
        group.type === 'amis' ? precisionChoice : undefined
      );

      if (group.type === 'travail') {
        await setAvailabilityStatus('disponible');
      } else {
        const result = await startLocationSharing();
        if (result.granted === 'denied') {
          Alert.alert(
            'Position non partagée',
            "Tu as refusé l'accès à ta position. Tu peux quand même utiliser le groupe, mais " +
              'ta position ne sera pas mise à jour tant que tu ne l’actives pas dans les réglages.'
          );
        } else if (result.granted === 'while_using') {
          Alert.alert(
            'Suivi en arrière-plan désactivé',
            'Seule la permission "pendant l’utilisation" a été accordée : ta position ne se ' +
              'mettra à jour que lorsque l’app est ouverte.'
          );
        }
      }

      router.replace(`/(app)/group/${group.id}/map`);
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <View style={[styles.badge, { backgroundColor: accent + '26' }]}>
        <Text style={[styles.badgeText, { color: accent }]}>{content.tone}</Text>
      </View>

      <Text style={styles.title}>
        {(isCreator ? 'Ton groupe {name}' : content.title).replace('{name}', group.name)}
      </Text>
      <Text style={styles.body}>{content.body}</Text>

      {content.needsPrecisionChoice && (
        <View style={styles.choiceRow}>
          {(['exact', 'approximatif'] as LocationPrecision[]).map((p) => (
            <Pressable
              key={p}
              style={[
                styles.choiceButton,
                precisionChoice === p && { borderColor: accent, backgroundColor: accent + '1A' },
              ]}
              onPress={() => setPrecisionChoice(p)}
            >
              <Text style={styles.choiceLabel}>
                {p === 'exact' ? 'Position exacte' : 'Zone approximative'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Button
        title={isCreator ? 'Continuer' : 'Rejoindre'}
        onPress={confirm}
        color={accent}
        loading={busy}
        style={{ marginTop: spacing.xl }}
      />
      <Pressable onPress={() => router.back()}>
        <Text style={styles.cancel}>Annuler</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg, justifyContent: 'center' },
    centered: { flex: 1, backgroundColor: colors.backgroundTop, alignItems: 'center', justifyContent: 'center' },
    badge: { alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radii.pill, marginBottom: spacing.md },
    badgeText: { fontFamily: fonts.bodyMedium, fontSize: 12 },
    title: { fontFamily: fonts.display, fontSize: 26, color: colors.textPrimary, marginBottom: spacing.md },
    body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
    choiceRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
    choiceButton: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.md,
      padding: spacing.md,
      alignItems: 'center',
    },
    choiceLabel: { fontFamily: fonts.bodyMedium, color: colors.textPrimary, fontSize: 13 },
    confirm: { borderRadius: radii.md, padding: spacing.md, alignItems: 'center', marginTop: spacing.xl },
    confirmText: { fontFamily: fonts.bodyMedium, fontSize: 16 },
    cancel: { textAlign: 'center', color: colors.textMuted, fontFamily: fonts.body, marginTop: spacing.md },
  });
}

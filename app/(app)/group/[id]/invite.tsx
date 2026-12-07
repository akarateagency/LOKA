import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Share, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { getGroup, buildInviteLink } from '@/services/groups';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/Button';
import { spacing, fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import type { Group } from '@/types';

export default function InviteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, groupTypeColor } = useTheme();
  const styles = createStyles(colors);
  const [group, setGroup] = useState<Group | null>(null);

  useEffect(() => {
    getGroup(id).then(setGroup).catch(() => {});
  }, [id]);

  if (!group) return null;

  const inviteLink = buildInviteLink(group.invite_code);
  const accent = groupTypeColor[group.type];

  const share = async () => {
    try {
      // Le partage natif propose Mail, Messages, WhatsApp, etc. — c'est ce
      // qui fait office d'"invitation par email" sans avoir besoin d'un
      // service d'envoi d'emails côté serveur.
      await Share.share({
        message: `Rejoins mon groupe "${group.name}" sur Loka : ${inviteLink}\n\nOu entre ce code dans l'app : ${group.invite_code}`,
      });
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← Retour</Text>
      </Pressable>
      <Text style={styles.title}>Inviter dans {group.name}</Text>
      <Text style={styles.subtitle}>
        Scanne, partage le lien, ou donne simplement le code — n'importe lequel des trois
        rejoint uniquement ce groupe.
      </Text>

      <View style={styles.qrCard}>
        <QRCode value={inviteLink} size={180} color="#0A0A0A" backgroundColor="#FFFFFF" />
      </View>

      <View style={styles.codeCard}>
        <Text style={styles.codeLabel}>Code d'invitation</Text>
        <Text style={[styles.code, { color: accent }]}>{group.invite_code}</Text>
      </View>

      <Button title="Partager l'invitation" onPress={share} color={accent} />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    back: { color: colors.textSecondary, fontFamily: fonts.body, marginBottom: spacing.sm },
    title: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary, marginBottom: spacing.xs },
    subtitle: {
      fontFamily: fonts.body,
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: spacing.lg,
      lineHeight: 19,
    },
    qrCard: {
      alignSelf: 'center',
      backgroundColor: '#FFFFFF',
      padding: spacing.md,
      borderRadius: radii.lg,
      marginBottom: spacing.lg,
    },
    codeCard: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    codeLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginBottom: spacing.xs },
    code: { fontFamily: fonts.display, fontSize: 32, letterSpacing: 6 },
    shareButton: { borderRadius: radii.md, padding: spacing.md, alignItems: 'center' },
    shareButtonText: { fontFamily: fonts.bodyMedium, fontSize: 16 },
  });
}

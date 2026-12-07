import { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { listMyGroups, type GroupWithMemberCount } from '@/services/groups';
import { useTheme } from '@/hooks/useTheme';
import { radii, spacing, fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import { signOut } from '@/hooks/useAuth';

const GROUP_TYPE_LABEL: Record<string, string> = {
  famille: 'Famille',
  amis: 'Amis',
  travail: 'Travail',
  collaborateurs: 'Collaborateurs',
};

export default function GroupsListScreen() {
  const router = useRouter();
  const { colors, groupTypeColor } = useTheme();
  const styles = createStyles(colors);
  const [groups, setGroups] = useState<GroupWithMemberCount[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listMyGroups()
        .then((g) => active && setGroups(g))
        .finally(() => active && setLoading(false));
      return () => {
        active = false;
      };
    }, [])
  );

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes groupes</Text>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          <Pressable onPress={() => router.push('/(app)/settings')}>
            <Text style={styles.headerLink}>Réglages</Text>
          </Pressable>
          <Pressable onPress={() => signOut()}>
            <Text style={styles.headerLink}>Déconnexion</Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={groups}
        keyExtractor={(g) => g.id}
        contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.xl }}
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.empty}>
              Aucun groupe pour l'instant. Crée-en un ou rejoins-en un avec un code.
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => router.push(`/(app)/group/${item.id}/map`)}
          >
            <View style={[styles.dot, { backgroundColor: groupTypeColor[item.type] }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.cardSubtitle}>
                {GROUP_TYPE_LABEL[item.type]} · {item.member_count} membre
                {item.member_count > 1 ? 's' : ''}
              </Text>
            </View>
          </Pressable>
        )}
      />

      <View style={styles.actions}>
        <Pressable
          style={[styles.actionButton, { backgroundColor: colors.live }]}
          onPress={() => router.push('/(app)/create-group')}
        >
          <Text style={[styles.actionButtonText, { color: colors.onLive }]}>Créer un groupe</Text>
        </Pressable>
        <Pressable
          style={[styles.actionButton, { backgroundColor: colors.surfaceAlt }]}
          onPress={() => router.push('/(app)/join')}
        >
          <Text style={[styles.actionButtonText, { color: colors.textPrimary }]}>Rejoindre</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    title: { fontFamily: fonts.display, fontSize: 28, color: colors.textPrimary },
    headerLink: { fontFamily: fonts.body, color: colors.textMuted, fontSize: 13 },
    empty: { fontFamily: fonts.body, color: colors.textSecondary, marginTop: spacing.xl, textAlign: 'center' },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    dot: { width: 12, height: 12, borderRadius: 6 },
    cardTitle: { fontFamily: fonts.bodyMedium, color: colors.textPrimary, fontSize: 16 },
    cardSubtitle: { fontFamily: fonts.body, color: colors.textSecondary, fontSize: 13, marginTop: 2 },
    actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
    actionButton: { flex: 1, borderRadius: radii.md, padding: spacing.md, alignItems: 'center' },
    actionButtonText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  });
}

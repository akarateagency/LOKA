import { View, Text, FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useGroupLocations } from '@/hooks/useGroupLocations';
import { MemberRow } from '@/components/MemberRow';
import { useTheme } from '@/hooks/useTheme';
import { spacing, fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function MembersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { members, loading } = useGroupLocations(id);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title}>Cercle</Text>
      <FlatList
        data={members}
        keyExtractor={(m) => m.user_id}
        renderItem={({ item }) => <MemberRow member={item} />}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>Aucun membre.</Text> : null}
      />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    title: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.lg },
    empty: { color: colors.textSecondary, fontFamily: fonts.body, textAlign: 'center', marginTop: spacing.xl },
  });
}

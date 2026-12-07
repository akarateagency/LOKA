import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { GroupMap } from '@/components/GroupMap';
import { useGroupLocations } from '@/hooks/useGroupLocations';
import { triggerManualSOS } from '@/services/alerts';
import { getGroup } from '@/services/groups';
import { listSavedPlaces } from '@/services/places';
import { SOSButton } from '@/components/SOSButton';
import { MemberRow } from '@/components/MemberRow';
import { useTheme } from '@/hooks/useTheme';
import { radii, spacing, fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import type { Group, SavedPlace } from '@/types';

export default function GroupMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, groupTypeColor } = useTheme();
  const styles = createStyles(colors);
  const [group, setGroup] = useState<Group | null>(null);
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const onAlert = useCallback((alert: any) => {
    Alert.alert(
      alert.type === 'manual_sos' ? 'SOS' : 'Alerte',
      `${alert.user_name ?? 'Un membre'} a signalé un problème.`
    );
  }, []);
  const { members, loading } = useGroupLocations(id, onAlert);

  useEffect(() => {
    getGroup(id).then(setGroup).catch(() => {});
    listSavedPlaces(id).then(setPlaces).catch(() => {});
  }, [id]);

  const membersWithLocation = members.filter((m) => m.lat != null && m.lng != null);
  const onlineCount = members.filter(
    (m) => m.updated_at && Date.now() - new Date(m.updated_at).getTime() < 15 * 60 * 1000
  ).length;

  const accent = group ? groupTypeColor[group.type] : colors.live;

  const handleSOSConfirm = async () => {
    try {
      await triggerManualSOS();
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <GroupMap members={membersWithLocation} places={places} accent={accent} />

      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <View style={styles.sheetHeader}>
          <View>
            <Text style={styles.sheetTitle}>{onlineCount} en ligne</Text>
            <Text style={[styles.groupName, { color: accent }]}>{group?.name ?? '...'}</Text>
          </View>
          <Pressable
            style={[styles.inviteButton, { backgroundColor: colors.surfaceAlt }]}
            onPress={() => router.push(`/(app)/group/${id}/invite`)}
          >
            <Text style={[styles.inviteText, { color: colors.textPrimary }]}>+ Inviter</Text>
          </Pressable>
        </View>

        {membersWithLocation.slice(0, 3).map((m) => (
          <MemberRow key={m.user_id} member={m} />
        ))}
        {!loading && membersWithLocation.length === 0 && (
          <Text style={{ color: colors.textSecondary, fontFamily: fonts.body, textAlign: 'center' }}>
            Personne ne partage sa position pour l'instant.
          </Text>
        )}
      </View>

      <View style={styles.sosWrap}>
        <SOSButton onConfirm={handleSOSConfirm} />
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    sheet: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: colors.surface,
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
      padding: spacing.lg,
      paddingTop: spacing.sm,
      borderColor: colors.border,
      borderWidth: 1,
      gap: spacing.xs,
    },
    sheetHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: 'center',
      marginBottom: spacing.sm,
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: spacing.sm,
    },
    sheetTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.textPrimary },
    groupName: { fontFamily: fonts.bodyMedium, fontSize: 13, marginTop: 2 },
    inviteButton: { borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
    inviteText: { fontFamily: fonts.bodyMedium, fontSize: 13 },
    sosWrap: { position: 'absolute', bottom: 220, right: spacing.lg },
  });
}

import { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { listGroupAlerts } from '@/services/alerts';
import { useGroupAlerts } from '@/hooks/useGroupLocations';
import { useTheme } from '@/hooks/useTheme';
import { spacing, fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import type { AlertRow } from '@/types';

const ALERT_LABEL: Record<AlertRow['type'], string> = {
  manual_sos: 'SOS déclenché',
  accident: 'Accident détecté',
  overspeed: 'Excès de vitesse',
  geofence_in: 'Entrée dans un lieu',
  geofence_out: 'Sortie d\'un lieu',
};

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  if (mins < 1440) return `il y a ${Math.round(mins / 60)} h`;
  return `il y a ${Math.round(mins / 1440)} j`;
}

export default function NotificationsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listGroupAlerts(id)
        .then((a) => active && setAlerts(a))
        .finally(() => active && setLoading(false));
      return () => {
        active = false;
      };
    }, [id])
  );

  useGroupAlerts(
    id,
    useCallback((alert: any) => {
      setAlerts((prev) => [
        {
          id: alert.alert_id,
          user_id: alert.user_id,
          type: alert.type,
          group_ids: [id],
          lat: alert.lat,
          lng: alert.lng,
          created_at: alert.created_at,
          resolved: false,
        },
        ...prev,
      ]);
    }, [id])
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title}>Notifications</Text>
      <FlatList
        data={alerts}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ gap: spacing.sm }}
        renderItem={({ item }) => {
          const isUrgent = item.type === 'manual_sos' || item.type === 'accident';
          return (
            <View style={[styles.card, isUrgent && { borderColor: colors.danger + '55' }]}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: isUrgent ? colors.danger : colors.live },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{ALERT_LABEL[item.type] ?? item.type}</Text>
                <Text style={styles.meta}>{timeAgo(item.created_at)}</Text>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          !loading ? <Text style={styles.empty}>Aucune notification pour l'instant.</Text> : null
        }
      />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    title: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.lg },
    card: {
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
    label: { fontFamily: fonts.bodyMedium, color: colors.textPrimary, fontSize: 14 },
    meta: { fontFamily: fonts.body, color: colors.textSecondary, fontSize: 12, marginTop: 2 },
    empty: { color: colors.textSecondary, fontFamily: fonts.body, textAlign: 'center', marginTop: spacing.xl },
  });
}

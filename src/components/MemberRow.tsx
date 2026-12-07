import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { spacing, fonts, radii } from '@/theme/tokens';
import type { VisibleMemberLocation } from '@/types';

/** Heuristique simple label -> emoji, purement cosmétique (le texte reste la source de vérité). */
function placeEmoji(label: string | null): string | null {
  if (!label) return null;
  const l = label.toLowerCase();
  if (l.includes('maison') || l.includes('home')) return '🏠';
  if (l.includes('école') || l.includes('ecole') || l.includes('school')) return '🎒';
  if (l.includes('bureau') || l.includes('travail') || l.includes('office')) return '💼';
  if (l.includes('salle') || l.includes('sport') || l.includes('gym')) return '💪';
  if (l.includes('resto') || l.includes('café') || l.includes('cafe') || l.includes('mcdonald'))
    return '🍔';
  if (l.includes('déplacement') || l.includes('deplacement')) return '📍';
  return null;
}

function timeAgo(iso: string | null) {
  if (!iso) return 'jamais';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `${mins} min`;
  return `${Math.round(mins / 60)} h`;
}

interface Props {
  member: VisibleMemberLocation;
  onPress?: () => void;
}

export function MemberRow({ member, onPress }: Props) {
  const { colors } = useTheme();
  const initials = (member.name ?? '?').slice(0, 2).toUpperCase();
  const isOnline =
    !!member.updated_at && Date.now() - new Date(member.updated_at).getTime() < 15 * 60 * 1000;
  const emoji = placeEmoji(member.place_label);
  const placeOrStatus =
    member.place_label ?? (member.status ? member.status.replace('_', ' ') : null);

  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.avatarWrap}>
        <View style={[styles.avatar, { backgroundColor: colors.surfaceAlt }]}>
          {member.avatar_url ? (
            <Image source={{ uri: member.avatar_url }} style={styles.avatarImage} />
          ) : (
            <Text style={[styles.initials, { color: colors.textPrimary }]}>{initials}</Text>
          )}
        </View>
        {isOnline && (
          <View style={[styles.onlineDot, { backgroundColor: colors.live, borderColor: colors.surface }]} />
        )}
      </View>

      <View style={{ flex: 1 }}>
        <Text style={[styles.name, { color: colors.textPrimary }]}>{member.name ?? 'Membre'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
          {placeOrStatus && (
            <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
              {placeOrStatus} {emoji ?? ''}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <View style={[styles.tinyDot, { backgroundColor: colors.live }]} />
          <Text style={[styles.timeText, { color: colors.textMuted }]}>{timeAgo(member.updated_at)}</Text>
        </View>
      </View>

      {member.battery_level != null && (
        <Text style={[styles.battery, { color: colors.textSecondary }]}>{member.battery_level}%</Text>
      )}
      {onPress && <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  avatarWrap: { position: 'relative' },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 48, height: 48 },
  initials: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  onlineDot: {
    position: 'absolute',
    right: -1,
    top: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  name: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  meta: { fontFamily: fonts.body, fontSize: 13 },
  tinyDot: { width: 5, height: 5, borderRadius: 2.5 },
  timeText: { fontFamily: fonts.body, fontSize: 11 },
  battery: { fontFamily: fonts.body, fontSize: 13 },
  chevron: { fontFamily: fonts.body, fontSize: 20 },
});

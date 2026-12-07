import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MapView, { Marker, Circle } from 'react-native-maps';
import { PulseMarker } from '@/components/PulseMarker';
import { useTheme } from '@/hooks/useTheme';
import { radii, spacing, fonts } from '@/theme/tokens';
import type { GroupMapProps } from './types';

/**
 * Carte native (iOS/Android) — react-native-maps. Metro résout ce fichier
 * sur mobile et index.web.tsx sur le web, donc react-native-maps n'est
 * jamais importé côté web (il ne compile pas en web).
 */
export function GroupMap({ members, places, accent }: GroupMapProps) {
  const { colors } = useTheme();

  return (
    <MapView
      style={{ flex: 1 }}
      initialRegion={{
        latitude: members[0]?.lat ?? 48.8566,
        longitude: members[0]?.lng ?? 2.3522,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      }}
    >
      {places.map((place) => (
        <React.Fragment key={place.id}>
          <Marker coordinate={{ latitude: place.lat, longitude: place.lng }} anchor={{ x: 0.5, y: 1 }}>
            <View style={[styles.placeMarker, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.placeMarkerText, { color: colors.textPrimary }]}>{place.label}</Text>
            </View>
          </Marker>
          <Circle
            center={{ latitude: place.lat, longitude: place.lng }}
            radius={place.radius_m}
            strokeColor={accent + '55'}
            fillColor={accent + '18'}
          />
        </React.Fragment>
      ))}
      {members.map((m) => (
        <Marker key={m.user_id} coordinate={{ latitude: m.lat!, longitude: m.lng! }} anchor={{ x: 0.5, y: 0.5 }}>
          <PulseMarker
            label={(m.name ?? '?').slice(0, 2).toUpperCase()}
            avatarUrl={m.avatar_url}
            placeLabel={m.place_label}
            color={accent}
          />
        </Marker>
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  placeMarker: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  placeMarkerText: { fontFamily: fonts.bodyMedium, fontSize: 11 },
});

import { useCallback, useState } from 'react';
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { listSavedPlaces, createSavedPlace, deleteSavedPlace } from '@/services/places';
import { useTheme } from '@/hooks/useTheme';
import { spacing, fonts, radii } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';
import type { SavedPlace } from '@/types';

const SUGGESTIONS = ['Maison', 'École', 'Bureau', 'Salle de sport', 'Restaurant'];

export default function PlacesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listSavedPlaces(id).then((p) => active && setPlaces(p));
      return () => {
        active = false;
      };
    }, [id])
  );

  const addAtCurrentLocation = async () => {
    if (!label.trim()) return;
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert('Position requise', "Autorise l'accès à ta position pour enregistrer ce lieu.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const place = await createSavedPlace(
        id,
        label.trim(),
        loc.coords.latitude,
        loc.coords.longitude,
        150
      );
      setPlaces((prev) => [...prev, place]);
      setLabel('');
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = (placeId: string) => {
    Alert.alert('Supprimer ce lieu ?', '', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteSavedPlace(placeId);
          setPlaces((prev) => prev.filter((p) => p.id !== placeId));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← Retour</Text>
      </Pressable>
      <Text style={styles.title}>Lieux</Text>
      <Text style={styles.subtitle}>
        Ces lieux servent à afficher "à la maison", "à l'école"... à côté de la position en
        direct des membres, et aux alertes d'entrée/sortie pour les groupes famille.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Nom du lieu (ex: Maison)"
        placeholderTextColor={colors.textMuted}
        value={label}
        onChangeText={setLabel}
      />
      <View style={styles.suggestions}>
        {SUGGESTIONS.map((s) => (
          <Pressable key={s} style={styles.suggestionChip} onPress={() => setLabel(s)}>
            <Text style={styles.suggestionText}>{s}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.addButton} onPress={addAtCurrentLocation} disabled={busy || !label.trim()}>
        <Text style={styles.addButtonText}>
          {busy ? '...' : "Ajouter à ma position actuelle"}
        </Text>
      </Pressable>

      <FlatList
        data={places}
        keyExtractor={(p) => p.id}
        style={{ marginTop: spacing.lg }}
        contentContainerStyle={{ gap: spacing.sm }}
        renderItem={({ item }) => (
          <View style={styles.placeRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.placeLabel}>{item.label}</Text>
              <Text style={styles.placeMeta}>Rayon {item.radius_m} m</Text>
            </View>
            <Pressable onPress={() => remove(item.id)}>
              <Text style={styles.removeText}>Supprimer</Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Aucun lieu enregistré pour l'instant.</Text>}
      />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    back: { color: colors.textSecondary, fontFamily: fonts.body, marginBottom: spacing.sm },
    title: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.xs },
    subtitle: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: spacing.lg, lineHeight: 19 },
    input: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      color: colors.textPrimary,
      fontFamily: fonts.body,
      marginBottom: spacing.sm,
    },
    suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
    suggestionChip: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: radii.pill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
    },
    suggestionText: { fontFamily: fonts.body, color: colors.textSecondary, fontSize: 12 },
    addButton: {
      backgroundColor: colors.live,
      borderRadius: radii.md,
      padding: spacing.md,
      alignItems: 'center',
    },
    addButtonText: { fontFamily: fonts.bodyMedium, color: colors.onLive, fontSize: 15 },
    placeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
    },
    placeLabel: { fontFamily: fonts.bodyMedium, color: colors.textPrimary, fontSize: 15 },
    placeMeta: { fontFamily: fonts.body, color: colors.textSecondary, fontSize: 12, marginTop: 2 },
    removeText: { fontFamily: fonts.body, color: colors.danger, fontSize: 13 },
    empty: { color: colors.textSecondary, fontFamily: fonts.body, textAlign: 'center', marginTop: spacing.lg },
  });
}

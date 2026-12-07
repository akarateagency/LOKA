import { supabase } from '@/lib/supabase';
import type { SavedPlace } from '@/types';

export async function listSavedPlaces(groupId: string): Promise<SavedPlace[]> {
  const { data, error } = await supabase
    .from('saved_places')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createSavedPlace(
  groupId: string,
  label: string,
  lat: number,
  lng: number,
  radiusM: number = 150
): Promise<SavedPlace> {
  const { data, error } = await supabase
    .from('saved_places')
    .insert({ group_id: groupId, label, lat, lng, radius_m: radiusM })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSavedPlace(placeId: string) {
  const { error } = await supabase.from('saved_places').delete().eq('id', placeId);
  if (error) throw error;
}

/**
 * Lieux à surveiller pour le géofencing entrée/sortie — uniquement ceux
 * appartenant à un groupe où `geofence_alerts_enabled` est vrai (famille par
 * défaut). RLS filtre déjà aux groupes dont l'utilisateur est membre.
 */
export async function listMyGeofencePlaces(): Promise<
  Array<SavedPlace & { geofence_alerts_enabled: boolean }>
> {
  const { data, error } = await supabase
    .from('saved_places')
    .select('*, groups!inner(geofence_alerts_enabled)')
    .eq('groups.geofence_alerts_enabled', true);
  if (error) throw error;
  return (data ?? []).map((row: any) => ({ ...row, geofence_alerts_enabled: true }));
}

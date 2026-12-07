import * as Location from 'expo-location';
import { supabase } from '@/lib/supabase';
import type { AlertRow } from '@/types';

/**
 * Appui long "problème" — accessible depuis la carte quel que soit le groupe
 * affiché. Prend un point GPS immédiat en haute précision (on ne veut pas
 * attendre le prochain tick de l'intervalle adaptatif pour une urgence), puis
 * délègue à trigger_manual_sos() qui calcule côté serveur la liste des
 * groupes destinataires (famille + amis uniquement, jamais travail/
 * collaborateurs) et bypass toute restriction horaire.
 */
export async function triggerManualSOS(): Promise<AlertRow> {
  const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });

  const { data, error } = await supabase.rpc('trigger_manual_sos', {
    p_lat: loc.coords.latitude,
    p_lng: loc.coords.longitude,
  });

  if (error) throw error;
  return data;
}

export async function resolveAlert(alertId: string) {
  const { error } = await supabase.from('alerts').update({ resolved: true }).eq('id', alertId);
  if (error) throw error;
}

/** Historique des alertes visibles pour ce groupe (RLS filtre déjà aux groupes destinataires). */
export async function listGroupAlerts(groupId: string): Promise<AlertRow[]> {
  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .contains('group_ids', [groupId])
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

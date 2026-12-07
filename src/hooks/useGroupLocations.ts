import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import type { AvailabilityStatus, VisibleMemberLocation } from '@/types';

/**
 * Positions (déjà filtrées côté serveur selon la politique du groupe) pour
 * tous les membres d'un groupe, tenues à jour en temps réel via le canal
 * broadcast `group:<groupId>` (voir supabase/schema.sql — broadcast_location_update).
 *
 * `onAlert` est optionnel : le passer ici plutôt que d'appeler `useGroupAlerts`
 * en parallèle sur le même groupId évite d'ouvrir deux souscriptions Realtime
 * distinctes au même topic (ex: map.tsx a besoin des deux à la fois).
 */
export function useGroupLocations(groupId: string | undefined, onAlert?: (alert: any) => void) {
  const [members, setMembers] = useState<VisibleMemberLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const onAlertRef = useRef(onAlert);
  onAlertRef.current = onAlert;

  const refetch = useCallback(async () => {
    if (!groupId) return;
    const { data, error: rpcError } = await supabase.rpc('get_group_locations', {
      p_group_id: groupId,
    });
    if (rpcError) {
      setError(rpcError);
      return;
    }
    setMembers(data ?? []);
  }, [groupId]);

  useEffect(() => {
    if (!groupId) return;
    let active = true;

    setLoading(true);
    refetch().finally(() => active && setLoading(false));

    const channel = supabase
      .channel(`group:${groupId}`, { config: { private: true } })
      .on('broadcast', { event: 'location_update' }, (payload) => {
        const update = payload.payload as {
          user_id: string;
          lat: number | null;
          lng: number | null;
          accuracy: number | null;
          status: AvailabilityStatus | null;
          battery_level: number | null;
          place_label: string | null;
          updated_at: string;
        };
        setMembers((prev) =>
          prev.map((m) => (m.user_id === update.user_id ? { ...m, ...update } : m))
        );
      })
      .on('broadcast', { event: 'alert' }, (payload) => onAlertRef.current?.(payload.payload))
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [groupId, refetch]);

  return { members, loading, error, refetch };
}

/** Écoute les alertes (SOS, accident, geofence...) diffusées sur le canal du groupe. */
export function useGroupAlerts(groupId: string | undefined, onAlert: (alert: any) => void) {
  useEffect(() => {
    if (!groupId) return;
    const channel = supabase
      .channel(`group:${groupId}`, { config: { private: true } })
      .on('broadcast', { event: 'alert' }, (payload) => onAlert(payload.payload))
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, onAlert]);
}

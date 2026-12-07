import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Battery from 'expo-battery';
import { supabase } from '@/lib/supabase';
import { listMyGeofencePlaces } from '@/services/places';
import type { SavedPlace } from '@/types';

export const LOCATION_TASK_NAME = 'loka-background-location-task';

// Fréquence adaptative : rapide en mouvement, lente à l'arrêt (économie batterie).
const MOVING_INTERVAL_MS = 15_000; // 15s
const STATIONARY_INTERVAL_MS = 120_000; // 2 min
const MOVING_DISTANCE_M = 20;
const STATIONARY_DISTANCE_M = 50;
const STOP_SPEED_MS = 0.6; // ~2 km/h — en dessous, on considère "à l'arrêt"

let currentMode: 'moving' | 'stationary' = 'moving';

// Défini au niveau module (requis par expo-task-manager, doit rester en dehors
// de tout composant React et être chargé tôt — voir app/_layout.tsx).
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.warn('[loka] background location task error', error.message);
    return;
  }

  const { locations } = (data ?? {}) as { locations: Location.LocationObject[] };
  const latest = locations?.[locations.length - 1];
  if (!latest) return;

  await upsertLocation(latest);
  await checkGeofenceTransitions(latest);
  await maybeAdaptFrequency(latest);
});

async function upsertLocation(loc: Location.LocationObject) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return;

  const batteryLevel = await Battery.getBatteryLevelAsync().catch(() => -1);

  const { error } = await supabase.from('locations').upsert({
    user_id: userData.user.id,
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
    accuracy: loc.coords.accuracy ?? null,
    speed: loc.coords.speed != null && loc.coords.speed >= 0 ? loc.coords.speed : null,
    battery_level: batteryLevel >= 0 ? Math.round(batteryLevel * 100) : null,
    updated_at: new Date().toISOString(),
  });

  if (error) console.warn('[loka] failed to upsert location', error.message);
}

// Cache en mémoire du process — suffisant pour la durée de vie de la tâche
// background ; se re-peuple tout seul si la tâche est relancée à froid par l'OS.
let geofenceCache: SavedPlace[] | null = null;
let geofenceCacheAt = 0;
const GEOFENCE_CACHE_TTL_MS = 5 * 60_000; // 5 min — les lieux changent rarement
const insideState = new Map<string, boolean>(); // placeId -> était dedans au dernier check

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const dLat = (lat1 - lat2) * 111320;
  const dLng = (lng1 - lng2) * 111320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

async function checkGeofenceTransitions(loc: Location.LocationObject) {
  try {
    const now = Date.now();
    if (!geofenceCache || now - geofenceCacheAt > GEOFENCE_CACHE_TTL_MS) {
      geofenceCache = await listMyGeofencePlaces();
      geofenceCacheAt = now;
    }

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    for (const place of geofenceCache) {
      const dist = distanceMeters(loc.coords.latitude, loc.coords.longitude, place.lat, place.lng);
      const isInside = dist <= place.radius_m;
      const wasInside = insideState.get(place.id) ?? false;

      if (isInside !== wasInside) {
        insideState.set(place.id, isInside);
        await supabase.from('alerts').insert({
          user_id: userData.user.id,
          type: isInside ? 'geofence_in' : 'geofence_out',
          group_ids: [place.group_id],
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
        });
      }
    }
  } catch (e: any) {
    // Le géofencing est une amélioration, pas un chemin critique : on log et
    // on continue plutôt que de faire échouer toute la tâche background.
    console.warn('[loka] geofence check failed', e.message);
  }
}

async function maybeAdaptFrequency(loc: Location.LocationObject) {
  const speed = loc.coords.speed ?? -1; // m/s ; -1 si inconnu -> on ne change rien
  if (speed < 0) return;

  const nextMode: typeof currentMode = speed < STOP_SPEED_MS ? 'stationary' : 'moving';
  if (nextMode === currentMode) return;

  currentMode = nextMode;
  await restartWatcherForCurrentMode();
}

async function restartWatcherForCurrentMode() {
  const isRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME).catch(
    () => false
  );
  if (isRunning) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
  }

  await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: currentMode === 'moving' ? MOVING_INTERVAL_MS : STATIONARY_INTERVAL_MS,
    distanceInterval: currentMode === 'moving' ? MOVING_DISTANCE_M : STATIONARY_DISTANCE_M,
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: 'Loka',
      notificationBody: 'Partage de position actif',
      notificationColor: '#35E0C1',
    },
  });
}

export async function requestForegroundPermission() {
  return Location.requestForegroundPermissionsAsync();
}

export async function requestBackgroundPermission() {
  return Location.requestBackgroundPermissionsAsync();
}

export async function getPermissionStatus() {
  const fg = await Location.getForegroundPermissionsAsync();
  const bg = await Location.getBackgroundPermissionsAsync();
  return { foreground: fg.status, background: bg.status };
}

/**
 * À appeler au lancement de l'app (voir app/_layout.tsx). Si la permission
 * "always" a déjà été accordée lors d'une session précédente, relance le
 * suivi en arrière-plan automatiquement — sans ça, tuer puis rouvrir l'app
 * ne reprenait le partage de position qu'après un nouveau passage par
 * l'écran de consentement, ce qui n'a pas de sens une fois déjà autorisé.
 */
export async function resumeLocationSharingIfAuthorized(): Promise<boolean> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return false;

  const { background } = await getPermissionStatus();
  if (background !== 'granted') return false;

  const alreadyRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME).catch(
    () => false
  );
  if (!alreadyRunning) {
    currentMode = 'moving';
    await restartWatcherForCurrentMode();
  }
  return true;
}

/**
 * À appeler UNIQUEMENT après validation de l'écran de consentement custom
 * (voir app/(app)/consent/[groupId].tsx) — jamais avant. Demande d'abord
 * "while using", puis "always", conformément aux guidelines iOS/Android qui
 * exigent un premier accord "while using" avant de proposer "always".
 */
export async function startLocationSharing(): Promise<{
  granted: 'always' | 'while_using' | 'denied';
}> {
  const fg = await requestForegroundPermission();
  if (fg.status !== 'granted') return { granted: 'denied' };

  const bg = await requestBackgroundPermission();

  if (bg.status === 'granted') {
    currentMode = 'moving';
    await restartWatcherForCurrentMode();
    return { granted: 'always' };
  }

  // Fallback : permission "while using" seulement -> pas de tracking auto en
  // arrière-plan, l'app devra proposer un partage ponctuel/manuel à la place
  // (voir shareLocationOnce ci-dessous, à brancher sur un rappel/notification).
  return { granted: 'while_using' };
}

export async function stopLocationSharing() {
  const isRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME).catch(
    () => false
  );
  if (isRunning) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
  }
}

/** Fallback "while using" : un point ponctuel, à déclencher manuellement (pas de background). */
export async function shareLocationOnce() {
  const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  await upsertLocation(loc);
  return loc;
}

/** Statut manuel pour les groupes "travail" (disponible / en_reunion / hors_ligne). */
export async function setAvailabilityStatus(
  status: 'disponible' | 'en_reunion' | 'hors_ligne'
) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return;
  await supabase.from('locations').upsert({
    user_id: userData.user.id,
    status,
    updated_at: new Date().toISOString(),
  });
}

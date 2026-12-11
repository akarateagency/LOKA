import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GroupMapProps } from './types';
import type { VisibleMemberLocation, SavedPlace } from '@/types';

/**
 * Carte web (react-leaflet / OpenStreetMap). Metro résout ce fichier sur le
 * web à la place de index.native.tsx, donc react-native-maps (qui ne compile
 * pas en web) n'est jamais chargé ici.
 *
 * Les markers sont construits en HTML via L.divIcon pour coller à l'identité
 * Loka (avatar rond + pastille, pilule de lieu) plutôt que les pins Leaflet
 * par défaut.
 */

// Anneaux concentriques "live" : injectés une seule fois.
let pulseCssInjected = false;
function ensurePulseCss() {
  if (pulseCssInjected || typeof document === 'undefined') return;
  pulseCssInjected = true;
  const el = document.createElement('style');
  el.textContent =
    '@keyframes loka-pulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(2.6);opacity:0}}' +
    '.loka-ring{position:absolute;inset:0;border-radius:50%;border:2px solid var(--loka-accent);animation:loka-pulse 2.4s ease-out infinite;pointer-events:none}' +
    '.loka-ring.r2{animation-delay:1.2s}';
  document.head.appendChild(el);
}

function memberIcon(m: VisibleMemberLocation, accent: string) {
  ensurePulseCss();
  const initials = (m.name ?? '?').slice(0, 2).toUpperCase();
  const inner = m.avatar_url
    ? `<img src="${m.avatar_url}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;display:block" />`
    : `<div style="width:36px;height:36px;border-radius:50%;background:${accent};color:#12100E;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;font-family:sans-serif">${initials}</div>`;
  const place = m.place_label
    ? `<div style="margin-top:3px;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:999px;padding:1px 7px;font-size:10px;font-family:sans-serif;color:#111;white-space:nowrap">${m.place_label}</div>`
    : '';
  return L.divIcon({
    html: `<div style="display:flex;flex-direction:column;align-items:center">
      <div style="position:relative;padding:3px;background:${accent}33;border-radius:50%;--loka-accent:${accent}"><span class="loka-ring"></span><span class="loka-ring r2"></span><div style="position:relative">${inner}</div></div>${place}</div>`,
    className: '',
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  });
}

function placeIcon(place: SavedPlace) {
  return L.divIcon({
    html: `<div style="background:#fff;border:1px solid rgba(0,0,0,0.12);border-radius:999px;padding:2px 8px;font-size:11px;font-weight:600;font-family:sans-serif;color:#111;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.15)">${place.label}</div>`,
    className: '',
    iconSize: [80, 22],
    iconAnchor: [40, 22],
  });
}

function FitBounds({ members }: { members: VisibleMemberLocation[] }) {
  const map = useMap();
  useEffect(() => {
    if (members.length === 0) return;
    const pts = members.map((m) => [m.lat as number, m.lng as number] as [number, number]);
    if (pts.length === 1) {
      map.setView(pts[0], 15);
    } else {
      map.fitBounds(pts, { padding: [60, 60], maxZoom: 15 });
    }
  }, [members, map]);
  return null;
}

export function GroupMap({ members, places, accent }: GroupMapProps) {
  const center: [number, number] = members[0]
    ? [members[0].lat as number, members[0].lng as number]
    : [48.8566, 2.3522];

  return (
    <MapContainer
      center={center}
      zoom={13}
      style={{ width: '100%', height: '100%' }}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds members={members} />
      {places.map((place) => (
        <div key={place.id}>
          <Circle
            center={[place.lat, place.lng]}
            radius={place.radius_m}
            pathOptions={{ color: accent, fillColor: accent, fillOpacity: 0.1, weight: 1 }}
          />
          <Marker position={[place.lat, place.lng]} icon={placeIcon(place)} />
        </div>
      ))}
      {members.map((m) => (
        <Marker
          key={m.user_id}
          position={[m.lat as number, m.lng as number]}
          icon={memberIcon(m, accent)}
        />
      ))}
    </MapContainer>
  );
}

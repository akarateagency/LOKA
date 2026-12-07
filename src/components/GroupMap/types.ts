import type { VisibleMemberLocation, SavedPlace } from '@/types';

export interface GroupMapProps {
  members: VisibleMemberLocation[]; // uniquement ceux avec lat/lng non null
  places: SavedPlace[];
  accent: string;
}

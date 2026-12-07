export type {
  GroupType,
  LocationPrecision,
  MemberRole,
  AvailabilityStatus,
  AlertType,
  PrecisionSchedule,
  Database,
} from './database';

import type { Database } from './database';

export type Group = Database['public']['Tables']['groups']['Row'];
export type GroupMember = Database['public']['Tables']['group_members']['Row'];
export type UserProfile = Database['public']['Tables']['users']['Row'];
export type LocationRow = Database['public']['Tables']['locations']['Row'];
export type SavedPlace = Database['public']['Tables']['saved_places']['Row'];
export type AlertRow = Database['public']['Tables']['alerts']['Row'];

/** Row shape returned by the `get_group_locations` RPC (already precision-redacted server-side). */
export type VisibleMemberLocation =
  Database['public']['Functions']['get_group_locations']['Returns'][number];

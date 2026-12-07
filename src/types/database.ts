// Hand-written mirror of supabase/schema.sql.
// Once the Supabase project is linked, regenerate with:
//   npx supabase gen types typescript --linked > src/types/database.ts
// and re-add the `Functions` block below by hand if the CLI drops comments.

export type GroupType = 'famille' | 'travail' | 'amis' | 'collaborateurs';
export type LocationPrecision = 'exact' | 'approximatif' | 'statut_seulement';
export type MemberRole = 'owner' | 'admin' | 'member';
export type AvailabilityStatus = 'disponible' | 'en_reunion' | 'hors_ligne';
export type AlertType = 'geofence_in' | 'geofence_out' | 'overspeed' | 'accident' | 'manual_sos';

export interface PrecisionSchedule {
  days: Array<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'>;
  start: string; // "HH:mm"
  end: string; // "HH:mm"
}

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          name: string | null;
          avatar_url: string | null;
          phone: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['users']['Row']> & { id: string };
        Update: Partial<Database['public']['Tables']['users']['Row']>;
        Relationships: [];
      };
      groups: {
        Row: {
          id: string;
          name: string;
          type: GroupType;
          invite_code: string;
          created_by: string;
          location_precision: LocationPrecision;
          precision_radius_m: number | null;
          precision_schedule: PrecisionSchedule | null;
          geofence_alerts_enabled: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['groups']['Row']> & {
          name: string;
          type: GroupType;
          created_by: string;
        };
        Update: Partial<Database['public']['Tables']['groups']['Row']>;
        Relationships: [];
      };
      group_members: {
        Row: {
          group_id: string;
          user_id: string;
          role: MemberRole;
          location_precision_override: LocationPrecision | null;
          joined_at: string;
        };
        Insert: Partial<Database['public']['Tables']['group_members']['Row']> & {
          group_id: string;
          user_id: string;
        };
        Update: Partial<Database['public']['Tables']['group_members']['Row']>;
        Relationships: [];
      };
      locations: {
        Row: {
          user_id: string;
          lat: number | null;
          lng: number | null;
          accuracy: number | null;
          speed: number | null;
          status: AvailabilityStatus | null;
          battery_level: number | null;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['locations']['Row']> & { user_id: string };
        Update: Partial<Database['public']['Tables']['locations']['Row']>;
        Relationships: [];
      };
      saved_places: {
        Row: {
          id: string;
          group_id: string;
          label: string;
          lat: number;
          lng: number;
          radius_m: number;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['saved_places']['Row']> & {
          group_id: string;
          label: string;
          lat: number;
          lng: number;
        };
        Update: Partial<Database['public']['Tables']['saved_places']['Row']>;
        Relationships: [];
      };
      alerts: {
        Row: {
          id: string;
          user_id: string;
          type: AlertType;
          group_ids: string[];
          lat: number | null;
          lng: number | null;
          created_at: string;
          resolved: boolean;
        };
        Insert: Partial<Database['public']['Tables']['alerts']['Row']> & {
          user_id: string;
          type: AlertType;
        };
        Update: Partial<Database['public']['Tables']['alerts']['Row']>;
        Relationships: [];
      };
    };
    Views: {};
    Functions: {
      get_group_locations: {
        Args: { p_group_id: string };
        Returns: Array<{
          user_id: string;
          name: string | null;
          avatar_url: string | null;
          lat: number | null;
          lng: number | null;
          accuracy: number | null;
          status: AvailabilityStatus | null;
          battery_level: number | null;
          place_label: string | null;
          updated_at: string | null;
        }>;
      };
      join_group: {
        Args: { p_invite_code: string; p_precision_choice: LocationPrecision | null };
        Returns: Database['public']['Tables']['groups']['Row'];
      };
      preview_group_by_code: {
        Args: { p_invite_code: string };
        Returns: Array<{ id: string; name: string; type: GroupType }>;
      };
      trigger_manual_sos: {
        Args: { p_lat: number; p_lng: number };
        Returns: Database['public']['Tables']['alerts']['Row'];
      };
    };
  };
}

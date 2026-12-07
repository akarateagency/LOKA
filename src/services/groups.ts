import { supabase } from '@/lib/supabase';
import type { Group, GroupType, LocationPrecision } from '@/types';

export interface GroupWithMemberCount extends Group {
  member_count: number;
}

/** Liste des groupes de l'utilisateur courant, avec nombre de membres. */
export async function listMyGroups(): Promise<GroupWithMemberCount[]> {
  const { data, error } = await supabase
    .from('groups')
    .select('*, group_members(count)')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((g: any) => ({
    ...g,
    member_count: g.group_members?.[0]?.count ?? 0,
  }));
}

export async function createGroup(name: string, type: GroupType): Promise<Group> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) throw userError ?? new Error('not_authenticated');

  const { data, error } = await supabase
    .from('groups')
    .insert({ name, type, created_by: userData.user.id })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Rejoint un groupe via son code d'invitation à 6 caractères.
 * `precisionChoice` n'a de sens que pour les groupes de type "amis"
 * (exact vs approximatif choisi par l'utilisateur à l'entrée) — la RPC
 * l'ignore silencieusement pour les autres types.
 */
export async function joinGroupByCode(
  inviteCode: string,
  precisionChoice?: LocationPrecision
): Promise<Group> {
  const { data, error } = await supabase.rpc('join_group', {
    p_invite_code: inviteCode.trim().toUpperCase(),
    p_precision_choice: precisionChoice ?? null,
  });

  if (error) throw error;
  return data;
}

/** Prévisualise un groupe par code AVANT d'y adhérer (pour l'écran de consentement). */
export async function previewGroupByCode(
  inviteCode: string
): Promise<{ id: string; name: string; type: GroupType } | null> {
  const { data, error } = await supabase.rpc('preview_group_by_code', {
    p_invite_code: inviteCode.trim().toUpperCase(),
  });
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function leaveGroup(groupId: string) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('not_authenticated');

  const { error } = await supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userData.user.id);

  if (error) throw error;
}

export async function getGroup(groupId: string): Promise<Group> {
  const { data, error } = await supabase.from('groups').select('*').eq('id', groupId).single();
  if (error) throw error;
  return data;
}

/** Contenu encodé dans le QR code d'invitation (aussi utilisable comme deep link). */
export function buildInviteLink(inviteCode: string): string {
  return `loka://join?code=${inviteCode}`;
}

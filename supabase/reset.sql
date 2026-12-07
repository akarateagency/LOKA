-- ============================================================================
-- LOKA — reset complet (usage développement uniquement)
-- ============================================================================
-- À exécuter AVANT schema.sql si tu n'es pas sûr de l'état actuel de ta base.
-- Increvable par construction : chaque DROP est enveloppé dans un bloc qui
-- avale l'erreur si l'objet (ou la table qu'il référence) n'a jamais existé —
-- contrairement à "IF EXISTS" seul, qui ne protège que le nom cherché, pas les
-- tables/types référencés dans sa signature (ex: DROP TRIGGER ... ON
-- public.alerts échoue si public.alerts lui-même n'existe pas, même avec
-- IF EXISTS sur le nom du trigger).
-- ============================================================================

do $$ begin
  execute 'drop trigger if exists trg_broadcast_alert on public.alerts';
exception when others then null;
end $$;

do $$ begin
  execute 'drop trigger if exists trg_broadcast_location on public.locations';
exception when others then null;
end $$;

do $$ begin
  execute 'drop trigger if exists on_auth_user_created on auth.users';
exception when others then null;
end $$;

do $$ begin
  execute 'drop trigger if exists trg_add_creator_as_owner on public.groups';
exception when others then null;
end $$;

do $$ begin
  execute 'drop trigger if exists trg_group_defaults on public.groups';
exception when others then null;
end $$;

do $$ begin
  execute 'drop policy if exists "members can subscribe to their group channel" on realtime.messages';
exception when others then null;
end $$;

-- Les DROP TABLE eux-mêmes n'ont pas ce problème (IF EXISTS suffit) : on n'a
-- besoin de connaître que le nom, pas la structure de la table.
drop table if exists public.alerts cascade;
drop table if exists public.saved_places cascade;
drop table if exists public.locations cascade;
drop table if exists public.group_members cascade;
drop table if exists public.groups cascade;
drop table if exists public.users cascade;

do $$ begin
  execute 'drop function if exists public.broadcast_alert() cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.broadcast_location_update() cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.trigger_manual_sos(double precision, double precision) cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.preview_group_by_code(text) cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.join_group(text, text) cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.get_group_locations(uuid) cascade';
exception when others then null;
end $$;

-- Celle-ci référence 3 types composites (public.locations/groups/group_members)
-- dans sa signature — la plus susceptible d'échouer sur une base vierge.
do $$ begin
  execute 'drop function if exists public.redact_location(public.locations, public.groups, public.group_members, boolean) cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.handle_new_auth_user() cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.add_creator_as_owner() cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.generate_invite_code() cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.set_group_defaults() cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.shares_group_with(uuid) cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.is_group_admin(uuid) cascade';
exception when others then null;
end $$;

do $$ begin
  execute 'drop function if exists public.is_member_of(uuid) cascade';
exception when others then null;
end $$;

-- Après ce script : colle et exécute schema.sql en entier, en une seule fois.

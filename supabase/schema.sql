-- ============================================================================
-- LOKA — schéma Postgres/Supabase
-- ============================================================================
-- Principe central : UNE position réelle par utilisateur (table `locations`).
-- Ce que chaque groupe peut en voir dépend de sa politique (`location_precision`,
-- `precision_schedule`) — le filtrage se fait TOUJOURS à la lecture, jamais en
-- désactivant le GPS. Rien n'est jamais dégradé côté écriture.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  avatar_url text,
  phone text,
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('famille', 'travail', 'amis', 'collaborateurs')),
  invite_code text not null unique,
  created_by uuid not null references public.users (id) on delete cascade,

  -- Politique de partage par défaut du groupe. Peut être surchargée par membre
  -- (voir group_members.location_precision_override) — utile pour "amis" où
  -- chacun choisit exact/approximatif à l'entrée.
  location_precision text not null check (location_precision in ('exact', 'approximatif', 'statut_seulement')),

  -- Rayon (mètres) utilisé pour arrondir/grid-snapper les coordonnées quand
  -- location_precision = 'approximatif'. ex: 500 pour "amis", 10000 (zone
  -- large / niveau ville) pour "collaborateurs".
  precision_radius_m integer,

  -- Fenêtre horaire pendant laquelle CE groupe peut voir une position.
  -- Hors de cette fenêtre -> null renvoyé, quel que soit location_precision.
  -- Format : {"days": ["mon","tue","wed","thu","fri"], "start": "08:00", "end": "17:00"}
  -- null = pas de restriction horaire.
  precision_schedule jsonb,

  -- Alertes d'entrée/sortie de lieux nommés (saved_places). true par défaut
  -- uniquement pour "famille".
  geofence_alerts_enabled boolean,

  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),

  -- Surcharge individuelle de la précision du groupe (ex: dans un groupe
  -- "amis", chaque membre choisit exact ou approximatif en le rejoignant).
  -- null = utiliser groups.location_precision.
  location_precision_override text check (location_precision_override in ('exact', 'approximatif', 'statut_seulement')),

  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_id_idx on public.group_members (user_id);

-- Une seule ligne par utilisateur — pas d'historique, par design (vie privée +
-- légèreté). La position brute n'est JAMAIS exposée directement aux autres
-- membres : ils passent par get_group_locations() ou les broadcasts realtime,
-- qui appliquent tous deux redact_location().
create table public.locations (
  user_id uuid primary key references public.users (id) on delete cascade,
  lat double precision,
  lng double precision,
  accuracy double precision,
  speed double precision, -- m/s, tel que remonté par expo-location — sert à détecter "en déplacement"
  status text check (status in ('disponible', 'en_reunion', 'hors_ligne')),
  battery_level integer check (battery_level between 0 and 100),
  updated_at timestamptz not null default now()
);

-- Lieux nommés par un admin/owner du groupe (ex: "Maison", "École", "Bureau",
-- "Salle de sport", "Restaurant du quartier"...) — `label` est du texte libre,
-- pas une catégorie fixe. Utilisé pour deux choses : les alertes de
-- géofencing entrée/sortie (famille uniquement, cf. geofence_alerts_enabled),
-- et l'annotation "au lieu X" affichée sur les pings de position en direct
-- (voir redact_location() plus bas) — uniquement pour les membres en
-- précision 'exact'.
create table public.saved_places (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  label text not null,
  lat double precision not null,
  lng double precision not null,
  radius_m integer not null default 150,
  created_at timestamptz not null default now()
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null check (type in ('geofence_in', 'geofence_out', 'overspeed', 'accident', 'manual_sos')),
  -- Groupes à qui l'alerte a été envoyée. Pour manual_sos/accident, calculé
  -- côté serveur = tous les groupes 'famille'/'amis' de l'utilisateur, JAMAIS
  -- 'travail' (voir trigger_manual_sos()).
  group_ids uuid[] not null default '{}',
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  resolved boolean not null default false
);

create index alerts_user_id_idx on public.alerts (user_id);

-- ----------------------------------------------------------------------------
-- 2. HELPERS (security definer — évitent la récursion RLS sur group_members)
-- ----------------------------------------------------------------------------

create or replace function public.is_member_of(p_group_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id and user_id = auth.uid() and role in ('owner', 'admin')
  );
$$;

create or replace function public.shares_group_with(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.group_members gm1
    join public.group_members gm2 on gm1.group_id = gm2.group_id
    where gm1.user_id = auth.uid() and gm2.user_id = p_user_id
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. DEFAULTS AUTOMATIQUES PAR TYPE DE GROUPE
-- ----------------------------------------------------------------------------

create or replace function public.set_group_defaults()
returns trigger
language plpgsql
as $$
begin
  if new.location_precision is null then
    new.location_precision := case new.type
      when 'famille' then 'exact'
      when 'amis' then 'exact'
      when 'travail' then 'statut_seulement'
      when 'collaborateurs' then 'approximatif'
    end;
  end if;

  if new.geofence_alerts_enabled is null then
    new.geofence_alerts_enabled := (new.type = 'famille');
  end if;

  if new.precision_schedule is null and new.type = 'travail' then
    new.precision_schedule := '{"days":["mon","tue","wed","thu","fri"],"start":"08:00","end":"17:00"}'::jsonb;
  end if;

  if new.precision_radius_m is null then
    new.precision_radius_m := case new.type
      when 'collaborateurs' then 10000 -- zone large, niveau ville
      when 'amis' then 500
      else null
    end;
  end if;

  if new.invite_code is null then
    new.invite_code := public.generate_invite_code();
  end if;

  return new;
end;
$$;

create or replace function public.generate_invite_code()
returns text
language plpgsql
as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sans 0/O/1/I (ambigus)
  code text;
  code_exists boolean;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(chars, floor(random() * length(chars))::int + 1, 1);
    end loop;
    select exists(select 1 from public.groups where invite_code = code) into code_exists;
    exit when not code_exists;
  end loop;
  return code;
end;
$$;

create trigger trg_group_defaults
before insert on public.groups
for each row execute function public.set_group_defaults();

create or replace function public.add_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger trg_add_creator_as_owner
after insert on public.groups
for each row execute function public.add_creator_as_owner();

-- Miroir automatique auth.users -> public.users
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)),
    -- auth.users.phone n'est renseigné que pour une inscription par
    -- téléphone/OTP ; pour une inscription email+mot de passe (notre cas),
    -- le numéro arrive en métadonnée (voir signUpWithEmail côté app).
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 4. REDACTION — le cœur du filtrage à la lecture
-- ----------------------------------------------------------------------------
-- Étant donné une ligne locations + le groupe + le membership, renvoie
-- uniquement ce que CE groupe a le droit de voir. Utilisée à la fois par
-- get_group_locations() (fetch initial) et par les triggers de broadcast
-- realtime, pour ne jamais dupliquer la logique de sécurité.
--
-- bypass_schedule = true UNIQUEMENT pour manual_sos / accident (voir plus bas) :
-- ces alertes ignorent volontairement precision_schedule.
create or replace function public.redact_location(
  loc public.locations,
  grp public.groups,
  gm public.group_members,
  bypass_schedule boolean default false
)
returns jsonb
language plpgsql
stable
as $$
declare
  effective_precision text;
  in_schedule boolean := true;
  sched jsonb := grp.precision_schedule;
  grid_deg double precision;
  snapped_lat double precision;
  snapped_lng double precision;
  now_utc timestamptz := now();
  cur_day text := lower(to_char(now_utc, 'dy'));
  cur_time time := now_utc::time;
  matched_place text;
  is_moving boolean;
begin
  if loc.user_id is null then
    return jsonb_build_object(
      'lat', null, 'lng', null, 'accuracy', null,
      'status', null, 'battery_level', null, 'place_label', null
    );
  end if;

  -- 1. Fenêtre horaire (ex: groupe "travail" 8h-17h en semaine)
  if sched is not null and not bypass_schedule then
    in_schedule := (sched -> 'days' ? cur_day)
      and cur_time >= (sched ->> 'start')::time
      and cur_time <= (sched ->> 'end')::time;
  end if;

  if not in_schedule then
    return jsonb_build_object(
      'lat', null, 'lng', null, 'accuracy', null,
      'status', loc.status, 'battery_level', null, 'place_label', null
    );
  end if;

  -- 2. Précision effective (surcharge membre > défaut groupe)
  effective_precision := coalesce(gm.location_precision_override, grp.location_precision);

  if effective_precision = 'exact' then
    -- Lieu nommé (saved_places du groupe) le plus proche dans son rayon.
    -- Volontairement réservé à la précision 'exact' : en 'approximatif' ou
    -- 'statut_seulement', révéler un nom de lieu précis contredirait le
    -- floutage voulu par l'utilisateur.
    select sp.label into matched_place
    from public.saved_places sp
    where sp.group_id = grp.id
      and sqrt(
        power((loc.lat - sp.lat) * 111320, 2)
        + power((loc.lng - sp.lng) * 111320 * cos(radians(loc.lat)), 2)
      ) <= sp.radius_m
    order by sp.radius_m asc -- le lieu le plus "précis" (petit rayon) gagne en cas de chevauchement
    limit 1;

    is_moving := coalesce(loc.speed, 0) > 1.0; -- ~3.6 km/h — au-delà, on considère "en déplacement"

    return jsonb_build_object(
      'lat', loc.lat, 'lng', loc.lng, 'accuracy', loc.accuracy,
      'status', loc.status, 'battery_level', loc.battery_level,
      'place_label', coalesce(matched_place, case when is_moving then 'En déplacement' else null end)
    );
  elsif effective_precision = 'approximatif' then
    grid_deg := coalesce(grp.precision_radius_m, 500) / 111000.0; -- approx degrés/mètre
    snapped_lat := floor(loc.lat / grid_deg) * grid_deg + grid_deg / 2;
    snapped_lng := floor(loc.lng / grid_deg) * grid_deg + grid_deg / 2;
    return jsonb_build_object(
      'lat', snapped_lat, 'lng', snapped_lng, 'accuracy', coalesce(grp.precision_radius_m, 500),
      'status', loc.status, 'battery_level', null, 'place_label', null
    );
  else -- 'statut_seulement'
    return jsonb_build_object(
      'lat', null, 'lng', null, 'accuracy', null,
      'status', loc.status, 'battery_level', null, 'place_label', null
    );
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPC — lecture initiale des positions d'un groupe
-- ----------------------------------------------------------------------------
create or replace function public.get_group_locations(p_group_id uuid)
returns table (
  user_id uuid,
  name text,
  avatar_url text,
  lat double precision,
  lng double precision,
  accuracy double precision,
  status text,
  battery_level integer,
  place_label text,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_group public.groups;
begin
  if not public.is_member_of(p_group_id) then
    raise exception 'not a member of this group';
  end if;

  select * into v_group from public.groups where id = p_group_id;

  return query
  select
    u.id,
    u.name,
    u.avatar_url,
    (r.redacted ->> 'lat')::double precision,
    (r.redacted ->> 'lng')::double precision,
    (r.redacted ->> 'accuracy')::double precision,
    r.redacted ->> 'status',
    (r.redacted ->> 'battery_level')::integer,
    r.redacted ->> 'place_label',
    l.updated_at
  from public.group_members gm
  join public.users u on u.id = gm.user_id
  left join public.locations l on l.user_id = gm.user_id
  cross join lateral (
    select public.redact_location(
      coalesce(l, row(gm.user_id, null, null, null, null, null, null, now())::public.locations),
      v_group,
      gm,
      false
    ) as redacted
  ) r
  where gm.group_id = p_group_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. RPC — rejoindre un groupe par code d'invitation
-- ----------------------------------------------------------------------------
create or replace function public.join_group(p_invite_code text, p_precision_choice text default null)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group public.groups;
begin
  select * into v_group from public.groups where invite_code = upper(p_invite_code);

  if v_group.id is null then
    raise exception 'invalid_invite_code';
  end if;

  if public.is_member_of(v_group.id) then
    return v_group; -- déjà membre, no-op
  end if;

  insert into public.group_members (group_id, user_id, role, location_precision_override)
  values (
    v_group.id,
    auth.uid(),
    'member',
    case when v_group.type = 'amis' then p_precision_choice else null end
  );

  return v_group;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6bis. RPC — prévisualiser un groupe par code AVANT d'y adhérer
-- ----------------------------------------------------------------------------
-- Nécessaire pour l'écran de consentement custom : on doit savoir le `type`
-- du groupe (famille/amis/travail/collaborateurs) pour adapter le message
-- AVANT que l'utilisateur ait rejoint (et donc avant qu'is_member_of() soit
-- vrai). Ne renvoie que le strict nécessaire à l'affichage du consentement —
-- jamais invite_code d'un autre groupe, jamais de données de localisation.
create or replace function public.preview_group_by_code(p_invite_code text)
returns table (id uuid, name text, type text)
language sql
security definer
set search_path = public
stable
as $$
  select id, name, type from public.groups where invite_code = upper(p_invite_code);
$$;

-- ----------------------------------------------------------------------------
-- 7. RPC — SOS manuel (appui long). Bypass toute restriction horaire, exclut
--    systématiquement les groupes "travail" et "collaborateurs".
-- ----------------------------------------------------------------------------
create or replace function public.trigger_manual_sos(p_lat double precision, p_lng double precision)
returns public.alerts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group_ids uuid[];
  v_alert public.alerts;
begin
  select coalesce(array_agg(g.id), '{}') into v_group_ids
  from public.groups g
  join public.group_members gm on gm.group_id = g.id
  where gm.user_id = auth.uid() and g.type in ('famille', 'amis');

  insert into public.alerts (user_id, type, group_ids, lat, lng)
  values (auth.uid(), 'manual_sos', v_group_ids, p_lat, p_lng)
  returning * into v_alert;

  return v_alert;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. REALTIME BROADCAST — un canal par groupe : "group:<group_id>"
-- ----------------------------------------------------------------------------
-- On broadcast (au lieu de laisser le client s'abonner directement aux
-- changements de `locations`) car la table brute n'est lisible que par son
-- propriétaire (RLS ci-dessous) : la redaction doit se faire côté serveur
-- avant que la donnée ne sorte, y compris en live.

create or replace function public.broadcast_location_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  gm record;
  grp public.groups;
  payload jsonb;
begin
  for gm in select * from public.group_members where user_id = new.user_id loop
    select * into grp from public.groups where id = gm.group_id;
    payload := public.redact_location(new, grp, gm, false)
      || jsonb_build_object('user_id', new.user_id, 'updated_at', new.updated_at);
    perform realtime.send(payload, 'location_update', 'group:' || gm.group_id::text, true);
  end loop;
  return new;
end;
$$;

create trigger trg_broadcast_location
after insert or update on public.locations
for each row execute function public.broadcast_location_update();

create or replace function public.broadcast_alert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  gid uuid;
  u public.users;
begin
  select * into u from public.users where id = new.user_id;
  foreach gid in array new.group_ids loop
    perform realtime.send(
      jsonb_build_object(
        'alert_id', new.id,
        'user_id', new.user_id,
        'user_name', u.name,
        'type', new.type,
        'lat', new.lat,
        'lng', new.lng,
        'created_at', new.created_at
      ),
      'alert',
      'group:' || gid::text,
      true
    );
  end loop;
  return new;
end;
$$;

create trigger trg_broadcast_alert
after insert on public.alerts
for each row execute function public.broadcast_alert();

-- Autorisation Realtime : un utilisateur ne peut écouter le canal "group:<id>"
-- que s'il est membre de ce groupe. Pas besoin (et pas possible) de faire un
-- ALTER TABLE sur `realtime.messages` toi-même — cette table est créée et
-- gérée par Supabase Realtime, avec RLS déjà actif ; le rôle `postgres` du
-- SQL Editor n'en est pas propriétaire (tenter `alter table ... enable row
-- level security` renvoie "ERROR 42501: must be owner of table messages").
-- Seule la policy est nécessaire — c'est le workflow documenté par Supabase
-- pour Realtime Authorization (https://supabase.com/docs/guides/realtime/authorization).
create policy "members can subscribe to their group channel"
on realtime.messages for select
to authenticated
using (
  realtime.topic() like 'group:%'
  and public.is_member_of(split_part(realtime.topic(), ':', 2)::uuid)
);

-- ----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.locations enable row level security;
alter table public.saved_places enable row level security;
alter table public.alerts enable row level security;

-- users: on peut se voir soi-même + les gens avec qui on partage un groupe
-- (nécessaire pour afficher nom/avatar sur la carte et la liste de membres).
create policy "self and groupmates are visible"
on public.users for select
to authenticated
using (id = auth.uid() or public.shares_group_with(id));

create policy "users can update own profile"
on public.users for update
to authenticated
using (id = auth.uid());

-- groups: visible si membre ou créateur.
create policy "members can view their groups"
on public.groups for select
to authenticated
using (public.is_member_of(id) or created_by = auth.uid());

create policy "authenticated users can create groups"
on public.groups for insert
to authenticated
with check (created_by = auth.uid());

create policy "admins can update group settings"
on public.groups for update
to authenticated
using (public.is_group_admin(id));

-- group_members: visible aux membres du même groupe.
create policy "members can view membership of their groups"
on public.group_members for select
to authenticated
using (public.is_member_of(group_id));

create policy "members can leave a group"
on public.group_members for delete
to authenticated
using (user_id = auth.uid());

-- (l'ajout d'un membre passe exclusivement par la RPC join_group() /
-- add_creator_as_owner(), toutes deux security definer — pas de policy
-- INSERT publique ici, volontairement.)

-- locations: on ne peut lire/écrire QUE sa propre ligne directement. Les
-- autres membres passent par get_group_locations() ou le broadcast realtime,
-- qui appliquent la redaction. C'est ce qui garantit qu'aucune coordonnée
-- brute ne fuit hors des règles de précision du groupe.
create policy "users manage their own location row"
on public.locations for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- saved_places: visibles aux membres, gérables par les admins/owners.
create policy "members can view saved places"
on public.saved_places for select
to authenticated
using (public.is_member_of(group_id));

-- Ajout ouvert à tout membre (l'écran "Lieux" ne restreint pas aux
-- admins/owners — le restreindre côté RLS sans le refléter dans l'UI
-- aurait fait échouer silencieusement le bouton "Ajouter" pour un membre
-- normal). Modification/suppression restent réservées aux admins/owners.
create policy "members can add saved places"
on public.saved_places for insert
to authenticated
with check (public.is_member_of(group_id));

create policy "admins can update saved places"
on public.saved_places for update
to authenticated
using (public.is_group_admin(group_id));

create policy "admins can delete saved places"
on public.saved_places for delete
to authenticated
using (public.is_group_admin(group_id));

-- alerts: visible si on en est l'auteur, ou si on est membre d'un des
-- groupes destinataires.
create policy "author or targeted group members can view alerts"
on public.alerts for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from unnest(group_ids) gid where public.is_member_of(gid)
  )
);

-- Vérifie aussi que TOUS les group_ids ciblés sont des groupes dont
-- l'utilisateur est réellement membre — sans ça, un client modifié pourrait
-- forger une alerte visant n'importe quel groupe dont il devine l'UUID,
-- même sans en être membre (seul user_id était vérifié auparavant).
create policy "users can insert their own alerts"
on public.alerts for insert
to authenticated
with check (
  user_id = auth.uid()
  and not exists (
    select 1 from unnest(group_ids) gid where not public.is_member_of(gid)
  )
);

create policy "users can resolve their own alerts"
on public.alerts for update
to authenticated
using (user_id = auth.uid());

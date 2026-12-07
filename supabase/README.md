# Supabase — mise en place

> Si tu as déjà tenté d'exécuter une version précédente de `schema.sql` (par
> exemple une exécution interrompue) et que tu n'es pas sûr de l'état actuel
> de ta base, exécute d'abord `reset.sql` (supprime tout proprement) avant de
> recoller `schema.sql` en entier. Sans danger tant qu'il n'y a pas encore de
> vraies données utilisateur.

1. Crée un projet sur https://supabase.com.
2. Dans **SQL Editor**, colle le contenu de `schema.sql` et exécute-le en une fois
   (l'ordre des blocs est important : helpers avant triggers avant RLS).
3. Active **Realtime Authorization** pour le projet (Dashboard → Project Settings
   → Realtime) — nécessaire pour que la policy sur `realtime.messages` soit prise
   en compte. Sans ça, les canaux `group:<id>` ne seront pas protégés par RLS.
4. Récupère `Project URL` et `anon public key` (Project Settings → API) et
   remplis `.env` à la racine du projet Expo (copie de `.env.example`).
5. (Optionnel mais recommandé une fois le projet lié) régénère les types :
   ```bash
   npx supabase gen types typescript --linked > src/types/database.ts
   ```
   Le fichier actuel est écrit à la main pour correspondre exactement au schéma
   ci-dessus ; si tu régénères, réajoute le bloc `Functions` (le CLI ne types
   pas toujours bien les RPC selon la version).

## Pourquoi une fonction `redact_location()` plutôt que du RLS pur

Postgres RLS filtre des **lignes**, pas des colonnes. Or ici on doit renvoyer
la même ligne avec des champs différents selon le groupe qui regarde (lat/lng
exacts pour "famille", arrondis pour "collaborateurs", `null` pour "travail").
RLS seul ne peut pas faire ça. La solution : la table `locations` reste
verrouillée à `user_id = auth.uid()` (personne ne peut lire la ligne brute de
quelqu'un d'autre), et toute lecture par un tiers passe par une fonction
`security definer` (`get_group_locations`) ou un trigger de broadcast qui
appliquent tous deux `redact_location()`. La logique de filtrage n'existe donc
qu'à un seul endroit.

## Pourquoi Realtime Broadcast plutôt que `postgres_changes`

Une subscription `postgres_changes` classique sur `locations` respecte le RLS
de la table — donc un membre ne recevrait QUE ses propres updates (RLS dit
`user_id = auth.uid()`), jamais celles des autres membres du groupe. Le
broadcast applicatif (`realtime.send`, déclenché par trigger) est la façon
recommandée par Supabase de diffuser une donnée déjà transformée/redigée à un
canal nommé (`group:<group_id>`), avec l'autorisation gérée séparément via la
policy sur `realtime.messages`.

## Alertes (`manual_sos`, `accident`)

Ces deux types bypassent volontairement `precision_schedule` (voir
`redact_location(..., bypass_schedule => true)` — utilisé implicitement car
les alertes ne passent pas par cette fonction : elles portent directement
`lat`/`lng` exacts dans la table `alerts` et sont broadcastées telles quelles
par `broadcast_alert()`, à la liste de `group_ids` calculée côté serveur dans
`trigger_manual_sos()` (uniquement groupes `famille`/`amis` — jamais
`travail`/`collaborateurs`).

## Migration : numéro de téléphone à l'inscription

Si ta base a déjà été initialisée avant cet ajout, recolle et exécute juste
le bloc `handle_new_auth_user()` mis à jour dans `schema.sql` (section 2) —
pas besoin de tout rejouer, `create or replace function` s'applique
proprement par-dessus l'existant.

## Connexion Google — configuration nécessaire

Le code (`signInWithGoogle()` dans `src/hooks/useAuth.ts`) est prêt, mais il
faut deux choses côté configuration que je ne peux pas faire à ta place :

1. **Google Cloud Console** (https://console.cloud.google.com) :
   - Crée un projet (ou réutilise un existant)
   - APIs & Services → Credentials → Create Credentials → OAuth client ID
   - Type d'application : **Web application** (oui, même pour une app mobile —
     Supabase gère le flow via son propre endpoint web)
   - Authorized redirect URI : `https://hoizmqqmrgxqzvpqoyqd.supabase.co/auth/v1/callback`
   - Note le **Client ID** et le **Client Secret** générés

2. **Dashboard Supabase** → Authentication → Providers → Google :
   - Active le toggle
   - Colle le Client ID et Client Secret de l'étape précédente
   - Sauvegarde

Le scheme `loka://` est déjà configuré dans `app.json` (nécessaire pour que
Supabase puisse rediriger vers l'app après la connexion Google) — rien à
faire de plus ici. Une fois les deux étapes ci-dessus faites, le bouton
"Continuer avec Google" fonctionnera directement, sans changement de code.

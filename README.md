# Loka

App mobile Expo + TypeScript de partage de localisation temps réel par groupes
(famille / amis / travail / collaborateurs), avec un niveau de partage qui
varie selon le type de groupe.

## Mise en route

Ce projet cible **Expo SDK 57** (React Native 0.86, React 19.2, TypeScript 6) —
versions vérifiées en conditions réelles au moment de la génération de ce
projet (`npx create-expo-app` + `npx expo install`), pas devinées.

```bash
npm install --legacy-peer-deps
```

> `.env` est déjà rempli dans cette livraison avec l'URL et la clé publishable de ton
> projet Supabase (`hoizmqqmrgxqzvpqoyqd`). Si tu régénères le projet ou changes de
> projet Supabase, remplace ces valeurs.

> **Pourquoi `--legacy-peer-deps` ?** `expo-router` embarque des dépendances
> web (`@expo/ui`, `vaul`, `radix-ui`) qui exigent une version de `react-dom`
> légèrement différente de celle utilisée ailleurs dans l'arbre. Ce n'est pas
> lié à notre code — c'est un conflit de peer-dependencies interne à
> l'écosystème Expo actuel sur le web. `npm install` seul (sans le flag)
> échouera avec une erreur `ERESOLVE`.

```bash
cp .env.example .env   # puis renseigne EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo start
```

Le typecheck (`npm run typecheck`) passe proprement sur l'ensemble du projet —
vérifié avant livraison.

Avant de lancer l'app, mets en place la base : voir `supabase/README.md`
(schéma SQL complet + policies RLS + explication de l'architecture de
redaction/broadcast — étape obligatoire, l'app ne fonctionnera pas sans).

Il te faudra aussi un **development build** (pas Expo Go) dès que tu testeras
le tracking en arrière-plan / le scan QR caméra :
```bash
npx expo prebuild
npx expo run:ios     # ou run:android
```

## Structure

```
app/                        Expo Router (file-based routing)
  (auth)/login.tsx           Écran de connexion/inscription
  (app)/index.tsx            Liste des groupes
  (app)/create-group.tsx      Création de groupe
  (app)/join.tsx               Rejoindre (code manuel ou QR)
  (app)/consent/[groupId].tsx  Écran de consentement adapté au type de groupe
  (app)/group/[id]/map.tsx      Carte live + SOS
  (app)/group/[id]/members.tsx  Liste des membres
  (app)/group/[id]/settings.tsx Réglages du groupe (quitter, désactiver)
  (app)/settings.tsx           Réglages globaux — switch de thème bleu/rouge

src/
  lib/supabase.ts            Client Supabase (session persistée AsyncStorage)
  services/location.ts        Tracking background + fréquence adaptative + SOS
  services/groups.ts           Créer/rejoindre/quitter/prévisualiser un groupe
  services/alerts.ts            Déclencher un SOS manuel
  hooks/useGroupLocations.ts    Fetch initial + abonnement realtime par groupe
  hooks/useTheme.ts              Palette active (bleu/rouge) + setter
  store/themeStore.ts            État du thème, persisté (zustand + AsyncStorage)
  theme/tokens.ts               Les deux palettes complètes (bleu, rouge) + typo/radii
  types/                        Types miroir du schéma Supabase

supabase/
  schema.sql                  Tables + RLS + fonctions de redaction + triggers
  README.md                   Explications architecture (pourquoi RPC plutôt
                               que RLS pur, pourquoi broadcast plutôt que
                               postgres_changes)
```

## Ce qui est fait vs ce qui reste

**Fait** (cette itération) :
- Scaffold Expo Router + TypeScript complet et cohérent
- Client Supabase typé
- Schéma SQL complet avec RLS pour les 4 types de groupe, redaction à la
  lecture (exact / approximatif / statut seulement), fenêtre horaire pour
  "travail", géofencing (table `saved_places`), table `alerts` avec SOS manuel
  bypassant les restrictions
- Navigation de bout en bout fonctionnelle : auth → liste de groupes →
  créer/rejoindre → consentement adapté → carte live → membres/réglages
- Tracking en arrière-plan avec fréquence adaptative (mouvement vs immobile)
- Marker "pulse" animé (signature visuelle) sur la carte
- **Thème bleu/rouge switchable** (`app/(app)/settings.tsx`) — bascule persistée sur
  l'appareil (zustand + AsyncStorage) entre le thème d'origine (navy/teal) et la charte
  officielle LOKA (noir/rouge #FF3B30) fournie par l'utilisateur ; tous les écrans
  consomment la palette active via `useTheme()`, jamais de couleurs en dur
- **Pings enrichis** : avatar de profil sur le marker (fallback initiales), et libellé de
  lieu ("Maison", "École", "En déplacement"...) calculé côté serveur dans `redact_location()`
  — réservé à la précision 'exact' pour ne pas contredire le floutage des autres modes
- **Gestion des lieux nommés** (`app/(app)/group/[id]/places.tsx`) — ajouter un lieu à sa
  position actuelle, suggestions rapides (Maison/École/Bureau/Salle de sport/Restaurant)
- **Écran d'invitation** (`app/(app)/group/[id]/invite.tsx`) — code, QR code scannable, et
  partage natif (Mail, Messages, WhatsApp...) via l'API `Share` de React Native
- **Détection de géofencing entrée/sortie** (`src/services/location.ts`, `checkGeofenceTransitions`)
  — à chaque update de position dans la tâche background, compare aux `saved_places` des
  groupes où `geofence_alerts_enabled` est vrai, insère une alerte `geofence_in`/`geofence_out`
  sur transition. Limite connue : l'état "dedans/dehors" est en mémoire process, donc reset si
  l'OS relance la tâche à froid — un franchissement pourrait exceptionnellement se re-déclencher
- **Police Manrope réellement chargée** (`@expo-google-fonts/manrope` + `expo-font` dans
  `app/_layout.tsx`) — plus seulement un nom de police référencé dans le vide
- **Thème "Orange"** (3e option) — palette extraite pixel par pixel d'une image de marque
  fournie, contraste vérifié (texte sombre sur l'accent orange, pas blanc)
- **Navigation par onglets par groupe** (`app/(app)/group/[id]/(tabs)/`) — Carte / Cercle /
  Notifications / Plus, remplace les boutons ad-hoc de la feuille du bas
- **Polish "iOS natif"** : composant `Button` réutilisable (retour haptique léger au tap,
  animation d'enfoncement, vrai spinner de chargement au lieu d'un texte "..."), bouton
  SOS avec anneau de progression sur maintien 3s (`SOSButton`, SVG animé — le geste EST la
  confirmation, pas de dialogue séparé qui ralentirait une urgence)
- **Écran Notifications** (nouveau, onglet) — historique des alertes du groupe (SOS,
  géofencing, etc.) + mise à jour en direct via le broadcast realtime
- **Lignes de membre enrichies** (`MemberRow`, partagé carte/cercle) — avatar avec pastille
  de statut en ligne, lieu avec emoji (heuristique cosmétique sur le libellé), heure,
  batterie, chevron — inspiré d'une maquette de référence fournie
- **Corrections cross-platform Android/iOS** : `SafeAreaProvider` + `SafeAreaView` sur les
  11 écrans qui n'en avaient pas (rien ne respectait l'encoche/île dynamique iOS ni la barre
  de gestes Android avant ça — titres/boutons pouvaient être coupés) ; retour haptique
  activé sur les deux plateformes (`expo-haptics` marche sur Android aussi, ce n'était
  branché que pour iOS avant) ; hauteur de la barre d'onglets calculée depuis l'inset de
  sécurité réel plutôt qu'une valeur fixe
- **Thème "Clair"** (4e option) — calqué sur la maquette de référence Life360 fournie
  (fond blanc, cartes blanches, badges de type de groupe colorés : orange/violet/bleu/vert).
  `StatusBar` bascule automatiquement en contenu sombre sur ce thème (`isLight` sur
  `ThemeColors`) ; QR code de l'écran Inviter fixé en noir sur blanc (n'était plus lisible
  en thème clair, sa couleur était liée par erreur au thème)
- **Bouton SOS : rouge fixe et accessible** (`#D70015`), indépendant du thème choisi —
  découvert en vérifiant les contrastes du nouveau thème clair que le blanc sur le rouge/
  orange des 3 autres thèmes échouait déjà le seuil 4.5:1 (jusqu'à 2.97:1 sur le thème bleu)
- **Icône de l'app régénérée** (`assets/icon.png` + variantes Android adaptive/monochrome/
  splash/favicon) — pin de localisation blanc avec pastille orange, sur fond orange plein
  pour l'icône principale et dégradé navy pour le splash, généré en SVG vectoriel propre
  aux bonnes tailles/formats (pas une capture d'écran redimensionnée)
- **Reprise automatique de la localisation** au lancement de l'app si déjà autorisée
  auparavant (`resumeLocationSharingIfAuthorized`) — avant ça, tuer puis rouvrir l'app ne
  relançait le partage qu'après un nouveau passage par l'écran de consentement
- **Numéro de téléphone à l'inscription** — nouveau champ, transmis en métadonnée (le
  signup email+mot de passe ne renseigne jamais `auth.users.phone` nativement, contrairement
  à un signup par OTP téléphone) ; le trigger `handle_new_auth_user()` lit maintenant l'un
  ou l'autre
- **Connexion Google** — code prêt (`signInWithGoogle()`, flow OAuth via `expo-web-browser`
  + `expo-linking`), mais nécessite de créer des identifiants OAuth sur Google Cloud Console
  et de les coller dans le Dashboard Supabase (Authentication → Providers → Google) —
  détails pas-à-pas dans `supabase/README.md`, je ne peux pas créer ces identifiants à ta place
- **Lieux enregistrés affichés sur la carte** — les `saved_places` du groupe (Maison, École...)
  apparaissent maintenant comme leurs propres marqueurs avec le rayon de détection en cercle
  translucide, en plus du libellé déjà affiché sur les avatars des membres
- **Correction : créer un groupe active enfin la localisation du créateur** — avant ça, seul
  le fait de *rejoindre* un groupe passait par l'écran de consentement (donc demandait la
  permission) ; créer son propre groupe n'activait jamais rien, d'où le "0 en ligne" alors
  même que le créateur est membre

**Prochaines étapes** :
- **Mode clair** (façon Life360, référence fournie par l'utilisateur) — non fait ce tour-ci,
  volontairement : c'est un chantier à part (tous les thèmes actuels sont sombres) plutôt
  qu'un ajustement mineur. À faire si confirmé comme direction prioritaire.
- Pills de sélection de groupe directement sur l'écran carte (façon référence) — pour
  l'instant on change de groupe via l'écran "Mes groupes", pas via des onglets colorés
  en haut de la carte elle-même
- Detection excès de vitesse et accident (analyse des données de
  `expo-location` dans la tâche background — capteurs `expo-sensors` pour
  l'accéléromètre)
- Notification locale (`expo-notifications`) quand une alerte de géofencing se déclenche —
  pour l'instant elle est insérée en base et broadcastée, mais rien n'affiche de notification
  push tant que l'app est fermée
- Deep link `loka://join?code=...` à enregistrer dans `app/_layout.tsx` avec
  `Linking.useURL()` pour ouvrir directement l'écran de consentement
- Gestion fine des réglages "amis" (changer exact ↔ approximatif après coup,
  pas seulement à l'entrée)

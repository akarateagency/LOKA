/**
 * Loka design tokens — deux identités visuelles complètes, sélectionnables
 * par l'utilisateur (voir src/store/themeStore.ts + app/(app)/settings.tsx).
 *
 * "blue"  — thème d'origine : navy/anthracite + accent teal (+ ambre pour famille)
 * "red"   — charte officielle LOKA : noir + rouge #FF3B30 (+ gris #6B7280)
 *
 * Les deux thèmes partagent la même police (Manrope, cf. charte LOKA fournie)
 * et les mêmes radii/spacing — seule la palette de couleurs change.
 */
import type { GroupType } from '@/types';

export type ThemeName = 'blue' | 'red' | 'orange' | 'light';

export interface ThemeColors {
  backgroundTop: string;
  backgroundBottom: string;
  surface: string;
  surfaceAlt: string;
  border: string;

  live: string; // accent principal — position en direct / statut en ligne
  liveDim: string;
  warmth: string; // accent secondaire — famille / notifications douces
  warmthDim: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  danger: string;
  success: string;

  onLive: string; // couleur de texte/icône posée sur un fond `live`

  isLight: boolean; // pilote le style de la StatusBar (contenu sombre vs clair)
}

const blueColors: ThemeColors = {
  backgroundTop: '#10121B',
  backgroundBottom: '#171A26',
  surface: '#1E2130',
  surfaceAlt: '#242838',
  border: 'rgba(255,255,255,0.08)',

  live: '#35E0C1',
  liveDim: 'rgba(53, 224, 193, 0.16)',
  warmth: '#FFB454',
  warmthDim: 'rgba(255, 180, 84, 0.16)',

  textPrimary: '#F5F6FA',
  textSecondary: '#9AA0B4',
  textMuted: '#5D6278',

  danger: '#FF5C7A',
  success: '#35E0C1',

  onLive: '#0A0C12',
  isLight: false,
};

const redColors: ThemeColors = {
  backgroundTop: '#1A1A1A',
  backgroundBottom: '#1A1A1A',
  surface: '#262626',
  surfaceAlt: '#303030',
  border: 'rgba(255,255,255,0.08)',

  live: '#FF3B30',
  liveDim: 'rgba(255, 59, 48, 0.16)',
  warmth: '#FF3B30',
  warmthDim: 'rgba(255, 59, 48, 0.16)',

  textPrimary: '#FFFFFF',
  textSecondary: '#9CA0A6',
  textMuted: '#6B7280',

  danger: '#FF3B30',
  success: '#34C759',

  onLive: '#12100E', // corrigé : blanc sur ce rouge ne faisait que 3.55:1 (échoue AA 4.5:1)
  isLight: false,
};

// Palette extraite directement des pixels de l'image de marque fournie
// (fond quasi-noir/navy en dégradé, accent orange vif). Texte blanc sur cet
// orange ne passe que 3.57:1 (échoue le seuil AA 4.5:1 pour texte normal) —
// onLive utilise donc un ton très sombre plutôt que blanc, comme pour le
// thème rouge.
const orangeColors: ThemeColors = {
  backgroundTop: '#0A0B0F',
  backgroundBottom: '#1C212E',
  surface: '#20242F',
  surfaceAlt: '#2A2E3A',
  border: 'rgba(255,255,255,0.08)',

  live: '#F34D18',
  liveDim: 'rgba(243, 77, 24, 0.16)',
  warmth: '#F34D18',
  warmthDim: 'rgba(243, 77, 24, 0.16)',

  textPrimary: '#FFFFFF',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',

  danger: '#F34D18',
  success: '#34C759',

  onLive: '#12100E',
  isLight: false,
};

// Thème clair, calqué sur la maquette de référence fournie (fond blanc/gris
// très clair, cartes blanches, accent orange, textes sombres — style
// "Life360"). Contrairement aux 3 thèmes sombres, isLight:true bascule la
// StatusBar en contenu sombre (voir app/_layout.tsx).
const lightColors: ThemeColors = {
  backgroundTop: '#F5F6F8',
  backgroundBottom: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F1F4',
  border: 'rgba(0,0,0,0.08)',

  live: '#F34D18',
  liveDim: 'rgba(243, 77, 24, 0.12)',
  warmth: '#F34D18',
  warmthDim: 'rgba(243, 77, 24, 0.12)',

  textPrimary: '#111318',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',

  danger: '#FF3B30',
  success: '#34C759',

  onLive: '#12100E',
  isLight: true,
};

export const themes: Record<ThemeName, ThemeColors> = {
  blue: blueColors,
  red: redColors,
  orange: orangeColors,
  light: lightColors,
};

/** Couleur d'accent par type de groupe, déclinée par thème (le rouge n'a qu'un seul accent : lui-même). */
export const groupTypeColor: Record<ThemeName, Record<GroupType, string>> = {
  blue: {
    famille: blueColors.warmth,
    amis: blueColors.live,
    travail: '#7C9CFF',
    collaborateurs: '#B586FF',
  },
  red: {
    famille: redColors.live,
    amis: redColors.textMuted,
    travail: '#F3F4F6',
    collaborateurs: '#9CA0A6',
  },
  orange: {
    famille: orangeColors.live,
    amis: '#E8A87C',
    travail: '#9CA3AF',
    collaborateurs: '#6B7280',
  },
  light: {
    famille: '#F34D18',
    amis: '#8B5CF6',
    travail: '#3B82F6',
    collaborateurs: '#22C55E',
  },
};

export const radii = {
  sm: 8,
  md: 16,
  lg: 20,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const fonts = {
  display: 'Manrope-Bold',
  displayMedium: 'Manrope-SemiBold',
  body: 'Manrope-Regular',
  bodyMedium: 'Manrope-Medium',
} as const;

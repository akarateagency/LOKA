import { useMemo } from 'react';
import { useThemeStore } from '@/store/themeStore';
import { themes, groupTypeColor, type ThemeName, type ThemeColors } from '@/theme/tokens';

interface UseThemeResult {
  themeName: ThemeName;
  colors: ThemeColors;
  groupTypeColor: Record<string, string>;
  setTheme: (theme: ThemeName) => void;
}

/**
 * Hook central de theming. Tout écran qui affiche des couleurs doit passer
 * par ce hook plutôt que d'importer `themes.blue` en dur, pour réagir
 * correctement au switch bleu/rouge dans les réglages.
 */
export function useTheme(): UseThemeResult {
  const themeName = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  const colors = useMemo(() => themes[themeName], [themeName]);
  const groupColors = useMemo(() => groupTypeColor[themeName], [themeName]);

  return { themeName, colors, groupTypeColor: groupColors, setTheme };
}

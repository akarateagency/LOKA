import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ThemeName } from '@/theme/tokens';

interface ThemeState {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'orange',
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'loka-theme',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

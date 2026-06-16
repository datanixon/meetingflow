import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeBrand = 'tl' | 'neutral';
export type ThemeMode = 'light' | 'dark';
export type ThemeKey = `${ThemeBrand}-${ThemeMode}`;

interface ThemeStore {
  brand: ThemeBrand;
  mode: ThemeMode;
  setBrand: (brand: ThemeBrand) => void;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
}

export const themeKey = (brand: ThemeBrand, mode: ThemeMode): ThemeKey =>
  `${brand}-${mode}`;

/** Reflect the active theme onto <html data-theme>. */
export function applyTheme(brand: ThemeBrand, mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', themeKey(brand, mode));
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      brand: 'tl',
      mode: 'light',
      setBrand: (brand) => {
        set({ brand });
        applyTheme(brand, get().mode);
      },
      setMode: (mode) => {
        set({ mode });
        applyTheme(get().brand, mode);
      },
      toggleMode: () => {
        const mode = get().mode === 'light' ? 'dark' : 'light';
        set({ mode });
        applyTheme(get().brand, mode);
      },
    }),
    {
      name: 'meetingflow-theme',
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.brand, state.mode);
      },
    },
  ),
);

/** Active `${brand}-${mode}` key — use as a render/effect dependency. */
export const useThemeKey = (): ThemeKey =>
  useThemeStore((s) => themeKey(s.brand, s.mode));

import { useCallback, useEffect, useState } from 'react';

export type AppTheme = 'light' | 'dark';

export const BUNPOU_THEME_STORAGE_KEY = 'to_uchiha_bunpou_light_mode_v1';
const THEME_CHANGE_EVENT = 'to-uchiha-theme-change';

export function readStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(BUNPOU_THEME_STORAGE_KEY) === '0' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyDocumentTheme(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  const isDark = theme === 'dark';
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = theme;

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = isDark ? '#0B0D13' : '#FAFAF9';
  }
}

export function writeStoredTheme(theme: AppTheme): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BUNPOU_THEME_STORAGE_KEY, theme === 'light' ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    applyDocumentTheme(theme);
    window.dispatchEvent(new CustomEvent<AppTheme>(THEME_CHANGE_EVENT, { detail: theme }));
  }
}

export function useAppTheme() {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    const initial = readStoredTheme();
    applyDocumentTheme(initial);
    return initial;
  });

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onThemeEvent = (e: Event) => {
      const next = (e as CustomEvent<AppTheme>).detail;
      if (next === 'light' || next === 'dark') {
        setThemeState(next);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === BUNPOU_THEME_STORAGE_KEY) {
        setThemeState(readStoredTheme());
      }
    };
    window.addEventListener(THEME_CHANGE_EVENT, onThemeEvent);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, onThemeEvent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next);
    writeStoredTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: AppTheme = prev === 'light' ? 'dark' : 'light';
      writeStoredTheme(next);
      return next;
    });
  }, []);

  return {
    theme,
    isLight: theme === 'light',
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  };
}

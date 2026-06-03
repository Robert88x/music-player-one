import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ColorScheme } from '../theme';
import { getTheme } from '../theme';

const STORAGE_KEY = '@music_player_color_scheme';

type ThemeContextValue = {
  colorScheme: ColorScheme;
  isDark: boolean;
  theme: ReturnType<typeof getTheme>;
  setColorScheme: (scheme: ColorScheme) => void;
  toggleDarkMode: (enabled: boolean) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [colorScheme, setColorSchemeState] = useState<ColorScheme>('dark');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && (stored === 'light' || stored === 'dark')) {
          setColorSchemeState(stored);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setColorScheme = useCallback((scheme: ColorScheme) => {
    setColorSchemeState(scheme);
    AsyncStorage.setItem(STORAGE_KEY, scheme).catch(() => undefined);
  }, []);

  const toggleDarkMode = useCallback(
    (enabled: boolean) => {
      setColorScheme(enabled ? 'dark' : 'light');
    },
    [setColorScheme]
  );

  const value = useMemo((): ThemeContextValue => {
    const theme = getTheme(colorScheme);
    return {
      colorScheme,
      isDark: colorScheme === 'dark',
      theme,
      setColorScheme,
      toggleDarkMode,
    };
  }, [colorScheme, setColorScheme, toggleDarkMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}

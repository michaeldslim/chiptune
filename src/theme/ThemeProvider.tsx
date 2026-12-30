import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  THEMES,
  migrateThemeId,
  type ThemeColors,
  type ThemeDefinition,
  type ThemeId,
} from './themes';

const STORAGE_KEY = '@chiptune/theme';

type ThemeContextValue = {
  themeId: ThemeId;
  colors: ThemeColors;
  statusBarStyle: 'light' | 'dark';
  setThemeId: (id: ThemeId) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function statusBarFor(theme: ThemeDefinition): 'light' | 'dark' {
  if (theme.statusBar === 'dark') return 'dark';
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>('midnight');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const id = migrateThemeId(stored);
          if (id) {
            setThemeIdState(id);
            if (stored !== id) void AsyncStorage.setItem(STORAGE_KEY, id);
          }
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const setThemeId = useCallback((id: ThemeId) => {
    setThemeIdState(id);
    void AsyncStorage.setItem(STORAGE_KEY, id);
  }, []);

  const theme = THEMES[themeId];

  const value = useMemo(
    (): ThemeContextValue => ({
      themeId,
      colors: theme.colors,
      statusBarStyle: statusBarFor(theme),
      setThemeId,
    }),
    [theme, themeId, setThemeId],
  );

  if (!ready) return null;

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
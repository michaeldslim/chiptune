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

import { en } from './locales/en';
import { ko } from './locales/ko';
import { resolveLocale, type LanguagePreference, type Locale } from './resolveLocale';
import { createT, type TFunction } from './translate';

const STORAGE_KEY = '@chiptune/language';

type I18nContextValue = {
  locale: Locale;
  languagePreference: LanguagePreference;
  setLanguagePreference: (next: LanguagePreference) => void;
  t: TFunction;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [languagePreference, setLanguagePreferenceState] =
    useState<LanguagePreference>('ko');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored === 'ko' || stored === 'en' || stored === 'system') {
          setLanguagePreferenceState(stored);
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const setLanguagePreference = useCallback((next: LanguagePreference) => {
    setLanguagePreferenceState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next);
  }, []);

  const locale = useMemo(
    () => resolveLocale(languagePreference),
    [languagePreference],
  );

  const t = useMemo(() => createT(locale === 'ko' ? ko : en), [locale]);

  const value = useMemo(
    () => ({ locale, languagePreference, setLanguagePreference, t }),
    [locale, languagePreference, setLanguagePreference, t],
  );

  if (!ready) return null;

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}

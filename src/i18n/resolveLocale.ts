import { getLocales } from 'expo-localization';

export type Locale = 'ko' | 'en';
export type LanguagePreference = 'system' | Locale;

export function localeFromDevice(): Locale {
  const tag = getLocales()[0]?.languageCode ?? 'en';
  return tag.toLowerCase().startsWith('ko') ? 'ko' : 'en';
}

export function resolveLocale(preference: LanguagePreference): Locale {
  if (preference === 'system') return localeFromDevice();
  return preference;
}
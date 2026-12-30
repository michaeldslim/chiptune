export type ThemeId = 'midnight' | 'darkGreen' | 'light';

export type ThemeColors = {
  bg: string;
  card: string;
  /** Active tabs, selected chips, hum pad highlight */
  elevated: string;
  accent: string;
  accentMuted: string;
  purple: string;
  text: string;
  textDim: string;
  danger: string;
  warn: string;
  /** Text on accent-filled buttons */
  onAccent: string;
};

export type ThemeDefinition = {
  id: ThemeId;
  colors: ThemeColors;
  statusBar: 'light' | 'dark' | 'auto';
};

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  midnight: {
    id: 'midnight',
    statusBar: 'light',
    colors: {
      bg: '#0d1b2a',
      card: '#1b263b',
      elevated: '#142338',
      accent: '#00b8a9',
      accentMuted: '#3d8b87',
      purple: '#7b2cbf',
      text: '#e0e1dd',
      textDim: '#8d99ae',
      danger: '#ef476f',
      warn: '#ffd166',
      onAccent: '#0d1b2a',
    },
  },
  darkGreen: {
    id: 'darkGreen',
    statusBar: 'light',
    colors: {
      bg: '#0f1f12',
      card: '#1a3320',
      elevated: '#234029',
      accent: '#8bac0f',
      accentMuted: '#5d7309',
      purple: '#306230',
      text: '#e0ecc8',
      textDim: '#8b9c5c',
      danger: '#c43030',
      warn: '#e8c547',
      onAccent: '#0f1f12',
    },
  },
  light: {
    id: 'light',
    statusBar: 'dark',
    colors: {
      bg: '#eef1f4',
      card: '#ffffff',
      elevated: '#dce3ea',
      accent: '#008f84',
      accentMuted: '#4d9a93',
      purple: '#6a26a8',
      text: '#1a222c',
      textDim: '#5e6b7a',
      danger: '#c62828',
      warn: '#e6a700',
      onAccent: '#ffffff',
    },
  },
};

export function isThemeId(value: string): value is ThemeId {
  return value === 'midnight' || value === 'darkGreen' || value === 'light';
}

/** Map removed theme ids from older app versions. */
export function migrateThemeId(stored: string): ThemeId | null {
  if (isThemeId(stored)) return stored;
  if (stored === 'cartridge') return 'darkGreen';
  if (stored === 'neon') return 'light';
  return null;
}
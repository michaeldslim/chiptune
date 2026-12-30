import type { TranslationKey } from './locales/ko';

const BY_ID: Record<string, TranslationKey> = {
  canon: 'progression.canon',
  axis: 'progression.axis',
  fifties: 'progression.fifties',
  sensitive: 'progression.sensitive',
  royal: 'progression.royal',
  'two-five': 'progression.twoFive',
};

export function progressionTitleKey(id: string): TranslationKey {
  return BY_ID[id] ?? 'progression.canon';
}
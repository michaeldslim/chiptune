import type { TranslationKey, Translations } from './locales/ko';

export type TFunction = (key: TranslationKey, params?: Record<string, string | number>) => string;

export function createT(dict: Translations): TFunction {
  return (key, params) => {
    const parts = key.split('.');
    let cur: unknown = dict;
    for (const part of parts) {
      if (cur && typeof cur === 'object' && part in cur) {
        cur = (cur as Record<string, unknown>)[part];
      } else {
        return key;
      }
    }
    if (typeof cur !== 'string') return key;
    if (!params) return cur;
    return cur.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params[name] ?? ''));
  };
}
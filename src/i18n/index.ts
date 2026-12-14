import { fr, type Dict } from './fr.ts';
import { en } from './en.ts';

export type Lang = 'fr' | 'en';
export const DICTS: Record<Lang, Dict> = { fr, en };

/** Remplace {cle} par la valeur correspondante. */
export function fill(text: string, params: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}

export function formatDayMonth(lang: Lang, date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${DICTS[lang].cycle.mois[m - 1]}`;
}

export type { Dict };

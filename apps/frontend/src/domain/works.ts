import { categories, workItems } from '../theme';
import { normalizeText, stem, termsOf } from './text';
import type { CategoryId, Listing } from './types';

/** One kind of work and the works ticked inside it; 'all' means that no kind is chosen. */
export type WorkSelection = { category: CategoryId | 'all'; works: string[] };
export type WorkMatch = { category: CategoryId; work?: string };

export const totalWorks = Object.values(workItems).reduce((sum, list) => sum + list.length, 0);

/** Kinds of work first, then single works; every word of the query has to be found. */
export function searchWorks(query: string): WorkMatch[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean).map(stem);
  if (!words.length) return [];
  const matches = (text: string) => { const t = normalizeText(text); return words.every(w => t.includes(w)); };
  return [
    ...categories.filter(c => matches(`${c.title} ${c.short}`)).map(c => ({ category: c.id })),
    ...categories.flatMap(c => workItems[c.id].filter(matches).map(work => ({ category: c.id, work }))),
  ];
}

/** Works of the listing that belong to its own kind: only these can be chosen in the search. */
export const ownWorks = (l: Pick<Listing, 'category' | 'work_items'>) => (l.work_items ?? []).filter(work => workItems[l.category]?.includes(work));

// Як ще називають ці роботи: слова, яких немає в довіднику.
const alsoCalled: Partial<Record<CategoryId, string>> = {
  building: 'муляр цегла газоблок', roof: 'дах шифер черепиця', electric: 'електрик проводка', plumbing: 'сантехнік бойлер каналізація',
  ventilation: 'кондиціонер', drywall: 'гкл гіпсокартонник', tile: 'кахель плиточник', painting: 'маляр штукатур', windows: 'сходи зварник зварювання', landscape: 'паркан бруківка',
};
const categoryTerms = new Map<CategoryId, string[]>(categories.map(c => [c.id, termsOf([c.title, c.short, alsoCalled[c.id]])]));
const directoryTerms = new Map<CategoryId, string[]>(categories.map(c => [c.id, termsOf([c.title, c.short, alsoCalled[c.id], ...workItems[c.id]])]));

/** Words a kind of work is found by. Without ticked works it means the whole kind, so every work of it counts. */
export const workTerms = (category: CategoryId, works: string[] = []) => works.length ? [...(categoryTerms.get(category) ?? []), ...termsOf(works)] : directoryTerms.get(category) ?? [];

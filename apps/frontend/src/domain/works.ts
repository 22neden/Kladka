import { categories, workItems } from '../theme';
import type { CategoryId, Listing } from './types';

/** One kind of work and the works ticked inside it; 'all' means that no kind is chosen. */
export type WorkSelection = { category: CategoryId | 'all'; works: string[] };
export type WorkMatch = { category: CategoryId; work?: string };

export const totalWorks = Object.values(workItems).reduce((sum, list) => sum + list.length, 0);

const normalize = (text: string) => text.toLocaleLowerCase('uk').replace(/['`ʼ‘]/g, '’').replace(/ґ/g, 'г').replace(/\s+/g, ' ').trim();
// Відкидаємо закінчення, щоб «розетка» знаходила «розеток», а «плитка» — «плитки» та «плиточні».
const stem = (word: string) => {
  const short = word.length >= 5 ? word.replace(/к?[аеєиіїйоуюяь]+$/, '') : word;
  return short.length >= 4 ? short : word;
};

/** Kinds of work first, then single works; every word of the query has to be found. */
export function searchWorks(query: string): WorkMatch[] {
  const words = normalize(query).split(' ').filter(Boolean).map(stem);
  if (!words.length) return [];
  const matches = (text: string) => { const t = normalize(text); return words.every(w => t.includes(w)); };
  return [
    ...categories.filter(c => matches(`${c.title} ${c.short}`)).map(c => ({ category: c.id })),
    ...categories.flatMap(c => workItems[c.id].filter(matches).map(work => ({ category: c.id, work }))),
  ];
}

/** How many listings there are in total ('all'), in each kind of work (by id) and for each work (by title). */
export function countWorks(listings: Pick<Listing, 'category' | 'work_items'>[]) {
  const counts = new Map<string, number>([['all', listings.length]]);
  const add = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const l of listings) {
    add(l.category);
    for (const work of new Set(l.work_items)) if (workItems[l.category]?.includes(work)) add(work);
  }
  return counts;
}

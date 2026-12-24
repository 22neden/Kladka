import type { Listing } from './types';

/* Бажана дата робіт — це день «2026-12-30» без часу й часового поясу. */
const two = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dayText = (day: string) => day.split('-').reverse().join('.');
export const neededByLabel = (l: Pick<Listing, 'needed_by'>) => l.needed_by ? `До ${dayText(l.needed_by)}` : '';

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
/** The urgency that matches the date, so the filter by urgency agrees with it. */
export const urgencyFor = (day: string, today = isoDay(new Date())): NonNullable<Listing['urgency']> => {
  const left = daysBetween(today, day);
  return left <= 3 ? 'urgent' : left <= 7 ? 'week' : 'month';
};

/** Weeks of a month from Monday; empty cells are null. `month` counts from 0. */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const before = (new Date(year, month, 1).getDay() + 6) % 7, days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array<null>(before).fill(null), ...Array.from({ length: days }, (_, i) => `${year}-${two(month + 1)}-${two(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

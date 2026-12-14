import type { CategoryId, Listing, ListingKind, NewListing, Profile } from './types';
import { matchesPlace } from './places';

/** Additional search criteria; the master-related ones apply to services only. */
export type Extra = 'photos' | 'priced' | 'fresh' | 'available' | 'experienced';
export type Filters = { query: string; city: string; category: CategoryId | 'all'; workItems: string[]; minPrice: string; maxPrice: string; urgency: 'any' | 'urgent' | 'week' | 'month'; extras: Extra[]; sort: 'newest' | 'price' };
export const emptyFilters: Filters = { query: '', city: '', category: 'all', workItems: [], minPrice: '', maxPrice: '', urgency: 'any', extras: [], sort: 'newest' };
const WEEK = 7 * 86400000;
export const EXPERIENCED_YEARS = 5;
/**
 * Work items match when the listing has at least one selected item, so ticking more works widens the search.
 * `profiles` is needed only for the master-related extras; `now` is a parameter to keep the function pure.
 */
export function filterListings(listings: Listing[], kind: ListingKind | null, filters: Filters, blocked: string[] = [], profiles: Profile[] = [], now = Date.now()) {
  const q = filters.query.trim().toLocaleLowerCase('uk');
  const max = Number(filters.maxPrice.replace(',', '.'));
  const min = Number(filters.minPrice.replace(',', '.'));
  const extras = new Set(filters.extras || []);
  const works = filters.workItems || [];
  const owner = (id: string) => profiles.find(p => p.id === id);
  return listings.filter(l =>
    l.status === 'active' &&
    (!l.moderation_status || l.moderation_status === 'approved') &&
    (!kind || l.kind === kind) &&
    !blocked.includes(l.owner_id) &&
    (!q || [l.title, l.description, l.team_name, ...(l.work_items || [])].join(' ').toLocaleLowerCase('uk').includes(q)) &&
    matchesPlace(l.city, filters.city) &&
    (filters.category === 'all' || l.category === filters.category) &&
    (!works.length || works.some(w => l.work_items?.includes(w))) &&
    (!filters.minPrice || (l.price !== null && l.price >= min)) &&
    (!filters.maxPrice || (l.price !== null && l.price <= max)) &&
    (filters.urgency === 'any' || (l.kind === 'request' && l.urgency === filters.urgency)) &&
    (!extras.has('photos') || l.images.length > 0) &&
    (!extras.has('priced') || l.price !== null) &&
    (!extras.has('fresh') || now - new Date(l.created_at).getTime() <= WEEK) &&
    (!extras.has('available') || (l.kind === 'service' && owner(l.owner_id)?.availability !== 'busy' && Boolean(owner(l.owner_id)))) &&
    (!extras.has('experienced') || (l.kind === 'service' && (owner(l.owner_id)?.experience_years ?? 0) >= EXPERIENCED_YEARS))
  ).sort((a, b) => filters.sort === 'price'
    ? (a.price ?? Infinity) - (b.price ?? Infinity) || b.created_at.localeCompare(a.created_at)
    : b.created_at.localeCompare(a.created_at));
}
export function validateListing(l: NewListing): string | null {
  if (l.title.trim().length < 8 || l.title.trim().length > 100) return 'Назва має містити від 8 до 100 символів.';
  if (l.description.trim().length < 30 || l.description.trim().length > 5000) return 'Опиши роботи: від 30 до 5000 символів.';
  if (l.city.trim().length < 2 || l.city.trim().length > 80) return 'Вкажи місто або населений пункт (2–80 символів).';
  if (l.price !== null && (!Number.isFinite(l.price) || l.price < 0 || l.price > 100000000)) return 'Вкажи коректну ціну від 0 до 100 000 000 грн.';
  if (l.images.length > 6) return 'Можна додати до 6 фотографій.';
  return null;
}
export function priceLabel(l: Pick<Listing, 'price' | 'unit' | 'kind'>) {
  if (l.price === null) return 'Ціна договірна';
  const price = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(l.price);
  return (l.kind === 'service' ? 'від ' : '') + price + ' ₴' + (l.unit ? ' / ' + l.unit : '');
}
export function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
export function shortDate(value: string) {
  return new Date(value).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
}
export function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase(); }
export function otherParticipant(c: { participant_a: string; participant_b: string }, userId: string) { return c.participant_a === userId ? c.participant_b : c.participant_a; }

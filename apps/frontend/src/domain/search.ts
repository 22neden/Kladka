import { matchesPlace } from './places';
import { rankItems, type Viewer } from './recommend';
import { matchesStems, queryStems, termsOf, textScore } from './text';
import type { CategoryId, Listing, ListingKind, Profile, ProviderType } from './types';
import { ownWorks, workTerms } from './works';

/*
 * Єдині правила пошуку. Сервер переносить їх у запити до MongoDB, а застосунок користується ними напряму,
 * коли працює локально. Обидва варіанти звіряє тест сервера.
 */
export type SearchKind = ListingKind | 'master';
export type Sort = 'recommended' | 'newest' | 'price' | 'price_desc' | 'rating' | 'experience';
export type Extra = 'photos' | 'priced' | 'fresh' | 'available' | 'experienced' | 'rated';
export type Criteria = {
  kind: SearchKind; query: string; city: string; category: CategoryId | 'all'; works: string[];
  min: number | null; max: number | null; unit: string; urgency: 'any' | 'urgent' | 'week' | 'month';
  provider: ProviderType | 'any'; extras: Extra[]; sort: Sort;
  /** One word of the query is enough. The search turns it on itself when nothing has all the words. */
  anyWord?: boolean;
};
/** Search form: prices are kept as typed. */
export type Filters = {
  query: string; city: string; category: CategoryId | 'all'; workItems: string[]; minPrice: string; maxPrice: string;
  unit: string; urgency: Criteria['urgency']; provider: Criteria['provider']; extras: Extra[]; sort: Sort;
};
export const emptyFilters: Filters = { query: '', city: '', category: 'all', workItems: [], minPrice: '', maxPrice: '', unit: '', urgency: 'any', provider: 'any', extras: [], sort: 'recommended' };

export const EXPERIENCED_YEARS = 5;
export const GOOD_RATING = 4;
export const FRESH_MS = 7 * 86400000;
export const units = ['м²', 'точка', 'год', 'об’єкт', 'м.п.'];
export const sortsFor: Record<SearchKind, Sort[]> = {
  service: ['recommended', 'newest', 'price', 'price_desc', 'rating'],
  request: ['recommended', 'newest', 'price_desc', 'price'],
  master: ['recommended', 'rating', 'experience'],
};
export const extrasFor: Record<SearchKind, Extra[]> = {
  service: ['photos', 'priced', 'fresh', 'available', 'experienced', 'rated'],
  request: ['photos', 'priced', 'fresh'],
  master: ['available', 'photos', 'priced', 'experienced', 'rated'],
};

const price = (text: string) => { const n = Number(text.replace(',', '.')); return text.trim() && Number.isFinite(n) && n >= 0 ? n : null; };
/** «Від» більше за «до» просто міняємо місцями. */
export function priceRange(f: Pick<Filters, 'minPrice' | 'maxPrice'>) {
  const min = price(f.minPrice), max = price(f.maxPrice);
  return min !== null && max !== null && min > max ? { min: max, max: min } : { min, max };
}
/** Leaves only what makes sense for this kind of search, so an unseen filter can never hide the results. */
export function normalizeCriteria(c: Criteria): Criteria {
  const professional = c.kind !== 'request';
  return {
    ...c,
    query: c.query.trim(), city: c.city.trim(),
    works: c.category === 'all' ? [] : c.works,
    unit: professional ? c.unit : '',
    urgency: professional ? 'any' : c.urgency,
    provider: professional ? c.provider : 'any',
    extras: extrasFor[c.kind].filter(e => c.extras.includes(e)),
    sort: sortsFor[c.kind].includes(c.sort) ? c.sort : 'recommended',
    anyWord: c.anyWord === true,
  };
}
export const toCriteria = (kind: SearchKind, f: Filters): Criteria => normalizeCriteria({
  kind, query: f.query, city: f.city, category: f.category, works: f.workItems, ...priceRange(f), unit: f.unit, urgency: f.urgency, provider: f.provider, extras: f.extras, sort: f.sort,
});

const TERMS_LIMIT = 240;
const MASTER_TERMS_LIMIT = 600;
/** Words a listing is found by, the most important first. */
export const listingTerms = (l: Pick<Listing, 'title' | 'description' | 'team_name' | 'city' | 'category' | 'work_items'>) =>
  [...new Set([...termsOf([l.title, l.team_name, l.city]), ...workTerms(l.category, l.work_items), ...termsOf([l.description])])].slice(0, TERMS_LIMIT);

export const isPublished = (l: Pick<Listing, 'status' | 'moderation_status'>) => l.status === 'active' && (!l.moderation_status || l.moderation_status === 'approved');

type Offer = Pick<Listing, 'category' | 'city' | 'price' | 'unit' | 'images' | 'work_items'>;
const matchesOffer = (l: Offer, c: Criteria) =>
  (c.category === 'all' || l.category === c.category) &&
  (!c.works.length || c.works.some(w => l.work_items?.includes(w))) &&
  (c.min === null || (l.price !== null && l.price >= c.min)) &&
  (c.max === null || (l.price !== null && l.price <= c.max)) &&
  (!c.unit || l.unit === c.unit) &&
  (!c.extras.includes('photos') || l.images.length > 0) &&
  (!c.extras.includes('priced') || l.price !== null) &&
  matchesPlace(l.city, c.city);
/** Without a known profile these criteria cannot be confirmed. */
const matchesProvider = (p: Profile | undefined, c: Criteria) =>
  (c.provider === 'any' || (p !== undefined && (p.provider_type === 'team' ? 'team' : 'master') === c.provider)) &&
  (!c.extras.includes('available') || (p !== undefined && p.availability !== 'busy')) &&
  (!c.extras.includes('experienced') || (p?.experience_years ?? 0) >= EXPERIENCED_YEARS) &&
  (!c.extras.includes('rated') || (p?.rating ?? 0) >= GOOD_RATING);

export function matchesListing(l: Listing, owner: Profile | undefined, c: Criteria, now = Date.now()) {
  const stems = queryStems(c.query);
  return l.kind === c.kind && matchesOffer(l, c) && matchesProvider(owner, c) &&
    (c.urgency === 'any' || l.urgency === c.urgency) &&
    (!c.extras.includes('fresh') || now - time(l.created_at) <= FRESH_MS) &&
    (!stems.length || matchesStems(listingTerms(l), stems, c.anyWord));
}
export const listingRelevance = (l: Listing, stems: string[], terms: string[]) => stems.length ? textScore(stems, [...termsOf([l.title, l.team_name]), ...workTerms(l.category, l.work_items)], terms) : 0;

/** A professional with the published services. `services` holds only what other people may see. */
export type MasterSource = { profile: Profile; services: Listing[] };
/** Search result card of a master or a team. */
export type Master = { id: string; profile: Profile; services: number; price: number | null; unit: string; photos: string[]; categories: CategoryId[] };

const hasTrade = (p: Profile) => p.role === 'professional' && Boolean(p.specialties?.length) && Boolean(p.city.trim());
/** Someone who published a service, or described the specialties and the city in the profile. */
export const isMaster = ({ profile, services }: MasterSource) => services.length > 0 || hasTrade(profile);
export const masterTerms = ({ profile: p, services }: MasterSource) => [...new Set([
  ...termsOf([p.name, p.city, ...services.flatMap(s => [s.team_name, s.title, s.city])]),
  ...(p.role === 'professional' ? p.specialties ?? [] : []).flatMap(id => workTerms(id)),
  ...services.flatMap(s => workTerms(s.category, s.work_items)),
  ...termsOf([p.bio]),
])].slice(0, MASTER_TERMS_LIMIT);

function matchesMaster(m: MasterSource, c: Criteria) {
  if (!isMaster(m) || !matchesProvider(m.profile, c)) return false;
  if (m.services.some(s => matchesOffer(s, c))) return true;
  // Профіль без послуги не має ні ціни, ні фото, ні переліку робіт, тож підходить лише за фахом і містом.
  return hasTrade(m.profile) && !c.works.length && c.min === null && c.max === null && !c.unit && !c.extras.includes('photos') && !c.extras.includes('priced') &&
    (c.category === 'all' || Boolean(m.profile.specialties?.includes(c.category))) && matchesPlace(m.profile.city, c.city);
}

/** The card shows the price and the photos of the services that were searched for. */
export function masterCard({ profile, services }: MasterSource, c: Criteria): Master {
  const fitting = services.filter(s => matchesOffer(s, c));
  const shown = fitting.length ? fitting : services;
  const cheapest = shown.filter(s => s.price !== null).sort((a, b) => a.price! - b.price!)[0];
  const categories = [...new Set([...fitting.map(s => s.category), ...(profile.role === 'professional' ? profile.specialties ?? [] : []), ...services.map(s => s.category)])];
  return { id: profile.id, profile, services: services.length, price: cheapest?.price ?? null, unit: cheapest?.unit ?? '', photos: [...new Set(shown.flatMap(s => s.images))].slice(0, 3), categories };
}

export const time = (value: string | Date) => new Date(value).getTime();
const newest = (a: Listing, b: Listing) => time(b.created_at) - time(a.created_at) || a.id.localeCompare(b.id);
/** One five-star review must not outrank fifty good ones, so the average is pulled towards 4. */
export const ratingRank = (rating = 0, reviews = 0) => reviews ? (rating * reviews + 4 * 5) / (reviews + 5) : 0;
const rankOf = (p?: Profile) => ratingRank(p?.rating, p?.reviews);

type Row<I> = { item: I; score: number; reasons: string[] };
function sortRows<I>(rows: Row<I>[], compare: ((a: I, b: I) => number) | null, otherwise: (a: I, b: I) => number) {
  return rows.sort((a, b) => (compare ? compare(a.item, b.item) : b.score - a.score) || otherwise(a.item, b.item));
}

export type Facet = 'category' | 'work' | 'city';
/** `city` keeps the cities of one master together, so that a region counts the master once. */
export type Facets = { category?: Record<string, number>; work?: Record<string, number>; city?: [cities: string[], count: number][] };
export type SearchPage = { offset: number; limit: number; facets: Facet[] };
/** `items` for listings, `masters` for masters; `reasons` explain the recommended ones by id. */
export type SearchResult = {
  total: number; items: Listing[]; masters: Master[]; profiles: Profile[]; reasons: Record<string, string[]>; facets: Facets;
  /** Nothing had all the words of the query, so these have only some of them. */
  anyWord: boolean;
};

const tally = (values: Iterable<string>[]) => {
  const counts: Record<string, number> = {};
  for (const own of values) for (const value of new Set(own)) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
};
/** How many results every other choice would give: the chosen value of the same filter is ignored. */
function countFacets(wanted: Facet[], find: (changes: Partial<Criteria>) => { categories: string[]; works: string[]; cities: string[] }[]): Facets {
  const facets: Facets = {};
  if (wanted.includes('category') || wanted.includes('work')) {
    const rows = find({ category: 'all', works: [] });
    if (wanted.includes('category')) facets.category = { all: rows.length, ...tally(rows.map(r => r.categories)) };
    if (wanted.includes('work')) facets.work = tally(rows.map(r => r.works));
  }
  if (wanted.includes('city')) {
    const groups = new Map<string, [string[], number]>();
    for (const { cities } of find({ city: '' })) {
      const own = [...new Set(cities)].sort();
      const group = groups.get(own.join('\n'));
      if (group) group[1]++; else groups.set(own.join('\n'), [own, 1]);
    }
    facets.city = [...groups.values()];
  }
  return facets;
}
/** Results in the chosen place, by the `city` facet. */
export const countPlace = (cities: Facets['city'], place: string) => (cities ?? []).reduce((sum, [own, n]) => sum + (own.some(city => matchesPlace(city, place)) ? n : 0), 0);
const reasonsOf = <I extends { id: string }>(rows: Row<I>[]) => Object.fromEntries(rows.filter(r => r.reasons.length).map(r => [r.item.id, r.reasons]));

/** `matched` already passed the text search (a server filters it with an index); `terms` are kept only to rank the results. */
export function searchMasters(matched: (MasterSource & { terms?: string[] })[], c: Criteria, page: SearchPage, viewer: Viewer | null, now = Date.now()): SearchResult {
  const stems = queryStems(c.query);
  const found = matched.filter(m => matchesMaster(m, c)).map(m => ({ ...m, id: m.profile.id }));
  const compare = c.sort === 'rating' ? (a: MasterSource, b: MasterSource) => rankOf(b.profile) - rankOf(a.profile) || (b.profile.reviews ?? 0) - (a.profile.reviews ?? 0)
    : c.sort === 'experience' ? (a: MasterSource, b: MasterSource) => (b.profile.experience_years ?? 0) - (a.profile.experience_years ?? 0) || rankOf(b.profile) - rankOf(a.profile) : null;
  const rows = compare ? found.map(item => ({ item, score: 0, reasons: [] })) : rankItems(found, m => ({
    owner: m.profile, offers: m.services.filter(s => matchesOffer(s, c)),
    relevance: stems.length ? textScore(stems, termsOf([m.profile.name, ...m.services.flatMap(s => [s.team_name, s.title])]), m.terms ?? masterTerms(m)) : 0,
  }), viewer, now);
  const top = sortRows(rows, compare, (a, b) => b.services.length - a.services.length || a.id.localeCompare(b.id)).slice(page.offset, page.offset + page.limit);
  return {
    total: found.length, anyWord: c.anyWord === true, items: [], profiles: [], masters: top.map(r => masterCard(r.item, c)), reasons: reasonsOf(top),
    facets: countFacets(page.facets, changes => {
      const wider = { ...c, ...changes };
      return matched.filter(m => matchesMaster(m, wider)).map(m => {
        // Рахуємо лише те, за чим майстра справді знайдуть: послуги, що підходять, і фах із профілю.
        const offers = m.services.filter(s => matchesOffer(s, wider));
        const trade = matchesMaster({ profile: m.profile, services: [] }, wider);
        return { categories: [...offers.map(s => s.category), ...(trade ? m.profile.specialties ?? [] : [])], works: offers.flatMap(ownWorks), cities: [...offers.map(s => s.city), ...(trade ? [m.profile.city] : [])] };
      });
    }),
  };
}

export type SearchData = { listings: Listing[]; profiles: Profile[]; blocked: string[] };
/** Search over the data that is already on the device. */
export function searchLocal(data: SearchData, c: Criteria, page: SearchPage, viewer: Viewer | null, now = Date.now()): SearchResult {
  const exact = searchOnce(data, c, page, viewer, now);
  return exact.total || c.anyWord || queryStems(c.query).length < 2 ? exact : searchOnce(data, { ...c, anyWord: true }, page, viewer, now);
}
function searchOnce({ listings, profiles, blocked }: SearchData, c: Criteria, page: SearchPage, viewer: Viewer | null, now: number): SearchResult {
  const stems = queryStems(c.query);
  const people = new Map(profiles.filter(p => !blocked.includes(p.id)).map(p => [p.id, p]));
  const visible = listings.filter(l => isPublished(l) && !blocked.includes(l.owner_id));
  if (c.kind === 'master') {
    const services = new Map<string, Listing[]>();
    for (const l of [...visible].sort(newest)) if (l.kind === 'service') services.set(l.owner_id, [...(services.get(l.owner_id) ?? []), l]);
    const sources = [...people.values()].map(profile => ({ profile, services: services.get(profile.id) ?? [] }));
    return searchMasters(stems.length ? sources.filter(m => matchesStems(masterTerms(m), stems, c.anyWord)) : sources, c, page, viewer, now);
  }
  const find = (criteria: Criteria) => visible.filter(l => matchesListing(l, people.get(l.owner_id), criteria, now));
  const found = find(c);
  const owner = (l: Listing) => people.get(l.owner_id);
  const priced = (a: Listing, b: Listing) => Number(b.price !== null) - Number(a.price !== null);
  const compare = c.sort === 'newest' ? () => 0
    : c.sort === 'price' ? (a: Listing, b: Listing) => priced(a, b) || (a.price ?? 0) - (b.price ?? 0)
    : c.sort === 'price_desc' ? (a: Listing, b: Listing) => priced(a, b) || (b.price ?? 0) - (a.price ?? 0)
    : c.sort === 'rating' ? (a: Listing, b: Listing) => rankOf(owner(b)) - rankOf(owner(a)) : null;
  const rows = compare ? found.map(item => ({ item, score: 0, reasons: [] })) : rankItems(found, l => ({ owner: owner(l), offers: [l], relevance: stems.length ? listingRelevance(l, stems, listingTerms(l)) : 0 }), viewer, now);
  const top = sortRows(rows, compare, newest).slice(page.offset, page.offset + page.limit);
  return {
    total: found.length, anyWord: c.anyWord === true, items: top.map(r => r.item), masters: [], profiles: [...new Set(top.map(r => owner(r.item)))].filter(p => p !== undefined), reasons: reasonsOf(top),
    facets: countFacets(page.facets, changes => find({ ...c, ...changes }).map(l => ({ categories: [l.category], works: ownWorks(l), cities: [l.city] }))),
  };
}

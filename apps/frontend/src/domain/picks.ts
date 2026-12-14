import { regionOf } from './places';
import type { Viewer } from './recommend';
import { emptyFilters, isPublished, toCriteria, type Criteria, type SearchPage, type SearchResult } from './search';
import type { Listing } from './types';

/** A ready selection for the first screen. `listing_id` is the own request it was made for, `category` and `city` open the full list. */
export type Picked = { id: 'for-request' | 'for-trade' | 'nearby'; title: string; hint: string; listing_id?: string; kind: 'master' | 'request'; category: Criteria['category']; city: string; result: SearchResult };
type Own = Pick<Listing, 'id' | 'kind' | 'status' | 'moderation_status' | 'title' | 'category' | 'city'>;
/** Without its own hint a selection names the place where it was found. */
type Plan = Omit<Picked, 'result' | 'category' | 'city' | 'hint'> & { hint?: string; reason?: string; attempts: Criteria[] };

const LIMIT = 8;
/** Searches to try in turn: the region first, then the whole country, because many teams travel. */
function around(kind: 'master' | 'request', city: string, filters: Partial<typeof emptyFilters> = {}) {
  const region = regionOf(city);
  return [...(region ? [region] : []), ''].map(place => toCriteria(kind, { ...emptyFilters, ...filters, city: place }));
}
function plan(viewer: Viewer, own: Own[]): Plan[] {
  const request = own.find(l => l.kind === 'request' && isPublished(l));
  const plans: Plan[] = [];
  if (request) plans.push({ id: 'for-request', kind: 'master', title: 'Майстри для вашої заявки', hint: request.title, listing_id: request.id, attempts: around('master', request.city, { category: request.category }) });
  if (viewer.trades.length) plans.push({ id: 'for-trade', kind: 'request', title: 'Заявки за вашим фахом', reason: 'Ваш фах', attempts: around('request', viewer.city) });
  if (!plans.length && regionOf(viewer.city)) plans.push({ id: 'nearby', kind: 'master', title: 'Майстри поруч', attempts: around('master', viewer.city).slice(0, 1) });
  return plans;
}

/** `own` — the viewer's listings, the newest first. Runs on the server and, without it, over the local data. */
export async function collectPicks(viewer: Viewer, own: Own[], search: (c: Criteria, page: SearchPage) => SearchResult | Promise<SearchResult>): Promise<Picked[]> {
  const picks: Picked[] = [];
  for (const { attempts, reason, hint, ...about } of plan(viewer, own)) {
    for (const criteria of attempts) {
      const result = await search(criteria, { offset: 0, limit: 30, facets: [] });
      const fits = (id: string) => !reason || Boolean(result.reasons[id]?.includes(reason));
      const items = result.items.filter(l => l.owner_id !== viewer.id && fits(l.id)).slice(0, LIMIT);
      const masters = result.masters.filter(m => m.id !== viewer.id && fits(m.id)).slice(0, LIMIT);
      if (!items.length && !masters.length) continue;
      picks.push({ ...about, hint: hint ?? (criteria.city || 'Уся Україна'), category: criteria.category, city: criteria.city, result: { ...result, items, masters } });
      break;
    }
  }
  return picks;
}

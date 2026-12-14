import { useSyncExternalStore } from 'react';
import type { Listing, Profile } from '../domain/types';

/*
 * Оголошення й люди, яких показав пошук. У стані застосунку лежить лише своє, тому сторінка оголошення
 * бере знайдене звідси й відкривається одразу, а сервер уточнює дані вже після цього.
 */
type Known = { listings: ReadonlyMap<string, Listing>; profiles: ReadonlyMap<string, Profile> };
const LIMIT = 400;
const nothing: Known = { listings: new Map(), profiles: new Map() };
let known = nothing;
const watchers = new Set<() => void>();

function change(next: Known) { known = next; watchers.forEach(notify => notify()); }
/** Fresh items go to the end, so that the limit drops those not seen for a long time. */
function add<V extends { id: string }>(map: ReadonlyMap<string, V>, items: V[]): ReadonlyMap<string, V> {
  if (!items.length) return map;
  const next = new Map(map);
  for (const item of items) { next.delete(item.id); next.set(item.id, item); }
  return next.size > LIMIT ? new Map([...next].slice(-LIMIT)) : next;
}
export function remember(listings: Listing[], profiles: Profile[]) {
  if (listings.length || profiles.length) change({ listings: add(known.listings, listings), profiles: add(known.profiles, profiles) });
}
export function forgetListing(id: string) {
  if (known.listings.has(id)) change({ ...known, listings: new Map([...known.listings].filter(([key]) => key !== id)) });
}
/** Another account must not see what the previous one was shown. */
export const forgetAll = () => change(nothing);
export const knownNow = () => known;

const watch = (notify: () => void) => { watchers.add(notify); return () => { watchers.delete(notify); }; };
export const useKnown = () => useSyncExternalStore(watch, knownNow, knownNow);

import { isPublished } from './search';
import type { Listing, Offer, Order, Profile } from './types';

/*
 * Екран «Мої заявки та проєкти»: що відбувається з кожною заявкою, пропозицією та замовленням.
 * Відсотка виконання сервер не має, тому прогрес показуємо етапами замовлення.
 */
export type RequestState = 'moderation' | 'rejected' | 'hidden' | 'search' | 'chosen' | 'work' | 'done' | 'closed' | 'cancelled';
export type OfferState = 'waiting' | 'rejected' | 'withdrawn' | 'chosen' | 'work' | 'done' | 'cancelled';
export type Group = 'search' | 'work' | 'done';
/** `listing` is missing when the author deleted the request, but its order is still here. */
export type Project<S = RequestState | OfferState> = { id: string; state: S; date: string; listing?: Listing; order?: Order; offer?: Offer; waiting: number };

const orderStates = { accepted: 'chosen', in_progress: 'work', completed: 'done', cancelled: 'cancelled' } as const;
const groups: Partial<Record<RequestState | OfferState, Group>> = { moderation: 'search', search: 'search', waiting: 'search', chosen: 'work', work: 'work', done: 'done', closed: 'done' };
/** Скасоване, відхилене та приховане видно лише серед усіх. */
export const groupOf = (p: Pick<Project, 'state'>) => groups[p.state];
/** Stages of an order: 1 — the master is chosen, 2 — the work goes on, 3 — finished. */
export const STAGES = 3;
export const stageOf = (order: Pick<Order, 'status'>) => ({ accepted: 1, in_progress: 2, completed: 3, cancelled: 0 })[order.status];

type Data = { uid: string; listings: Listing[]; offers: Offer[]; orders: Order[] };
const latest = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);

/** The customer's side: every own request and the orders whose request is gone. */
export function customerProjects({ uid, listings, offers, orders }: Data): Project<RequestState>[] {
  const mine = orders.filter(o => o.customer_id === uid);
  const requests = listings.filter(l => l.owner_id === uid && l.kind === 'request');
  const known = new Set(requests.map(l => l.id));
  return [
    ...requests.map(listing => {
      const own = mine.filter(o => o.request_id === listing.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
      // Заявку повернули в публікацію: попереднє замовлення більше не описує її стан.
      const order = own.find(o => o.status === 'accepted' || o.status === 'in_progress') ?? (listing.status === 'active' ? undefined : own[0]);
      const state: RequestState = order ? orderStates[order.status]
        : listing.status === 'hidden' ? 'hidden' : listing.status === 'closed' ? 'closed'
        : isPublished(listing) ? 'search' : listing.moderation_status === 'rejected' ? 'rejected' : 'moderation';
      return { id: listing.id, state, date: listing.created_at, listing, order, waiting: offers.filter(o => o.request_id === listing.id && o.status === 'pending').length };
    }),
    ...mine.filter(o => !known.has(o.request_id)).map(order => ({ id: order.id, state: orderStates[order.status], date: order.created_at, order, waiting: 0 })),
  ].sort(latest);
}

/** The master's side: orders and the offers that have not become one. */
export function providerProjects({ uid, listings, offers, orders }: Data): Project<OfferState>[] {
  const find = (id: string) => listings.find(l => l.id === id);
  const mine = orders.filter(o => o.provider_id === uid);
  const ordered = new Set(mine.map(o => o.offer_id));
  return [
    ...mine.map(order => ({ id: order.id, state: orderStates[order.status], date: order.created_at, listing: find(order.request_id), order, waiting: 0 })),
    ...offers.filter(o => o.provider_id === uid && !ordered.has(o.id)).map(offer => ({ id: offer.id, state: offer.status === 'pending' ? 'waiting' as const : offer.status === 'accepted' ? 'chosen' as const : offer.status, date: offer.created_at, listing: find(offer.request_id), offer, waiting: 0 })),
  ].sort(latest);
}

export type SavedTab = 'team' | 'request' | 'master';
/** A service of a team, of a single master, or a request. Without a profile type the name of the team decides. */
export const savedTab = (l: Pick<Listing, 'kind' | 'team_name'>, owner?: Pick<Profile, 'provider_type'>): SavedTab =>
  l.kind === 'request' ? 'request' : (owner?.provider_type ? owner.provider_type === 'team' : Boolean(l.team_name)) ? 'team' : 'master';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { api, ApiError, hasBackend } from '../lib/api';
import { collectPicks, type Picked } from '../domain/picks';
import { viewerOf } from '../domain/recommend';
import { isMaster, isPublished, searchLocal, type Criteria, type Facet, type SearchPage, type SearchResult } from '../domain/search';
import type { CategoryId, Listing, Profile } from '../domain/types';
import { forgetListing, remember, useKnown } from './known';
import { useStore } from './AppStore';

const PAGE = 20;
const SERVER_LIMIT = 40;
const REFRESH_MS = 45000;

/*
 * Шукає сервер. Без нього (локальний режим) або зі старою версією сервера, яка ще не має пошуку,
 * ті самі правила працюють над даними, що вже є в застосунку.
 */
let onDevice = !hasBackend;
const notSupported = (e: unknown) => e instanceof ApiError && e.status === 404;
const errorText = (e: unknown) => e instanceof Error ? e.message : String(e);
const isVisible = () => Platform.OS === 'web' ? document.visibilityState !== 'hidden' : AppState.currentState === 'active';

function useSource() {
  const { listings, profiles, blocked, profile, favorites } = useStore();
  const people = useMemo(() => [...profiles.filter(p => p.id !== profile.id), profile], [profiles, profile]);
  const own = useMemo(() => listings.filter(l => l.owner_id === profile.id), [listings, profile.id]);
  const source = useRef({ listings, people, blocked, profile, own, favorites });
  useLayoutEffect(() => { source.current = { listings, people, blocked, profile, own, favorites }; });

  const viewer = useCallback(() => {
    const now = source.current;
    return viewerOf(now.profile, now.own, now.listings.filter(l => now.favorites.includes(l.id)));
  }, []);
  const find = useCallback(async (criteria: Criteria, page: SearchPage): Promise<SearchResult> => {
    if (!onDevice) {
      try {
        const result = await api<SearchResult>('/api/search', { method: 'POST', body: { ...criteria, ...page } });
        remember(result.items, [...result.profiles, ...result.masters.map(m => m.profile)]);
        return result;
      } catch (e) { if (!notSupported(e)) throw e; onDevice = true; }
    }
    const now = source.current;
    return searchLocal({ listings: now.listings, profiles: now.people, blocked: now.blocked }, criteria, page, viewer());
  }, [viewer]);
  // Зміни, після яких видачу треба порахувати знову. Збережене сюди не входить, щоб картки не мінялися місцями від натискання на сердечко.
  const basis = useMemo(() => JSON.stringify([blocked, profile.city, profile.role, profile.specialties, own.map(l => [l.id, l.status, l.moderation_status, l.category, l.city])]), [blocked, profile, own]);
  return { find, viewer, source, basis };
}

type Found = { key: string; kind: Criteria['kind']; offset: number; result: SearchResult };
const merge = (a: SearchResult, b: SearchResult): SearchResult => {
  const append = <V extends { id: string }>(x: V[], y: V[]) => [...x, ...y.filter(item => !x.some(other => other.id === item.id))];
  return { ...a, total: b.total, items: append(a.items, b.items), masters: append(a.masters, b.masters), profiles: append(a.profiles, b.profiles), reasons: { ...a.reasons, ...b.reasons } };
};
/** A quiet refresh with the same results must not move the cards: the recommendation score slowly changes with time. */
function keepOrder<V extends { id: string }>(before: V[], after: V[]) {
  const fresh = new Map(after.map(item => [item.id, item]));
  return before.length === after.length && before.every(item => fresh.has(item.id)) ? before.map(item => fresh.get(item.id)!) : after;
}

/**
 * Result list with pages. While another search is loading, the previous result stays and `loading` is true.
 * `paused` stops the quiet refresh, for example when the list is scrolled down.
 */
export function useSearch(criteria: Criteria, { paused = false, facets = 'category' }: { paused?: boolean; facets?: Facet | null } = {}) {
  const { find, basis } = useSource();
  const { kind } = criteria;
  const key = JSON.stringify(criteria);
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState<{ key: string; text: string } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const run = useRef(0);
  const busy = useRef(false);

  const load = useCallback(async (limit = PAGE, quiet = false) => {
    const mine = ++run.current;
    try {
      const result = await find(JSON.parse(key), { offset: 0, limit, facets: facets ? [facets] : [] });
      if (mine !== run.current) return;
      setFailed(null);
      setFound(before => ({ key, kind, offset: limit, result: quiet && before?.key === key ? { ...result, items: keepOrder(before.result.items, result.items), masters: keepOrder(before.result.masters, result.masters) } : result }));
    } catch (e) { if (mine === run.current && !quiet) setFailed({ key, text: errorText(e) }); }
  }, [find, key, kind, facets]);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);

  const loaded = found?.key === key ? found.offset : 0;
  const shown = useRef(0);
  useLayoutEffect(() => { shown.current = loaded; });
  const again = useCallback(() => load(Math.min(shown.current || PAGE, SERVER_LIMIT), true), [load]);
  // Власні зміни (оголошення, профіль, блокування) видно у видачі одразу.
  const counted = useRef(basis);
  useEffect(() => { if (counted.current !== basis) { counted.current = basis; void again(); } }, [basis, again]);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => { if (isVisible() && !busy.current && shown.current <= SERVER_LIMIT) void again(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [paused, again]);

  const loadMore = useCallback(async () => {
    if (busy.current || found?.key !== key || found.offset >= found.result.total) return;
    busy.current = true; setLoadingMore(true);
    const mine = run.current;
    try {
      const next = await find({ ...JSON.parse(key), anyWord: found.result.anyWord }, { offset: found.offset, limit: PAGE, facets: [] });
      if (mine === run.current) setFound(now => now?.key === key ? { ...now, offset: now.offset + PAGE, result: merge(now.result, next) } : now);
      setFailed(null);
    } catch (e) { if (mine === run.current) setFailed({ key, text: errorText(e) }); }
    finally { busy.current = false; setLoadingMore(false); }
  }, [find, found, key]);

  const error = failed?.key === key ? failed.text : '';
  const reload = useCallback(() => { setFailed(null); return load(); }, [load]);
  return {
    // Послуги, заявки й майстри — різні картки, тож чужу видачу під новим розділом не показуємо. Так само й стару, коли нова не завантажилася.
    result: found?.kind === kind && (found.key === key || !error) ? found.result : null,
    loading: found?.key !== key && !error,
    /** With a `result` it is the next page that failed, without it the search itself. */
    error, loadingMore, loadMore, reload,
    more: found?.key === key && found.offset < found.result.total,
  };
}

/** Counts for a button or a picker, without the items. Keeps the last answer until the next one, null means "do not count". */
export function useCounts(criteria: Criteria | null, facets: Facet[] = []) {
  const { find } = useSource();
  const key = criteria ? JSON.stringify([criteria, facets]) : '';
  const [found, setFound] = useState<{ session: number; result: SearchResult } | null>(null);
  // Після закриття вікна старі числа не показуємо.
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(false);
  if (Boolean(key) !== wasOpen) { setWasOpen(Boolean(key)); if (key) setSession(n => n + 1); }
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const timer = setTimeout(() => {
      const [wanted, counts] = JSON.parse(key) as [Criteria, Facet[]];
      find(wanted, { offset: 0, limit: 0, facets: counts }).then(result => { if (alive) setFound({ session, result }); }).catch(() => { /* Без числа кнопка теж працює. */ });
    }, 180);
    return () => { alive = false; clearTimeout(timer); };
  }, [key, find, session]);
  return key && found?.session === session ? found.result : null;
}

/** Ready selections: masters for the own request, requests for the trade, or masters nearby. */
export function usePicks(enabled: boolean) {
  const { viewer, source, basis } = useSource();
  const [picks, setPicks] = useState<Picked[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = async () => {
      let next: Picked[] | undefined;
      if (!onDevice) {
        try { next = (await api<{ picks: Picked[] }>('/api/recommendations')).picks; } catch (e) { if (!notSupported(e)) return; }
      }
      const now = source.current;
      next ??= await collectPicks(viewer(), now.own, (c, page) => searchLocal({ listings: now.listings, profiles: now.people, blocked: now.blocked }, c, page, viewer()));
      for (const { result } of next) remember(result.items, [...result.profiles, ...result.masters.map(m => m.profile)]);
      if (alive) setPicks(next);
    };
    void load();
    const timer = setInterval(() => { if (isVisible()) void load(); }, 5 * 60000);
    return () => { alive = false; clearInterval(timer); };
  }, [enabled, viewer, source, basis]);
  return picks;
}

type Status = 'loading' | 'ready' | 'missing' | 'error';
type Loaded<V> = { id: string; status: Status; error?: string; value?: V };

/** A listing for its own page: at once from what is known, then confirmed by the server. */
export function useListing(id: string) {
  const store = useStore();
  const known = useKnown();
  const own = store.listings.find(l => l.id === id);
  const inStore = Boolean(own);
  const [state, setState] = useState<Loaded<never>>({ id, status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!hasBackend || inStore || !id) return;
    let alive = true;
    api<{ listing: Listing; profiles: Profile[] }>('/api/listings/' + encodeURIComponent(id))
      .then(({ listing, profiles }) => { remember([listing], profiles); if (alive) setState({ id, status: 'ready' }); })
      .catch((e: unknown) => {
        const missing = notSupported(e);
        if (missing) forgetListing(id);
        if (alive) setState({ id, status: missing ? 'missing' : 'error', error: errorText(e) });
      });
    return () => { alive = false; };
  }, [id, inStore, attempt]);
  const listing = own ?? known.listings.get(id);
  const status: Status = listing ? 'ready' : !hasBackend ? 'missing' : state.id === id ? state.status : 'loading';
  return { listing, status, error: state.error ?? '', retry: () => { setState({ id, status: 'loading' }); setAttempt(n => n + 1); } };
}
/** The person behind an id, if the app has already met them. */
export function usePerson(id: string) {
  const store = useStore();
  const known = useKnown();
  return store.profile.id === id ? store.profile : store.profiles.find(p => p.id === id) ?? known.profiles.get(id);
}

export type MemberReview = { id: string; rating: number; text: string; category: CategoryId; created_at: string; author: string; author_city: string };
type Member = { profile: Profile; listings: Listing[]; reviews: MemberReview[] };
/** A public profile with the published listings and reviews. */
export function useMember(id: string) {
  const store = useStore();
  const person = usePerson(id);
  const [state, setState] = useState<Loaded<Member>>({ id, status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // Після власного відгуку сторінка має показати новий рейтинг.
  const mine = store.reviews.filter(r => r.provider_id === id).map(r => r.updated_at).join();
  useEffect(() => {
    if (onDevice || !id) return;
    let alive = true;
    api<Member>('/api/members/' + encodeURIComponent(id))
      .then(value => { remember(value.listings, [value.profile]); if (alive) setState({ id, status: 'ready', value }); })
      .catch((e: unknown) => { if (alive) setState({ id, status: notSupported(e) ? 'missing' : 'error', error: errorText(e) }); });
    return () => { alive = false; };
  }, [id, attempt, mine]);

  const loaded = state.id === id ? state : undefined;
  const published = store.listings.filter(l => l.owner_id === id && isPublished(l));
  // Старий сервер сторінки користувача не віддає: показуємо те, що є в завантаженому каталозі.
  const fallback = person && (onDevice || published.length) ? { profile: person, listings: published, reviews: [] } : undefined;
  const member: Member | undefined = loaded?.value ?? fallback;
  const status: Status = member ? 'ready' : onDevice ? 'missing' : loaded?.status ?? 'loading';
  return {
    member, person: member?.profile ?? person, status, error: loaded?.error ?? '',
    /** False while only the part known to the app is shown. */
    complete: Boolean(loaded?.value) || onDevice,
    isMaster: Boolean(member && isMaster({ profile: member.profile, services: member.listings.filter(l => l.kind === 'service') })),
    retry: () => { setState({ id, status: 'loading' }); setAttempt(n => n + 1); },
  };
}

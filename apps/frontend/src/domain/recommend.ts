import { closeness } from './places';
import type { CategoryId, Listing, Profile } from './types';

/*
 * Рекомендації без прихованих правил: бали лише за те, що можна пояснити людині. Найвагоміші причини показуємо на картці.
 * Враховуємо місто й фах із профілю, власні активні оголошення та збережене; перегляди й переписку не аналізуємо.
 */
export type Viewer = { id: string; city: string; trades: CategoryId[]; needs: { category: CategoryId; city: string }[]; likes: CategoryId[] };
type Scored = Pick<Listing, 'id' | 'kind' | 'category' | 'city' | 'price' | 'images' | 'urgency' | 'created_at'>;
/** `relevance` — how well the item fits the words of the query. */
type Subject = { owner?: Profile; offers: Scored[]; relevance?: number };

const unique = <V,>(list: V[]) => [...new Set(list)];
export function viewerOf(profile: Profile, own: Pick<Listing, 'kind' | 'status' | 'category' | 'city'>[], saved: Pick<Listing, 'category'>[]): Viewer {
  const active = own.filter(l => l.status === 'active');
  return {
    id: profile.id, city: profile.city,
    trades: unique([...(profile.role === 'professional' ? profile.specialties ?? [] : []), ...active.filter(l => l.kind === 'service').map(l => l.category)]),
    needs: active.filter(l => l.kind === 'request').map(({ category, city }) => ({ category, city })),
    likes: unique(saved.map(l => l.category)),
  };
}

const NEAR = [0, 10, 18, 30];
const nearReason = ['', 'Ваша область', 'Ваш район', 'Ваше місто'];
const days = (value: string | Date, now: number) => Math.max(0, now - new Date(value).getTime()) / 86400000;

function scoreOffer(l: Scored, viewer: Viewer | null, now: number) {
  const reasons: [weight: number, text: string][] = [];
  const request = l.kind === 'request';
  let score = request ? 20 * Math.exp(-days(l.created_at, now) / 14) : 12 * Math.exp(-days(l.created_at, now) / 30);
  if (l.price !== null) score += 5;
  if (l.images.length) score += request ? 3 : 7;
  if (request && l.urgency === 'urgent') score += 6;
  if (!viewer) return { score, reasons };
  const need = request ? undefined : viewer.needs.filter(n => n.category === l.category).map(n => closeness(n.city, l.city)).sort((a, b) => b - a)[0];
  if (need !== undefined) { score += 35; reasons.push([35, 'Для вашої заявки']); }
  if (request && viewer.trades.includes(l.category)) { score += 40; reasons.push([40, 'Ваш фах']); }
  if (need === undefined && viewer.likes.includes(l.category)) { score += 10; reasons.push([10, 'Схоже на збережене']); }
  const home = closeness(viewer.city, l.city);
  if (need && need > home) { score += NEAR[need]; reasons.push([NEAR[need], 'Поруч із вашою заявкою']); }
  else if (home) { score += NEAR[home]; reasons.push([NEAR[home], nearReason[home]]); }
  return { score, reasons };
}

function scoreOwner(p: Profile | undefined) {
  const reasons: [weight: number, text: string][] = [];
  let score = 0;
  if (p?.reviews && p.rating) {
    const weight = (p.rating - 3.5) * 14 * Math.min(1, 0.5 + p.reviews / 10);
    score += weight;
    if (p.rating >= 4.5) reasons.push([weight, 'Високий рейтинг']);
  }
  score += Math.min(p?.experience_years ?? 0, 10) * 0.6;
  if (p?.availability === 'busy') score -= 18;
  return { score, reasons };
}

const REPEAT = 8;
/** Scores every item and tells why it is here. Several items of one author move apart, so that one person does not fill the top. */
export function rankItems<I>(items: I[], subject: (item: I) => Subject, viewer: Viewer | null, now: number) {
  const rows = items.map(item => {
    const { owner, offers, relevance = 0 } = subject(item);
    // Власне людина й так знає: без особистих балів воно не займає перші місця.
    const reader = owner && owner.id === viewer?.id ? null : viewer;
    // Майстра без послуг оцінюємо за фахом і містом із профілю.
    const trades = offers.length ? offers : (owner?.specialties ?? []).map(category => ({ id: '', kind: 'service' as const, category, city: owner!.city, price: null, images: [], created_at: new Date(0).toISOString() }));
    const best = trades.map(l => scoreOffer(l, reader, now)).sort((a, b) => b.score - a.score)[0] ?? { score: 0, reasons: [] };
    const person = offers[0]?.kind === 'request' ? { score: 0, reasons: [] } : scoreOwner(owner);
    const reasons = [...best.reasons, ...person.reasons].sort((a, b) => b[0] - a[0]).slice(0, 2).map(r => r[1]);
    return { item, owner: owner?.id, score: best.score + person.score + relevance, reasons };
  }).sort((a, b) => b.score - a.score);
  const seen = new Map<string, number>();
  for (const row of rows) {
    if (!row.owner) continue;
    const repeats = seen.get(row.owner) ?? 0;
    row.score -= repeats * REPEAT;
    seen.set(row.owner, repeats + 1);
  }
  return rows;
}

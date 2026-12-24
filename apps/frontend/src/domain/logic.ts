import type { Listing, NewListing, Profile } from './types';

export function validateListing(l: NewListing): string | null {
  if (l.title.trim().length < 8 || l.title.trim().length > 100) return 'Назва має містити від 8 до 100 символів.';
  if (l.description.trim().length < 30 || l.description.trim().length > 5000) return 'Опиши роботи: від 30 до 5000 символів.';
  if (l.city.trim().length < 2 || l.city.trim().length > 80) return 'Вкажи місто або населений пункт (2–80 символів).';
  if (l.price !== null && (!Number.isFinite(l.price) || l.price < 0 || l.price > 100000000)) return 'Вкажи коректну ціну від 0 до 100 000 000 грн.';
  if (l.images.length > 6) return 'Можна додати до 6 фотографій.';
  return null;
}
/** «850 ₴ / м²» */
export const money = (price: number, unit = '') => new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(price) + ' ₴' + (unit ? ' / ' + unit : '');
export function priceLabel(l: Pick<Listing, 'price' | 'unit' | 'kind'>) {
  return l.price === null ? 'Ціна договірна' : (l.kind === 'service' ? 'від ' : '') + money(l.price, l.unit);
}
export function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
export const ratingLabel = (rating: number) => new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rating);
export const reviewsLabel = (n: number) => `${n} ${plural(n, 'відгук', 'відгуки', 'відгуків')}`;
export const yearsLabel = (n: number) => `${n} ${plural(n, 'рік', 'роки', 'років')}`;
/** Who does the work: a single master or a team with its size. */
export const providerLabel = (p: Pick<Profile, 'provider_type' | 'team_size'>) =>
  p.provider_type !== 'team' ? 'Майстер' : 'Бригада' + (p.team_size ? `, ${p.team_size} ${plural(p.team_size, 'людина', 'людини', 'людей')}` : '');
/** Empty until an administrator has checked the person. */
export const trustLabel = (p: Pick<Profile, 'provider_type' | 'trusted'>) => !p.trusted ? '' : p.provider_type === 'team' ? 'Перевірена бригада' : 'Перевірений майстер';
export function shortDate(value: string) {
  return new Date(value).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
}
/** «Майстерня "Світло"» → «МС»: quotes and other signs are not letters. */
export const initials = (name: string) => (name.match(/[\p{L}\p{N}][\p{L}\p{N}’']*/gu) ?? []).slice(0, 2).map(word => word[0]).join('').toUpperCase();
export function otherParticipant(c: { participant_a: string; participant_b: string }, userId: string) { return c.participant_a === userId ? c.participant_b : c.participant_a; }

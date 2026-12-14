import { categories } from '../theme';
import type { Profile } from './types';
export function validateProfile(p: Profile) {
  if (p.name.trim().length < 2 || p.name.trim().length > 80) return 'Ім’я має містити 2–80 символів.';
  if (p.city.trim().length < 2 || p.city.trim().length > 80) return 'Вкажіть населений пункт (2–80 символів).';
  if (p.bio.length > 1500) return 'Опис має містити до 1500 символів.';
  if (!['customer', 'professional'].includes(p.role)) return 'Виберіть роль.';
  if (!Number.isInteger(p.experience_years ?? 0) || (p.experience_years ?? 0) < 0 || (p.experience_years ?? 0) > 80) return 'Досвід: ціле число від 0 до 80 років.';
  if (p.specialties?.some(id => !categories.some(c => c.id === id))) return 'Перевірте спеціалізації.';
  if (p.availability && !['available', 'busy'].includes(p.availability)) return 'Перевірте статус доступності.';
  if (p.provider_type && !['master', 'team'].includes(p.provider_type)) return 'Вкажіть, чи працюєте самостійно, чи бригадою.';
  if (p.provider_type === 'team' && p.team_size !== undefined && (!Number.isInteger(p.team_size) || p.team_size < 2 || p.team_size > 500)) return 'У бригаді має бути від 2 до 500 людей.';
  return null;
}
export function profileCompletion(p: Profile) {
  const steps = [{ label: 'Ім’я', done: p.name.trim().length >= 2 }, { label: 'Місто', done: p.city.trim().length >= 2 }, { label: 'Про себе', done: p.bio.trim().length >= 20 }, { label: 'Фото профілю', done: Boolean(p.avatar_url) }, ...(p.role === 'professional' ? [{ label: 'Спеціалізації', done: Boolean(p.specialties?.length) }] : [])];
  return { steps, percent: Math.round(100 * steps.filter(s => s.done).length / steps.length) };
}
/** den***693@gmail.com — enough to recognise your own address without exposing it on screen. */
export function maskEmail(email: string) {
  const at = email.lastIndexOf('@');
  if (at < 1) return email;
  const local = email.slice(0, at), domain = email.slice(at);
  const visible = local.length > 6 ? 3 : local.length > 3 ? 1 : 0;
  return (visible ? local.slice(0, visible) : local[0]) + '***' + (visible ? local.slice(-visible) : '') + domain;
}
/** Short, readable account ID for support conversations. */
export function shortId(id: string) { return id.replace(/-/g, '').slice(0, 8).toUpperCase(); }

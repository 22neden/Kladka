import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyFilters, filterListings, priceLabel, validateListing, otherParticipant } from '../src/domain/logic';
import { initialLocalData, sampleListings, sampleProfiles } from '../src/data';
import type { NewListing } from '../src/domain/types';
import { maskEmail, shortId } from '../src/domain/profile';

test('search combines kind, Ukrainian case-insensitive text, city and category', () => {
  const found = filterListings(sampleListings, 'service', { ...emptyFilters, query: 'ПЛИТКА', city: 'рівне', category: 'tile' });
  assert.equal(found.length, 1);
  assert.equal(found[0].category, 'tile');
});
test('hidden, closed, unapproved and blocked listings never enter the public catalog', () => {
  const original = sampleListings[0];
  const rows = [{ ...original, status: 'hidden' as const }, { ...original, status: 'closed' as const }, { ...original, moderation_status: 'pending' as const }, { ...original, moderation_status: 'rejected' as const }];
  assert.equal(filterListings(rows, 'service', emptyFilters).length, 0);
  assert.equal(filterListings([original], 'service', emptyFilters, [original.owner_id]).length, 0);
});
test('price filters handle zero, null prices and numeric ordering', () => {
  const rows = [null, 0, 150, 20].map((price, i) => ({ ...sampleListings[0], id: String(i), price }));
  assert.deepEqual(filterListings(rows, null, { ...emptyFilters, sort: 'price' }).map(l => l.price), [0, 20, 150, null]);
  assert.deepEqual(filterListings(rows, null, { ...emptyFilters, maxPrice: '20', sort: 'price' }).map(l => l.price), [0, 20]);
});
test('price range and urgency filters combine with listing criteria', () => {
  const rows = sampleListings.map((listing, i) => ({
    ...listing,
    id: String(i),
    kind: 'request' as const,
    price: i * 100,
    urgency: i % 2 ? 'week' as const : 'urgent' as const,
  }));
  const found = filterListings(rows, null, { ...emptyFilters, minPrice: '100', maxPrice: '300', urgency: 'week' });
  assert.deepEqual(found.map(listing => listing.price), [100, 300]);
  // Services never carry a real deadline, so an urgency filter must not match them.
  assert.equal(filterListings([{ ...rows[1], kind: 'service' }], null, { ...emptyFilters, urgency: 'week' }).length, 0);
});
test('work items match any selected item; extra criteria narrow results', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  const day = (d: number) => new Date(now - d * 86400000).toISOString();
  const [busy, free] = [{ ...sampleProfiles[0], id: 'busy', availability: 'busy' as const, experience_years: 10 }, { ...sampleProfiles[1], id: 'free', availability: 'available' as const, experience_years: 2 }];
  const base = { ...sampleListings[0], kind: 'service' as const, status: 'active' as const };
  const rows = [
    { ...base, id: 'a', owner_id: busy.id, work_items: ['Затирання швів'], images: ['x'], price: 500, created_at: day(1) },
    { ...base, id: 'b', owner_id: free.id, work_items: ['Свердління отворів у плитці'], images: [], price: null, created_at: day(20) },
    { ...base, id: 'c', owner_id: free.id, work_items: [], images: ['x'], price: 100, created_at: day(3) },
  ];
  const ids = (f: Partial<typeof emptyFilters>) => filterListings(rows, 'service', { ...emptyFilters, ...f }, [], [busy, free], now).map(l => l.id).sort();
  assert.deepEqual(ids({ workItems: ['Затирання швів', 'Свердління отворів у плитці'] }), ['a', 'b']);
  assert.deepEqual(ids({ extras: ['photos'] }), ['a', 'c']);
  assert.deepEqual(ids({ extras: ['priced'] }), ['a', 'c']);
  assert.deepEqual(ids({ extras: ['fresh'] }), ['a', 'c']);
  assert.deepEqual(ids({ extras: ['available'] }), ['b', 'c']);
  assert.deepEqual(ids({ extras: ['experienced'] }), ['a']);
  assert.deepEqual(ids({ extras: ['photos', 'available'] }), ['c']);
  // Without a known owner profile, master criteria cannot be confirmed.
  assert.deepEqual(filterListings(rows, 'service', { ...emptyFilters, extras: ['available'] }, [], [], now), []);
});
test('invalid budgets cannot be published; optional budget stays negotiable', () => {
  const draft: NewListing = { ...sampleListings[0] };
  assert.equal(validateListing({ ...draft, price: null }), null);
  assert.match(validateListing({ ...draft, price: NaN })!, /ціну/);
  assert.match(validateListing({ ...draft, price: -1 })!, /ціну/);
  assert.match(validateListing({ ...draft, title: 'мало' })!, /Назва/);
  assert.match(validateListing({ ...draft, description: 'коротко' })!, /Опиши/);
  assert.match(validateListing({ ...draft, images: Array(7).fill('photo') })!, /6/);
});
test('fresh local workspaces do not share mutable user state', () => {
  const a = initialLocalData(); const b = initialLocalData();
  a.favorites.push('x');
  assert.deepEqual(b.favorites, []);
  assert.deepEqual(b.messages, []);
});
test('price labels distinguish service rates and job budgets', () => {
  assert.equal(priceLabel({ kind: 'service', price: null, unit: 'м²' }), 'Ціна договірна');
  assert.match(priceLabel({ kind: 'service', price: 850, unit: 'м²' }), /^від 850 ₴ \/ м²$/);
  assert.match(priceLabel({ kind: 'request', price: 850, unit: 'об’єкт' }), /^850 ₴ \/ об’єкт$/);
});
test('chat peer selection works in either participant order', () => {
  assert.equal(otherParticipant({ participant_a: 'a', participant_b: 'b' }, 'a'), 'b');
  assert.equal(otherParticipant({ participant_a: 'a', participant_b: 'b' }, 'b'), 'a');
});
test('profile menu masks email and shortens account ID', () => {
  assert.equal(maskEmail('denisdemcuk693@gmail.com'), 'den***693@gmail.com');
  assert.equal(maskEmail('anna@ukr.net'), 'a***a@ukr.net');
  assert.equal(maskEmail('ab@x.ua'), 'a***@x.ua');
  assert.equal(maskEmail('not-an-email'), 'not-an-email');
  assert.equal(shortId('3f2a9c1b-0000-4000-8000-000000000001'), '3F2A9C1B');
});

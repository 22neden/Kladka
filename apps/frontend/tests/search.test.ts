import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleListings, sampleProfiles } from '../src/data';
import { centres, closeness, matchesPlace, placeCriteria, placeKeys, placeTree } from '../src/domain/places';
import { collectPicks } from '../src/domain/picks';
import { viewerOf } from '../src/domain/recommend';
import { countPlace, emptyFilters, priceRange, ratingRank, searchLocal, toCriteria, type Facet, type Filters, type SearchKind } from '../src/domain/search';
import { queryStems, termsOf, matchesStems } from '../src/domain/text';
import type { Listing, Profile } from '../src/domain/types';

const now = Date.parse('2026-12-14T12:00:00Z');
const day = (d: number) => new Date(now - d * 86400000).toISOString();
const run = (data: { listings: Listing[]; profiles?: Profile[]; blocked?: string[] }, kind: SearchKind, filters: Partial<Filters> = {}, facets: Facet[] = [], viewer: Parameters<typeof searchLocal>[3] = null) =>
  searchLocal({ profiles: [], blocked: [], ...data }, toCriteria(kind, { ...emptyFilters, sort: 'newest', ...filters }), { offset: 0, limit: 100, facets }, viewer, now);
const person = (id: string, changes: Partial<Profile> = {}): Profile => ({ id, name: 'Майстер ' + id, city: 'Рівне', bio: '', role: 'professional', specialties: [], ...changes });
const service = (id: string, owner_id: string, changes: Partial<Listing> = {}): Listing => ({ ...sampleListings[0], id, owner_id, kind: 'service', title: 'Послуга ' + id, description: 'Опис послуги', team_name: '', category: 'tile', city: 'Рівне', price: 500, unit: 'м²', images: [], created_at: day(1), ...changes });

test('every word of the query is found in other forms, in any field', () => {
  const found = (text: string, query: string) => matchesStems(termsOf([text]), queryStems(query));
  assert.ok(found('Укладання плитки у ванній кімнаті', 'ПЛИТКА ванна'));
  assert.ok(found('Електрика та електромонтаж', 'електрик'));
  assert.ok(found('Покрівельні роботи', 'покрівельника'));
  assert.ok(found('Штроблення під кабель, розетки', 'розеток'));
  assert.ok(found('Збірка електричних щитків', 'щиток'));
  assert.ok(found('Ремонт даху', 'дахи'));
  assert.ok(found('Фарбування стін', 'стіни'));
  assert.ok(found('Монтаж вікон', 'вікон'));
  assert.ok(!found('Укладання плитки', 'плитка електрика'));
  // Службові слова не звужують пошук, але якщо інших немає, шукаємо за ними.
  assert.deepEqual(queryStems('Шукаю майстра для плитки'), ['плит']);
  assert.deepEqual(queryStems('бригада'), ['бригад']);
});
test('search combines kind, text, city and category', () => {
  const found = run({ listings: sampleListings }, 'service', { query: 'ПЛИТКА', city: 'рівне', category: 'tile' });
  assert.deepEqual(found.items.map(l => l.category), ['tile']);
  assert.equal(found.total, 1);
});
test('when nothing has all the words, results with some of them are shown and marked', () => {
  const listings = [service('a', 'x', { title: 'Укладання плитки' }), service('b', 'x', { title: 'Ремонт даху', category: 'roof' })];
  assert.deepEqual([run({ listings }, 'service', { query: 'укладання плитки' }).anyWord, run({ listings }, 'service', { query: 'покласти плитку' }).anyWord], [false, true]);
  assert.deepEqual(run({ listings }, 'service', { query: 'покласти плитку' }).items.map(l => l.id), ['a']);
  assert.equal(run({ listings }, 'service', { query: 'космодром' }).total, 0);
});
test('hidden, closed, unapproved and blocked listings never enter the search', () => {
  const original = sampleListings[0];
  const listings = [{ ...original, status: 'hidden' as const }, { ...original, status: 'closed' as const }, { ...original, moderation_status: 'pending' as const }, { ...original, moderation_status: 'rejected' as const }];
  assert.equal(run({ listings }, 'service').total, 0);
  assert.equal(run({ listings: [original], blocked: [original.owner_id] }, 'service').total, 0);
  assert.equal(run({ listings: [original], profiles: sampleProfiles, blocked: [original.owner_id] }, 'master').total, 0);
});
test('budget handles zero, missing prices, units and a reversed range', () => {
  const listings = [null, 0, 150, 20].map((price, i) => service(String(i), 'x', { price, unit: i === 2 ? 'точка' : 'м²' }));
  const prices = (filters: Partial<Filters>) => run({ listings }, 'service', filters).items.map(l => l.price);
  assert.deepEqual(prices({ sort: 'price' }), [0, 20, 150, null]);
  assert.deepEqual(prices({ sort: 'price_desc' }), [150, 20, 0, null]);
  assert.deepEqual(prices({ sort: 'price', maxPrice: '20' }), [0, 20]);
  assert.deepEqual(prices({ sort: 'price', minPrice: '200', maxPrice: '10' }), [20, 150]);
  assert.deepEqual(prices({ sort: 'price', unit: 'точка' }), [150]);
  assert.deepEqual(priceRange({ minPrice: '1,5', maxPrice: 'abc' }), { min: 1.5, max: null });
});
test('filters of another kind of search do not hide the results', () => {
  const request: Listing = { ...service('r', 'x'), kind: 'request', urgency: 'week' };
  assert.equal(run({ listings: [request] }, 'request', { urgency: 'week', provider: 'team', unit: 'год', extras: ['available'] }).total, 1);
  assert.equal(run({ listings: [request] }, 'request', { urgency: 'urgent' }).total, 0);
  assert.equal(run({ listings: [service('s', 'x')] }, 'service', { urgency: 'urgent' }).total, 1);
});
test('ticked works widen the search; criteria about the master narrow it', () => {
  const profiles = [person('busy', { availability: 'busy', experience_years: 10, rating: 4.8, reviews: 3 }), person('free', { experience_years: 2, provider_type: 'team' })];
  const listings = [
    service('a', 'busy', { work_items: ['Затирання швів'], images: ['x'], created_at: day(1) }),
    service('b', 'free', { work_items: ['Свердління отворів у плитці'], price: null, created_at: day(20) }),
    service('c', 'free', { images: ['x'], created_at: day(3) }),
  ];
  const ids = (filters: Partial<Filters>) => run({ listings, profiles }, 'service', filters).items.map(l => l.id).sort();
  assert.deepEqual(ids({ category: 'tile', workItems: ['Затирання швів', 'Свердління отворів у плитці'] }), ['a', 'b']);
  assert.deepEqual(ids({ extras: ['photos'] }), ['a', 'c']);
  assert.deepEqual(ids({ extras: ['priced'] }), ['a', 'c']);
  assert.deepEqual(ids({ extras: ['fresh'] }), ['a', 'c']);
  assert.deepEqual(ids({ extras: ['available'] }), ['b', 'c']);
  assert.deepEqual(ids({ extras: ['experienced'] }), ['a']);
  assert.deepEqual(ids({ extras: ['rated'] }), ['a']);
  assert.deepEqual(ids({ extras: ['photos', 'available'] }), ['c']);
  assert.deepEqual(ids({ provider: 'team' }), ['b', 'c']);
  assert.deepEqual(ids({ provider: 'master' }), ['a']);
  // Без відомого профілю підтвердити ці критерії неможливо.
  assert.equal(run({ listings }, 'service', { extras: ['available'] }).total, 0);
});
test('masters are found by one fitting service or by the trade from the profile', () => {
  const profiles = [
    person('tiler', { city: 'Львів', experience_years: 3 }),
    person('electrician', { specialties: ['electric'], provider_type: 'team', experience_years: 12 }),
    person('customer', { role: 'customer', specialties: ['tile'] }),
    person('empty'),
  ];
  const listings = [service('cheap', 'tiler', { city: 'Львів', price: 400, images: ['p1', 'p2'] }), service('other', 'tiler', { city: 'Рівне', category: 'roof', price: 100 })];
  const find = (filters: Partial<Filters>) => run({ listings, profiles }, 'master', { sort: 'experience', ...filters }).masters;
  assert.deepEqual(find({}).map(m => m.id), ['electrician', 'tiler']);
  assert.deepEqual(find({ category: 'tile' }).map(m => [m.id, m.price, m.unit, m.photos.length, m.services]), [['tiler', 400, 'м²', 2, 2]]);
  // Плитку цей майстер робить у Львові, а в Рівному лише дахи.
  assert.deepEqual(find({ category: 'tile', city: 'Рівне' }), []);
  assert.deepEqual(find({ category: 'tile', maxPrice: '200' }), []);
  assert.deepEqual(find({ category: 'electric', city: 'Рівненська область' }).map(m => m.id), ['electrician']);
  // Профіль без послуги не підтверджує ні ціну, ні окрему роботу.
  assert.deepEqual(find({ category: 'electric', maxPrice: '900' }), []);
  assert.deepEqual(find({ provider: 'team' }).map(m => m.id), ['electrician']);
  assert.deepEqual(find({ query: 'розетки' }).map(m => m.id), ['electrician']);
  assert.deepEqual(find({ query: 'майстер tiler' }).map(m => m.id), ['tiler']);
});
test('facets show what every other choice would give', () => {
  const profiles = [person('a'), person('b', { city: 'Дубно', specialties: ['electric'] })];
  const listings = [
    service('1', 'a', { work_items: ['Затирання швів', 'Затирання швів'] }),
    service('2', 'a', { city: 'Дубно', work_items: ['Затирання швів', 'Монтаж освітлення'] }),
    service('3', 'b', { category: 'roof', city: 'Львів' }),
  ];
  const listingFacets = run({ listings, profiles }, 'service', { category: 'tile', city: 'Рівне' }, ['category', 'work', 'city']).facets;
  assert.deepEqual(listingFacets.category, { all: 1, tile: 1 });
  assert.deepEqual(listingFacets.work, { 'Затирання швів': 1 });
  assert.equal(countPlace(listingFacets.city, 'Рівненська область'), 2);
  const facets = run({ listings, profiles }, 'master', {}, ['category', 'work', 'city']).facets;
  assert.deepEqual(facets.category, { all: 2, tile: 1, roof: 1, electric: 1 });
  // Обидва міста одного майстра лежать в області, але майстер один.
  assert.equal(countPlace(facets.city, 'Рівненська область'), 2);
  assert.equal(countPlace(facets.city, 'Дубно'), 2);
  for (const place of ['', 'Рівне', 'Дубно', 'Дубенський район', 'Львівська область'])
    assert.equal(countPlace(facets.city, place), run({ listings, profiles }, 'master', { city: place }).total, place);
});
test('rating order respects the number of reviews', () => {
  assert.ok(ratingRank(4.9, 40) > ratingRank(5, 1));
  assert.ok(ratingRank(3, 10) > ratingRank(undefined, 0));
  const profiles = [person('new'), person('one', { rating: 5, reviews: 1 }), person('many', { rating: 4.9, reviews: 40 })];
  const listings = profiles.map(p => service(p.id, p.id));
  assert.deepEqual(run({ listings, profiles }, 'service', { sort: 'rating' }).items.map(l => l.id), ['many', 'one', 'new']);
  assert.deepEqual(run({ listings, profiles }, 'master', { sort: 'rating' }).masters.map(m => m.id), ['many', 'one', 'new']);
});
test('recommendations use the request, the place and the trade, and explain themselves', () => {
  const profiles = [person('near'), person('far', { city: 'Львів' }), person('roofer')];
  const listings = [service('1', 'near'), service('2', 'far', { city: 'Львів' }), service('3', 'roofer', { category: 'roof' })];
  const request: Listing = { ...service('need', 'me'), kind: 'request' };
  const customer = viewerOf(person('me', { role: 'customer' }), [request], []);
  const best = run({ listings, profiles }, 'master', { sort: 'recommended' }, [], customer);
  assert.deepEqual(best.masters.map(m => m.id), ['near', 'far', 'roofer']);
  assert.deepEqual(best.reasons.near, ['Для вашої заявки', 'Ваше місто']);
  assert.deepEqual(best.reasons.far, ['Для вашої заявки']);
  const roofer = viewerOf(person('roofer', { specialties: ['roof'] }), [listings[2]], []);
  const requests = [{ ...request, id: 'tile', created_at: day(0) }, { ...request, id: 'roof', category: 'roof' as const, created_at: day(9) }];
  const jobs = run({ listings: requests }, 'request', { sort: 'recommended' }, [], roofer);
  assert.deepEqual(jobs.items.map(l => l.id), ['roof', 'tile']);
  assert.deepEqual(jobs.reasons.roof, ['Ваш фах', 'Ваше місто']);
});
test('own listings get no personal bonus, so they do not take the first places', () => {
  const me = person('me', { specialties: ['tile'] });
  const requests = ['me', 'other'].map(owner => ({ ...service('of-' + owner, owner), kind: 'request' as const, created_at: day(owner === 'me' ? 0 : 5) }));
  const found = run({ listings: requests, profiles: [me, person('other')] }, 'request', { sort: 'recommended' }, [], viewerOf(me, [], []));
  assert.deepEqual(found.items.map(l => l.id), ['of-other', 'of-me']);
  assert.deepEqual([found.reasons['of-other'], found.reasons['of-me'] ?? []], [['Ваш фах', 'Ваше місто'], []]);
});
test('selections for the first screen name the place where they were found and skip own items', async () => {
  const me = person('me', { specialties: ['tile'] });
  const request = (id: string, owner: string, city: string, category: Listing['category'] = 'tile'): Listing => ({ ...service(id, owner, { city, category }), kind: 'request' });
  const picks = (listings: Listing[], own: Listing[], profile = me) => {
    const viewer = viewerOf(profile, own, []);
    return collectPicks(viewer, own, (criteria, page) => searchLocal({ listings, profiles: [me, person('tiler'), person('far', { city: 'Львів' })], blocked: [] }, criteria, page, viewer, now));
  };
  // У своїй області є заявка за фахом: далі не шукаємо.
  const near = await picks([request('a', 'x', 'Дубно'), request('b', 'x', 'Київ'), request('mine', 'me', 'Рівне')], []);
  assert.deepEqual(near.map(p => [p.id, p.hint, p.city, p.result.items.map(l => l.id)]), [['for-trade', 'Рівненська область', 'Рівненська область', ['a']]]);
  // Поруч немає: уся країна, і підпис каже саме це.
  const far = await picks([request('b', 'x', 'Київ'), request('c', 'x', 'Рівне', 'roof')], []);
  assert.deepEqual(far.map(p => [p.hint, p.city, p.result.items.map(l => l.id)]), [['Уся Україна', '', ['b']]]);
  // Для власної заявки підписом є її назва, а майстри без потрібного виду робіт не потрапляють.
  const own = request('need', 'me', 'Рівне');
  const masters = await picks([own, service('1', 'tiler'), service('2', 'far', { city: 'Львів', category: 'roof' })], [own], person('me', { role: 'customer' }));
  assert.deepEqual(masters.map(p => [p.id, p.hint, p.listing_id, p.result.masters.map(m => m.id)]), [['for-request', own.title, 'need', ['tiler']]]);
  assert.deepEqual(await picks([], []), []);
});
test('one author does not fill the top of the recommendations', () => {
  const profiles = [person('busy-author'), person('other')];
  const listings = [...[1, 2, 3, 4].map(i => service('m' + i, 'busy-author', { created_at: day(0) })), service('o', 'other', { created_at: day(5) })];
  assert.equal(run({ listings, profiles }, 'service', { sort: 'recommended' }).items[1].id, 'o');
});
test('pages follow one another without repeats', () => {
  const listings = Array.from({ length: 25 }, (_, i) => service(String(i).padStart(2, '0'), 'x', { created_at: day(i % 5) }));
  const page = (offset: number) => searchLocal({ listings, profiles: [], blocked: [] }, toCriteria('service', { ...emptyFilters, sort: 'newest' }), { offset, limit: 10, facets: [] }, null, now);
  const ids = [0, 10, 20].flatMap(offset => page(offset).items.map(l => l.id));
  assert.equal(new Set(ids).size, 25);
  assert.equal(page(0).total, 25);
});
test('place keys for the index give exactly the same answer as the place rule', () => {
  const texts = [...centres, ...placeTree.flatMap(r => [r.name, ...r.raions]), 'Дубно', 'Миколаїв, Стрийський район', 'Городок', 'Городок, Львівський район', 'Шпанів', 'Шпанів, Рівненський район',
    'Рівне, Вінницька область', 'Рівне, Рівненська область', ' м. рівне ', 'Червоноград', 'Шептицький', 'Невідоме село', 'Південне', 'Бровари', ''];
  const keys = new Map(texts.map(text => [text, placeKeys(text)]));
  for (const chosen of texts) {
    const criteria = placeCriteria(chosen);
    for (const text of texts) assert.equal(!criteria || criteria.some(k => keys.get(text)!.includes(k)), matchesPlace(text, chosen), `«${text}» у «${chosen}»`);
  }
});
test('closeness goes from the city to the region', () => {
  assert.deepEqual([closeness('Рівне', 'м. Рівне'), closeness('Рівне', 'Шпанів, Рівненський район'), closeness('Рівне', 'Дубно'), closeness('Рівне', 'Львів'), closeness('Київ', 'Бровари'), closeness('', 'Рівне')], [3, 2, 1, 0, 1, 0]);
});

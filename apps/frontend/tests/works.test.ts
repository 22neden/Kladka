import assert from 'node:assert/strict';
import test from 'node:test';
import { categories, workItems } from '../src/theme';
import { ownWorks, searchWorks, totalWorks, workTerms } from '../src/domain/works';

const titles = (query: string) => searchWorks(query).map(m => m.work ?? m.category);

test('the directory has 14 kinds of work and 91 unique works', () => {
  assert.equal(categories.length, 14);
  assert.equal(totalWorks, 91);
  assert.equal(new Set(Object.values(workItems).flat()).size, 91);
  for (const c of categories) assert.ok(workItems[c.id]?.length, c.id);
});
test('search finds kinds of work and works in other word forms', () => {
  assert.equal(titles('плитка')[0], 'tile');
  assert.ok(titles('плитка').includes('Зарізка плитки під кутом 45°'));
  assert.ok(titles('розетка').includes('Встановлення розеток, вимикачів, терморегуляторів'));
  assert.ok(titles('грунтування').includes('Ґрунтування поверхонь'));
  assert.ok(titles("обв'язка").includes('Обв’язка котельні'));
  assert.deepEqual(titles('демонтаж труб'), ['Демонтаж сантехніки та труб']);
  assert.deepEqual(titles('  '), []);
  assert.deepEqual(titles('космодром'), []);
  for (const c of categories) for (const work of workItems[c.id]) assert.ok(titles(work).includes(work), work);
});
test('a listing is found by the works it really includes', () => {
  assert.deepEqual(ownWorks({ category: 'tile', work_items: ['Затирання швів', 'Монтаж освітлення', 'Своя назва'] }), ['Затирання швів']);
  // Обраний вид без окремих робіт означає весь розділ, а відмічені роботи його уточнюють.
  assert.ok(workTerms('electric').includes('розеток'));
  assert.ok(!workTerms('electric', ['Монтаж освітлення']).includes('розеток'));
  assert.ok(workTerms('electric', ['Монтаж освітлення']).includes('освітлення'));
});

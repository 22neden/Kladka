import assert from 'node:assert/strict';
import test from 'node:test';
import { centres, isKnownPlace, matchesPlace, placeTree, searchPlaces, suggestCities } from '../src/domain/places';

test('directory has every region, raion and regional centre', () => {
  assert.equal(placeTree.length, 25);
  const raions = placeTree.flatMap(r => r.raions);
  assert.equal(raions.length, 136);
  assert.equal(new Set(raions).size, 136);
  assert.equal(centres.length, 26);
  for (const place of [...centres, ...raions]) assert.ok(isKnownPlace(place), place);
  for (const region of placeTree) if (region.name !== 'Київська область') assert.ok(matchesPlace(region.centre, region.name), region.name);
});
test('a city is found by its raion and region', () => {
  assert.ok(matchesPlace('Дубно', 'Дубенський район'));
  assert.ok(matchesPlace('Дубно', 'Рівненська область'));
  assert.ok(!matchesPlace('Дубно', 'Рівненський район'));
  assert.ok(!matchesPlace('Дубно', 'Рівне'));
  assert.ok(matchesPlace(' м. рівне ', 'Рівне'));
  assert.ok(matchesPlace("Кам'янське", 'Кам’янський район'));
  assert.ok(matchesPlace('будь-що', ''));
  assert.ok(!matchesPlace('Київ', 'Київська область'));
});
test('villages are found by the raion written after a comma', () => {
  assert.ok(matchesPlace('Шпанів, Рівненський район', 'Рівненська область'));
  assert.ok(matchesPlace('Шпанів, Рівненський р-н', 'Рівненський район'));
  assert.ok(matchesPlace('Шпанів, Рівненський район', 'Шпанів'));
  assert.ok(!matchesPlace('Шпанів', 'Рівненський район'));
  assert.ok(!matchesPlace('Рівне, Вінницька область', 'Рівне'));
});
test('namesakes and former names', () => {
  assert.ok(!matchesPlace('Миколаїв', 'Львівська область'));
  assert.ok(matchesPlace('Миколаїв, Стрийський район', 'Львівська область'));
  assert.ok(!matchesPlace('Миколаїв, Стрийський район', 'Миколаїв'));
  assert.ok(matchesPlace('Червоноград', 'Шептицький'));
  for (const old of ['Володимир-Волинський', 'Дніпропетровськ', 'Кіровоград', 'Красноград', 'Новоград-Волинський', 'Новомосковськ', 'Первомайський', 'Сєвєродонецьк', 'Червоноград', 'Южне', 'Южноукраїнськ']) assert.ok(isKnownPlace(old), old);
});
test('search and suggestions', () => {
  assert.equal(searchPlaces('рівне')[0].value, 'Рівне');
  assert.ok(searchPlaces('рівнен').some(p => p.value === 'Рівненський район'));
  assert.equal(searchPlaces('Новомосковськ')[0].value, 'Самар');
  assert.deepEqual(searchPlaces('Городок').slice(0, 2).map(p => p.value).sort(), ['Городок, Львівський район', 'Городок, Хмельницький район']);
  assert.equal(suggestCities('Шпанів, Рів')[0].value, 'Шпанів, Рівненський район');
});

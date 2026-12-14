import test from 'node:test';
import assert from 'node:assert/strict';
import { initials, priceLabel, validateListing, otherParticipant } from '../src/domain/logic';
import { initialLocalData, sampleListings } from '../src/data';
import type { NewListing } from '../src/domain/types';
import { maskEmail, shortId } from '../src/domain/profile';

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
test('initials come from letters and digits only', () => {
  assert.deepEqual(['Майстерня «Світло»', 'олена', 'Бригада 24', '«»', ''].map(initials), ['МС', 'О', 'Б2', '', '']);
});
test('profile menu masks email and shortens account ID', () => {
  assert.equal(maskEmail('anna.kovalenko@gmail.com'), 'ann***nko@gmail.com');
  assert.equal(maskEmail('anna@ukr.net'), 'a***a@ukr.net');
  assert.equal(maskEmail('ab@x.ua'), 'a***@x.ua');
  assert.equal(maskEmail('not-an-email'), 'not-an-email');
  assert.equal(shortId('3f2a9c1b-0000-4000-8000-000000000001'), '3F2A9C1B');
});

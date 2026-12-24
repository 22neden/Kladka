import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleListings } from '../src/data';
import { customerProjects, groupOf, providerProjects, savedTab } from '../src/domain/projects';
import type { Listing, Offer, Order } from '../src/domain/types';

const at = '2026-01-01T00:00:00.000Z';
const listing = (id: string, more: Partial<Listing> = {}): Listing => ({ ...sampleListings[4], id, owner_id: 'me', kind: 'request', status: 'active', moderation_status: 'approved', created_at: at, ...more });
const offer = (id: string, request_id: string, more: Partial<Offer> = {}): Offer => ({ id, request_id, provider_id: 'master', message: '', price: 1, unit: '', status: 'pending', created_at: at, updated_at: at, ...more });
const order = (id: string, request_id: string, more: Partial<Order> = {}): Order => ({ id, request_id, offer_id: 'of-' + id, customer_id: 'me', provider_id: 'master', agreed_price: 1, unit: '', status: 'accepted', created_at: at, updated_at: at, ...more });

test('customer: every request gets the state that the server really knows', () => {
  const list = customerProjects({ uid: 'me',
    listings: [listing('open'), listing('new', { moderation_status: 'pending' }), listing('bad', { moderation_status: 'rejected' }), listing('work', { status: 'closed' }), listing('done', { status: 'closed' }), listing('closed', { status: 'closed' }),
      listing('again'), listing('off', { status: 'closed' }), listing('hidden', { status: 'hidden' }), listing('alien', { owner_id: 'other' }), listing('service', { kind: 'service' })],
    offers: [offer('1', 'open'), offer('2', 'open'), offer('3', 'open', { status: 'withdrawn' })],
    orders: [order('a', 'work', { status: 'in_progress' }), order('b', 'done', { status: 'completed' }), order('c', 'again', { status: 'cancelled' }), order('d', 'off', { status: 'cancelled' }), order('e', 'deleted'), order('f', 'open', { customer_id: 'other' })],
  });
  assert.deepEqual(Object.fromEntries(list.map(p => [p.id, p.state])), { open: 'search', new: 'moderation', bad: 'rejected', work: 'work', done: 'done', closed: 'closed', again: 'search', off: 'cancelled', hidden: 'hidden', e: 'chosen' });
  assert.equal(list.find(p => p.id === 'open')!.waiting, 2);
  assert.deepEqual(['search', 'work', 'done'].map(g => list.filter(p => groupOf(p) === g).length), [3, 2, 2]);
});
test('master: an accepted offer is shown once, as its order', () => {
  const list = providerProjects({ uid: 'master', listings: [listing('r')], offers: [offer('of-a', 'r', { status: 'accepted' }), offer('w', 'r'), offer('n', 'r', { status: 'rejected' }), offer('x', 'r', { provider_id: 'other' })], orders: [order('a', 'r')] });
  assert.deepEqual(Object.fromEntries(list.map(p => [p.id, p.state])), { a: 'chosen', w: 'waiting', n: 'rejected' });
});
test('favorites are split by who does the work', () => {
  assert.equal(savedTab({ kind: 'request', team_name: '' }), 'request');
  assert.equal(savedTab({ kind: 'service', team_name: '' }, { provider_type: 'team' }), 'team');
  assert.equal(savedTab({ kind: 'service', team_name: 'Стара назва' }, { provider_type: 'master' }), 'master');
  assert.equal(savedTab({ kind: 'service', team_name: 'Бригада' }, {}), 'team');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { icons } from '../src/icons';

test('every icon has something to draw and closed quotes of path data', () => {
  for (const [name, { line, dots, solid }] of Object.entries(icons)) {
    assert.ok(line || dots, name);
    for (const d of [line, dots, solid]) if (typeof d === 'string') assert.match(d, /^M[\d\sMLHVCSAZmlhvcsaz.,-]+$/, name);
  }
});
test('the admin panel draws the same icons', () => {
  const source = readFileSync(new URL('../../backend/admin/admin.js', import.meta.url), 'utf8');
  const block = source.slice(source.indexOf('const shapes={'), source.indexOf('};', source.indexOf('const shapes={')));
  const drawn = [...block.matchAll(/:'([^']+)'/g)].map(m => m[1]);
  assert.equal(drawn.length, 7);
  for (const d of drawn) assert.ok(Object.values(icons).some(i => i.line === d), d);
});

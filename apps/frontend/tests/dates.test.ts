import test from 'node:test';
import assert from 'node:assert/strict';
import { dayText, isoDay, monthWeeks, neededByLabel, urgencyFor } from '../src/domain/dates';

test('дата показується без зсуву часового поясу', () => {
  assert.equal(isoDay(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
  assert.equal(dayText('2026-12-30'), '30.12.2026');
  assert.equal(neededByLabel({ needed_by: '2026-12-30' }), 'До 30.12.2026');
  assert.equal(neededByLabel({ needed_by: null }), '');
});
test('місяць починається з понеділка й має всі дні', () => {
  const weeks = monthWeeks(2027, 1);
  assert.deepEqual(weeks[0], ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06', '2027-02-07']);
  assert.equal(weeks.length, 4);
  const january = monthWeeks(2027, 0);
  assert.deepEqual(january[0], [null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(january.flat().filter(Boolean).length, 31);
  assert.ok(january.every(week => week.length === 7));
  assert.equal(monthWeeks(2028, 1).flat().filter(Boolean).at(-1), '2028-02-29');
});
test('терміновість відповідає даті', () => {
  assert.equal(urgencyFor('2026-12-28', '2026-12-25'), 'urgent');
  assert.equal(urgencyFor('2027-01-01', '2026-12-25'), 'week');
  assert.equal(urgencyFor('2027-03-01', '2026-12-25'), 'month');
});

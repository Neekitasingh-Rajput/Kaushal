// Unit checks for the calculations behind the analytics screens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, median, overdueRisk } from '../services/rules.js';
import { normalisePage } from '../services/webAnalyticsService.js';

test('median handles odd, even and empty lists', () => {
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([]), 0);
});

test('overdue risk adds up its stated reasons and stops at 100', () => {
  assert.deepEqual(overdueRisk({ daysLeft: 3, started: false, lateShare: 0, failedBefore: false }), { score: 50, reasons: ['due within 7 days', 'not started'] });
  assert.equal(overdueRisk({ daysLeft: -1, started: false, lateShare: 1, failedBefore: true }).score, 100);
  assert.equal(overdueRisk({ daysLeft: 20, started: true, lateShare: 0, failedBefore: false }).score, 0);
});

test('CSV cells are quoted and cannot be run as spreadsheet formulas', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(csvCell(-3), '-3');
  assert.equal(csvCell(null), '');
});

test('page paths lose ids and query strings', () => {
  assert.equal(normalisePage('/app/employees/6b2bcb1e88d4b89ed33f818d?tab=1'), '/app/employees/:id');
});

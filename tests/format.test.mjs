import assert from 'node:assert/strict';
import { test } from 'node:test';
import { day, indiaInstant, rupees, time, toPaise } from '../src/lib/format.ts';

test('rupees use Indian grouping', () => {
  for (const [p, s] of [[0, '₹0'], [50000, '₹500'], [100000, '₹1,000'], [10000000, '₹1,00,000'], [123456789, '₹12,34,567.89'], [1000000000, '₹1,00,00,000'], [-50000, '-₹500'], [5, '₹0.05']]) assert.equal(rupees(p), s);
});
test('typed amounts', () => {
  for (const [s, p] of [['500', 50000], ['1,00,000', 10000000], ['₹ 12.5', 1250], ['५००', 50000], ['0', null], ['', null], ['-5', null], ['abc', null], ['1.234', null]]) assert.equal(toPaise(s), p);
  assert.equal(toPaise('0', true), 0);
});
test('dates are Indian dates', () => {
  assert.equal(day('2026-12-31T20:00:00Z', 'en'), '1 January 2027');
  assert.equal(day('2026-12-31', 'mr'), '31 डिसेंबर 2026');
  assert.equal(time('2026-12-31T18:30:00Z'), '12:00 AM');
  assert.equal(indiaInstant('2027-01-05', '18:30'), '2027-01-05T13:00:00.000Z');
});

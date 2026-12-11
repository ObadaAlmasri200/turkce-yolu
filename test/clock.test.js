import test from 'node:test';
import assert from 'node:assert/strict';
import { setFakeNow, clearFakeNow, isFake, now, dayKey, parseDayKey, dayDiff, addDays } from '../js/clock.js';

test.afterEach(() => clearFakeNow());

test('the fake clock replaces now() and dayKey()', () => {
  assert.equal(isFake(), false);
  setFakeNow('2026-03-01T12:00:00');
  assert.equal(isFake(), true);
  assert.equal(dayKey(), '2026-03-01');
  assert.equal(new Date(now()).getFullYear(), 2026);
  clearFakeNow();
  assert.equal(isFake(), false);
});

test('dayKey uses local time, not UTC', () => {
  // 23:30 local must still be that calendar day wherever the phone is.
  setFakeNow('2026-03-01T23:30:00');
  assert.equal(dayKey(), '2026-03-01');
  setFakeNow('2026-03-02T00:30:00');
  assert.equal(dayKey(), '2026-03-02');
});

test('dayDiff counts whole calendar days', () => {
  assert.equal(dayDiff('2026-03-01', '2026-03-01'), 0);
  assert.equal(dayDiff('2026-03-01', '2026-03-02'), 1);
  assert.equal(dayDiff('2026-03-01', '2026-03-23'), 22);
});

test('dayDiff survives a daylight-saving boundary', () => {
  // Turkey no longer shifts, but the phone may be anywhere.
  assert.equal(dayDiff('2026-03-28', '2026-03-29'), 1);
  assert.equal(dayDiff('2026-10-24', '2026-10-25'), 1);
});

test('addDays crosses months and years', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-05', -5), '2026-02-28');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29'); // leap year
});

test('parseDayKey round-trips', () => {
  const d = parseDayKey('2026-07-04');
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 6);
  assert.equal(d.getDate(), 4);
});

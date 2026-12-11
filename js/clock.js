// clock.js — the single source of "now".
//
// Every date-dependent part of the app asks this module instead of calling
// Date.now() directly, so the tests (and the hidden debug panel) can move time
// around freely. CLAUDE.md §7: dates use the device's local timezone.

let fakeNow = null;

/** Override "now" with a timestamp (ms) or an ISO date string. */
export function setFakeNow(value) {
  if (value == null) { fakeNow = null; return; }
  fakeNow = typeof value === 'number' ? value : Date.parse(value);
}

export function clearFakeNow() { fakeNow = null; }
export function isFake() { return fakeNow !== null; }
export function now() { return fakeNow === null ? Date.now() : fakeNow; }

/**
 * Local-time calendar day as 'YYYY-MM-DD'.
 * Deliberately NOT toISOString(), which converts to UTC and would roll the
 * day over at the wrong moment for anyone not on UTC.
 */
export function dayKey(ts = now()) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Parse 'YYYY-MM-DD' into a local-midnight Date. */
export function parseDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole calendar days from `fromKey` to `toKey`. Negative if toKey is earlier. */
export function dayDiff(fromKey, toKey) {
  const a = parseDayKey(fromKey);
  const b = parseDayKey(toKey);
  return Math.round((b - a) / 86400000);
}

/** 'YYYY-MM-DD' plus n calendar days. */
export function addDays(key, n) {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + n);
  return dayKey(d.getTime());
}

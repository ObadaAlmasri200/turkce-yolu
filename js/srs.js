// srs.js — SM-2 spaced repetition (CLAUDE.md §6).
//
// Pure functions over plain card objects. No storage, no DOM.
//
// A card:
//   { id, kind, ref, ef, interval, reps, lapses, due, lastGrade, lastSeen,
//     introducedOn, history: [{on, grade}] }
//   ef       easiness factor, 1.3 .. 2.5+
//   interval days until next due
//   reps     consecutive successful reviews (0 after a lapse)
//   due      'YYYY-MM-DD'

import { addDays } from './clock.js';

export const MIN_EF = 1.3;
export const DEFAULT_EF = 2.5;

/** Grades, mapped from what the UI can actually observe. */
export const GRADE = {
  AGAIN: 0,      // "again" on a shadowing self-rate, or a blank answer
  WRONG: 1,      // answered, wrong
  HARD: 3,       // right but slow, or accepted with a typo ("almost")
  GOOD: 4,       // right
  EASY: 5,       // right, instantly / self-rated good
};

export function newCard(id, { kind = 'vocab', ref = null, on, due = null } = {}) {
  return {
    id,
    kind,
    ref,
    ef: DEFAULT_EF,
    interval: 0,
    reps: 0,
    lapses: 0,
    due: due ?? on,
    lastGrade: null,
    lastSeen: null,
    introducedOn: on,
    history: [],
  };
}

/**
 * Apply a grade to a card. Returns a NEW card; the input is not mutated.
 *
 * Standard SM-2: grades >= 3 advance the interval (1 day, then 6, then
 * interval * ef); anything lower resets reps to 1 day and counts a lapse.
 * The easiness factor moves on every review and is clamped at 1.3.
 */
export function review(card, grade, todayKey) {
  const c = { ...card, history: [...(card.history || [])] };
  const q = Math.max(0, Math.min(5, Math.round(grade)));

  if (q >= 3) {
    if (c.reps === 0) c.interval = 1;
    else if (c.reps === 1) c.interval = 6;
    else c.interval = Math.max(1, Math.round(c.interval * c.ef));
    c.reps += 1;
  } else {
    c.reps = 0;
    c.interval = 1;
    c.lapses += 1;
  }

  c.ef = Math.max(MIN_EF, c.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  c.due = addDays(todayKey, c.interval);
  c.lastGrade = q;
  c.lastSeen = todayKey;
  c.history.push({ on: todayKey, grade: q });
  return c;
}

/** A card is due when its due date is today or earlier. */
export function isDue(card, todayKey) {
  return !card.due || card.due <= todayKey;
}

/**
 * How overdue a card is, relative to how long its interval was.
 * A card 2 days late on a 1-day interval (2.0) outranks one 10 days late on a
 * 60-day interval (0.17) — the first is genuinely at risk of being forgotten.
 */
export function overdueRatio(card, todayKey) {
  if (!card.due) return 99;
  const late = Math.max(0, daysBetween(card.due, todayKey));
  return late / Math.max(1, card.interval || 1);
}

function daysBetween(fromKey, toKey) {
  const p = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  return Math.round((p(toKey) - p(fromKey)) / 86400000);
}

/**
 * Pick today's review queue (CLAUDE.md §6: cap 40, most-overdue first; §7:
 * cap the backlog so a long gap never creates a 200-card session, and let the
 * rest wait for the following days).
 *
 * Returns { queue, deferred, dueTotal }.
 */
export function selectDue(cards, todayKey, cap = 40) {
  const due = Object.values(cards)
    .filter((c) => isDue(c, todayKey))
    .map((c) => ({ card: c, ratio: overdueRatio(c, todayKey) }))
    .sort((a, b) => (b.ratio - a.ratio)
      || ((a.card.due || '') < (b.card.due || '') ? -1 : 1)
      || (a.card.id < b.card.id ? -1 : 1));

  return {
    queue: due.slice(0, cap).map((x) => x.card),
    deferred: due.slice(cap).map((x) => x.card),
    dueTotal: due.length,
  };
}

/** Cards answered wrong create a card, or reset one that exists (CLAUDE.md §6). */
export function registerFailure(cards, id, todayKey, meta = {}) {
  const next = { ...cards };
  const existing = next[id];
  next[id] = existing
    ? review(existing, GRADE.WRONG, todayKey)
    : review(newCard(id, { ...meta, on: todayKey }), GRADE.WRONG, todayKey);
  return next;
}

/** Seed a card as already known but due soon — used when importing old progress. */
export function seedKnownCard(id, todayKey, { kind = 'vocab', ref = null, dueInDays = 1, ef = 2.3 } = {}) {
  return {
    ...newCard(id, { kind, ref, on: todayKey }),
    ef,
    interval: dueInDays,
    reps: 2,
    due: addDays(todayKey, dueInDays),
  };
}

/** A card counts as "mastered" once it is surviving month-long intervals. */
export function isMastered(card) { return card.interval >= 21 && card.reps >= 4; }

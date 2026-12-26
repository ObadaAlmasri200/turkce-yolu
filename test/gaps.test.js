/**
 * Every comeback rule in CLAUDE.md §7, on a fake clock.
 *
 *   gap 0      normal lesson
 *   gap 1      normal lesson, warm-up extended to ~6 min
 *   gap 2-3    "Geri donus" recap, then today's lesson trimmed
 *   gap 4-7    revision day, no new lesson, 10-question check at 70%
 *   gap 8-21   revision + checkpoint on the last 2 units at 60%, confirm first
 *   gap 22+    re-placement test, propose a resume day, confirm first
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANDS, bandForGap, effectiveReviewCap, planSession,
  applyRevisionCheck, applyCheckpoint, applyReplacement,
  lastCompletedLessons, weakestDayIn, spreadDeferred,
} from '../js/gaps.js';
import { newCard } from '../js/srs.js';
import { blankState } from '../js/state.js';
import { completeLesson, firstDayOfUnit } from '../js/progress.js';
import { setFakeNow, clearFakeNow, dayKey, addDays } from '../js/clock.js';

test.afterEach(() => clearFakeNow());

/** A learner who has finished `through` days, last seen `lastSeen`. */
function learner(through, lastSeen, extra = {}) {
  let s = blankState('2026-01-01');
  s.placementDone = true;
  for (let d = 1; d <= through; d++) {
    s = completeLesson(s, d, lastSeen, { score: 0.85 });
  }
  return { ...s, lastSessionDate: lastSeen, ...extra };
}

/** `n` cards, all overdue since `due`. */
function deck(n, due) {
  const cards = {};
  for (let i = 0; i < n; i++) {
    cards[`v:w${i}`] = { ...newCard(`v:w${i}`, { ref: `w${i}`, on: due }), interval: 1, due };
  }
  return cards;
}

/* ------------------------------------------------------------ the bands -- */

test('the bands tile 0..infinity with no gap and no overlap', () => {
  assert.deepEqual(BANDS.map((b) => b.id),
    ['normal', 'light', 'recap', 'revision', 'checkpoint', 'replacement']);
  for (let i = 1; i < BANDS.length; i++) {
    assert.equal(BANDS[i].min, BANDS[i - 1].max + 1);
  }
  assert.equal(BANDS[BANDS.length - 1].max, Infinity);
});

test('bandForGap maps every boundary to the band §7 names', () => {
  const expected = {
    0: 'normal',
    1: 'light',
    2: 'recap', 3: 'recap',
    4: 'revision', 5: 'revision', 6: 'revision', 7: 'revision',
    8: 'checkpoint', 14: 'checkpoint', 21: 'checkpoint',
    22: 'replacement', 60: 'replacement', 365: 'replacement',
  };
  for (const [gap, band] of Object.entries(expected)) {
    assert.equal(bandForGap(Number(gap)), band, `gap ${gap}`);
  }
});

/* ------------------------------------------------------------- gap 0, 1 -- */

test('gap 0: a normal lesson, 40-card review cap', () => {
  const s = learner(10, '2026-03-01');
  const plan = planSession(s, '2026-03-01');
  assert.equal(plan.gap, 0);
  assert.equal(plan.band, 'normal');
  assert.equal(plan.newLesson, 11);
  assert.equal(plan.trimLesson, false);
  assert.equal(plan.reviewCap, 40);
  assert.equal(plan.check, null);
  assert.equal(plan.checkpoint, null);
  assert.equal(plan.replacement, null);
});

test('gap 1: still a normal lesson, but the warm-up is longer', () => {
  const s = learner(10, '2026-02-28');
  const plan = planSession(s, '2026-03-01');
  assert.equal(plan.gap, 1);
  assert.equal(plan.band, 'light');
  assert.equal(plan.newLesson, 11);
  assert.equal(plan.trimLesson, false);
  assert.equal(plan.reviewMinutes, 6);           // §7: "extended to ~6 min"
  assert.ok(plan.reviewCap > 40);
});

/* -------------------------------------------------------------- gap 2-3 -- */

for (const gap of [2, 3]) {
  test(`gap ${gap}: Geri donus recap, then today's lesson trimmed`, () => {
    const s = learner(10, addDays('2026-03-01', -gap));
    const plan = planSession(s, '2026-03-01');
    assert.equal(plan.gap, gap);
    assert.equal(plan.band, 'recap');
    assert.equal(plan.newLesson, 11, 'a new lesson still happens');
    assert.equal(plan.trimLesson, true, 'but trimmed, to stay under 20 min');
    assert.ok(plan.recap, 'and a recap comes first');
    assert.equal(plan.recap.minutes, gap >= 3 ? 6 : 5, 'longer after 3 days than 2');
    assert.equal(plan.recap.lessons.length, 2, 'the last two lessons');
    assert.deepEqual(plan.recap.lessons, [10, 9]);
    assert.ok(plan.reviewCap < 40, 'the review is shortened to make room');
  });
}

/* -------------------------------------------------------------- gap 4-7 -- */

for (const gap of [4, 5, 6, 7]) {
  test(`gap ${gap}: a revision day with NO new lesson, 10 questions at 70%`, () => {
    const s = learner(10, addDays('2026-03-01', -gap));
    const plan = planSession(s, '2026-03-01');
    assert.equal(plan.band, 'revision');
    assert.equal(plan.newLesson, null, '§7: no new lesson on a revision day');
    assert.ok(plan.check);
    assert.equal(plan.check.questions, 10);
    assert.equal(plan.check.passMark, 0.70);
    assert.equal(plan.check.unit, 2);           // day 11 lives in unit 2
    assert.equal(plan.checkpoint, null);
  });
}

test('revision check at 70% or more opens the next lesson', () => {
  const s = learner(10, '2026-02-25');
  const plan = planSession(s, '2026-03-01');
  const { state, outcome } = applyRevisionCheck(s, plan, { correct: 7, total: 10 }, '2026-03-01');
  assert.equal(outcome.passed, true);
  assert.equal(outcome.action, 'unlock-now');
  // Changed 2026-12-26 on Obada's decision: having done the revision, the next
  // lesson is open today rather than tomorrow. §7's "or immediately if I
  // choose" is now simply the default.
  assert.equal(state.unlockNewLessonFrom, '2026-03-01');
  assert.equal(outcome.canUnlockNow, true);
  assert.equal(state.replayDay, null, 'and no replay is queued');
});

test('exactly 70% passes — the boundary is inclusive', () => {
  const s = learner(10, '2026-02-25');
  const plan = planSession(s, '2026-03-01');
  const { outcome } = applyRevisionCheck(s, plan, { correct: 7, total: 10 }, '2026-03-01');
  assert.equal(outcome.passed, true);
  const under = applyRevisionCheck(s, plan, { correct: 6, total: 10 }, '2026-03-01');
  assert.equal(under.outcome.passed, false);
});

test('below 70% the app replays the weakest lesson', () => {
  let s = learner(10, '2026-02-25');
  // Make day 9 the weakest of unit 2.
  s = { ...s, sessionLog: s.sessionLog.map((e) => (e.day === 9 ? { ...e, score: 0.2 } : e)) };
  const plan = planSession(s, '2026-03-01');
  const { state, outcome } = applyRevisionCheck(s, plan, { correct: 5, total: 10 }, '2026-03-01');
  assert.equal(outcome.passed, false);
  assert.equal(outcome.action, 'replay-weakest');
  assert.equal(outcome.replayDay, 9);
  assert.equal(state.replayDay, 9);
});

/* --- the comeback block itself: the recap the plan promised is now built --- */

test('the 2-3 day recap is actually built into the lesson, not just planned', async () => {
  const { blocksForLesson } = await import('../js/blocks/items.js');
  const s = learner(10, addDays('2026-03-01', -3));
  const plan = planSession(s, '2026-03-01');
  assert.ok(plan.recap, 'the plan asks for a recap');

  const lesson = {
    id: 'd11', day: 11, unit: 2, vocab: [{ tr: 'yeni', en: 'new' }],
    grammar: { point: 'x' }, exercises: [], quiz: [], speak: { lines: [] },
  };
  const older = [
    { id: 'd10', day: 10, grammar: { point: 'locative' }, vocab: [{ tr: 'ev', en: 'house' }, { tr: 'okul', en: 'school' }] },
    { id: 'd9', day: 9, grammar: { point: 'plural' }, vocab: [{ tr: 'kitap', en: 'book' }] },
  ];
  const plain = blocksForLesson(lesson, {});
  const withRecap = blocksForLesson(lesson, {
    comeback: { lessons: older, cards: {}, todayKey: '2026-03-01', maxItems: plan.recap.maxItems },
  });

  assert.equal(withRecap.length, plain.length + 1, 'one block more than a normal day');
  assert.equal(withRecap[0].id, 'comeback', 'and it comes first, before the warm-up');
  assert.ok(withRecap[0].items.length > 0, 'with something in it');
  const kinds = new Set(withRecap[0].items.map((i) => i.kind));
  assert.ok(kinds.has('grammar'), 'it re-shows the grammar');
  assert.ok(kinds.has('vocab'), 'and the words');
});

test('a 3-day gap earns a longer recap than a 2-day one', () => {
  const two = planSession(learner(10, addDays('2026-03-01', -2)), '2026-03-01');
  const three = planSession(learner(10, addDays('2026-03-01', -3)), '2026-03-01');
  assert.equal(two.recap.minutes, 5);
  assert.equal(three.recap.minutes, 6);
  assert.ok(three.recap.maxItems > two.recap.maxItems);
});

test('a revision day revises before it tests', () => {
  const s = learner(10, addDays('2026-03-01', -5));
  const plan = planSession(s, '2026-03-01');
  assert.ok(plan.study, '§7 promises 15 minutes revising, not just a check');
  assert.ok(plan.study.days.length, 'over days he has actually studied');
  assert.ok(plan.study.days.every((d) => s.completedDays.includes(d)));
  assert.ok(plan.check, 'and the check still follows');
});

test('a checkpoint revises before it tests too', () => {
  const s = learner(17, addDays('2026-03-01', -10));
  const plan = planSession(s, '2026-03-01');
  assert.ok(plan.study);
  assert.ok(plan.study.days.length);
  assert.ok(plan.checkpoint);
});

/* --- the unit-boundary bug: never test material he has not seen --- */

test('a revision day on a unit boundary revises the unit he actually did', () => {
  // 7 days done, so currentDay is 8 - the first day of unit 2, which he has
  // never opened. Revising unit 2 would quiz him on unseen material.
  const s = learner(7, addDays('2026-03-01', -5));
  const plan = planSession(s, '2026-03-01');
  assert.equal(plan.band, 'revision');
  assert.equal(plan.check.unit, 1, 'falls back to the unit he has studied');
  assert.deepEqual(plan.check.days, [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(plan.check.days.every((d) => s.completedDays.includes(d)),
    'every day quizzed is a day he completed');
});

test('unitToRevise walks back over empty units and never returns nothing', async () => {
  const { unitToRevise } = await import('../js/gaps.js');
  const s = learner(7, '2026-03-01');
  assert.deepEqual(unitToRevise(s, 8), { unit: 1, days: [1, 2, 3, 4, 5, 6, 7] });
  const fresh = { ...blankState('2026-01-01'), placementDone: true };
  const out = unitToRevise(fresh, 1);
  assert.ok(Array.isArray(out.days), 'a learner with nothing done still gets a list');
});

/* --- after revising, a new lesson is always available (Obada, 2026-12-26) --- */

test('a failed revision check still opens the next lesson', () => {
  let s = learner(10, '2026-02-25');
  s = { ...s, sessionLog: s.sessionLog.map((e) => (e.day === 9 ? { ...e, score: 0.2 } : e)) };
  const plan = planSession(s, '2026-03-01');
  const { state, outcome } = applyRevisionCheck(s, plan, { correct: 4, total: 10 }, '2026-03-01');
  assert.equal(outcome.passed, false);
  assert.equal(outcome.canUnlockNow, true, 'he is never locked out after revising');
  assert.equal(state.unlockNewLessonFrom, '2026-03-01', 'open today, not tomorrow');
  assert.equal(outcome.replayDay, 9, 'the weakest day is still queued');
  assert.match(outcome.message, /replay/i, 'and the message says so');
});

test('canStartNewLesson agrees that the lesson is open after a revision day', async () => {
  const { canStartNewLesson } = await import('../js/progress.js');
  const s = learner(10, '2026-02-25');
  const plan = planSession(s, '2026-03-01');
  const after = applyRevisionCheck(s, plan, { correct: 4, total: 10 }, '2026-03-01').state;
  assert.equal(canStartNewLesson(after, '2026-03-01').ok, true);
});

/* ------------------------------------------------------------- gap 8-21 -- */

for (const gap of [8, 14, 21]) {
  test(`gap ${gap}: revision day plus a checkpoint on the last two units`, () => {
    const s = learner(17, addDays('2026-03-01', -gap));
    const plan = planSession(s, '2026-03-01');
    assert.equal(plan.band, 'checkpoint');
    assert.equal(plan.newLesson, null);
    assert.ok(plan.checkpoint);
    assert.equal(plan.checkpoint.questions, 20);
    assert.equal(plan.checkpoint.passMark, 0.60);
    assert.deepEqual(plan.checkpoint.units, [2, 3]);  // day 18 is unit 3
    assert.equal(plan.check, null);
  });
}

test('a checkpoint at 60% or more just carries on', () => {
  const s = learner(17, '2026-02-15');
  const plan = planSession(s, '2026-03-01');
  const { outcome } = applyCheckpoint(s, plan, {
    correct: 12, total: 20, perUnit: { 2: { correct: 7, total: 10 }, 3: { correct: 5, total: 10 } },
  }, '2026-03-01');
  assert.equal(outcome.passed, true);
  assert.equal(outcome.action, 'continue');
  assert.equal(Boolean(outcome.needsConfirmation), false);
});

test('a failed checkpoint PROPOSES a rollback and shows the scores first', () => {
  // §7: "<60% -> move me back to the start of the weakest unit (ask me first,
  // showing scores)".
  const s = learner(17, '2026-02-15');
  const plan = planSession(s, '2026-03-01');
  const { state, outcome } = applyCheckpoint(s, plan, {
    correct: 8, total: 20, perUnit: { 2: { correct: 6, total: 10 }, 3: { correct: 2, total: 10 } },
  }, '2026-03-01');
  assert.equal(outcome.passed, false);
  assert.equal(outcome.action, 'propose-rollback');
  assert.equal(outcome.needsConfirmation, true, 'nothing moves without a yes');
  assert.equal(outcome.proposedUnit, 3, 'the weakest unit');
  assert.ok(outcome.scores.length, 'with the scores attached');
  assert.equal(state.currentDay, s.currentDay, 'the day has NOT moved yet');
  assert.deepEqual(state.completedDays, s.completedDays, 'and nothing was erased');
});

/* --------------------------------------------------------------- gap 22+ -- */

for (const gap of [22, 45, 400]) {
  test(`gap ${gap}: a re-placement test across everything completed`, () => {
    const s = learner(17, addDays('2026-03-01', -gap));
    const plan = planSession(s, '2026-03-01');
    assert.equal(plan.band, 'replacement');
    assert.equal(plan.newLesson, null);
    assert.ok(plan.replacement);
    assert.deepEqual(plan.replacement.units, [1, 2, 3]);
    assert.ok(plan.replacement.questions >= 12);
    assert.ok(plan.replacement.questions <= 30);
    assert.match(plan.detail, /Nothing moves until you confirm/);
  });
}

test('the re-placement test proposes the earliest shaky unit, and explains why', () => {
  const s = learner(17, '2026-01-20');
  const plan = planSession(s, '2026-03-01');
  const { state, outcome } = applyReplacement(s, plan, {
    perUnit: {
      1: { correct: 8, total: 10 },
      2: { correct: 4, total: 10 },   // shaky, and earlier
      3: { correct: 3, total: 10 },   // shakier, but later
    },
  }, '2026-03-01');
  assert.equal(outcome.action, 'propose-resume');
  assert.equal(outcome.needsConfirmation, true);
  assert.equal(outcome.resumeDay, firstDayOfUnit(2));
  assert.match(outcome.reason, /Unit 2/);
  assert.equal(state.currentDay, s.currentDay, 'still nothing moved');
});

test('a re-placement where everything held up resumes where he left off', () => {
  const s = learner(17, '2026-01-20');
  const plan = planSession(s, '2026-03-01');
  const { outcome } = applyReplacement(s, plan, {
    perUnit: { 1: { correct: 9, total: 10 }, 2: { correct: 8, total: 10 }, 3: { correct: 7, total: 10 } },
  }, '2026-03-01');
  assert.equal(outcome.resumeDay, s.currentDay);
  assert.match(outcome.reason, /held up/);
});

/* ------------------------------------------------------------ placement -- */

test('before the placement check, nothing else is offered', () => {
  const s = { ...blankState('2026-03-01'), placementDone: false };
  const plan = planSession(s, '2026-03-01');
  assert.equal(plan.band, 'placement');
  assert.equal(plan.newLesson, null);
  assert.ok(plan.placement);
  assert.equal(plan.reviewCap, 0);
});

/* ------------------------------------------- the review backlog, capped -- */

test('a long gap never builds a 200-card session', () => {
  // §7: "Cap the review backlog so a long gap never creates a 200-card
  // session: prioritize by overdue ratio and spread the rest over the days."
  const s = { ...learner(17, '2026-01-20'), srsCards: deck(200, '2026-01-21') };
  const plan = planSession(s, '2026-03-01');
  assert.equal(plan.review.dueTotal, 200);
  assert.ok(plan.review.queue.length <= 60, `queue was ${plan.review.queue.length}`);
  assert.equal(plan.review.queue.length + plan.review.deferred.length, 200);
});

test('the deferred overflow is spread over the following days, not dropped', () => {
  const cards = deck(100, '2026-01-21');
  const deferred = Object.values(cards).slice(0, 60);
  const spread = spreadDeferred(cards, deferred, '2026-03-01', 20);
  const dues = deferred.map((c) => spread[c.id].due);
  assert.ok(dues.every((d) => d >= '2026-03-01'), 'nothing is left in the past');
  const unique = new Set(dues);
  assert.ok(unique.size >= 3, 'spread over at least three days');
  for (const day of unique) {
    assert.ok(dues.filter((d) => d === day).length <= 20, `${day} got more than 20`);
  }
});

test('the review cap shrinks when lessons keep running over 20 minutes', () => {
  // §6: "If lessons consistently run over 20 min, shorten the review cap."
  const quick = { sessionLog: Array.from({ length: 7 }, () => ({ minutes: 16 })) };
  const slow = { sessionLog: Array.from({ length: 7 }, () => ({ minutes: 24 })) };
  assert.equal(effectiveReviewCap(quick, 40), 40);
  assert.ok(effectiveReviewCap(slow, 40) < 40);
});

/* ---------------------------------------------------------------- bits --- */

test('lastCompletedLessons returns the most recent first', () => {
  const s = learner(10, '2026-03-01');
  assert.deepEqual(lastCompletedLessons(s, 2), [10, 9]);
  assert.deepEqual(lastCompletedLessons(s, 3), [10, 9, 8]);
});

test('weakestDayIn picks the lowest-scoring day of those offered', () => {
  let s = learner(7, '2026-03-01');
  s = { ...s, sessionLog: s.sessionLog.map((e) => (e.day === 4 ? { ...e, score: 0.1 } : e)) };
  assert.equal(weakestDayIn(s, [1, 2, 3, 4, 5, 6, 7]), 4);
});

test('the gap is measured from the last session, on the device clock', () => {
  setFakeNow('2026-03-10T09:00:00');
  const s = learner(10, '2026-03-05');
  const plan = planSession(s, dayKey());
  assert.equal(plan.gap, 5);
  assert.equal(plan.band, 'revision');
});

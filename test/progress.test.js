import test from 'node:test';
import assert from 'node:assert/strict';
import {
  unitOfDay, dayInUnit, isUnitTestDay, firstDayOfUnit, lastDayOfUnit,
  levelOfDay, isLevelExamDay, currentDay, levelProgress, unitsCompleted,
  computeStreak, lessonsCompletedOn, canStartNewLesson, completeLesson,
  completeNonLesson, rollbackToUnit, wordsLearned, accuracy, allScores, weakestUnits,
  TOTAL_DAYS, TOTAL_UNITS, LEVELS,
} from '../js/progress.js';
import { blankState } from '../js/state.js';

const TODAY = '2026-03-01';

/* ------------------------------------------------------------ the map ---- */

test('the curriculum is 294 days in 42 units of 7', () => {
  assert.equal(TOTAL_DAYS, 294);
  assert.equal(TOTAL_UNITS, 42);
  assert.equal(TOTAL_UNITS * 7, TOTAL_DAYS);
});

test('unit boundaries line up with docs/CURRICULUM.md', () => {
  assert.equal(unitOfDay(1), 1);
  assert.equal(unitOfDay(7), 1);
  assert.equal(unitOfDay(8), 2);
  assert.equal(unitOfDay(84), 12);   // last day of A1
  assert.equal(unitOfDay(85), 13);   // first day of A2
  assert.equal(unitOfDay(182), 26);  // last day of A2
  assert.equal(unitOfDay(183), 27);  // first day of B1
  assert.equal(unitOfDay(294), 42);
});

test('every seventh day is the unit test', () => {
  for (const d of [7, 14, 21, 84, 294]) assert.equal(isUnitTestDay(d), true);
  for (const d of [1, 6, 8, 13, 83]) assert.equal(isUnitTestDay(d), false);
  assert.equal(dayInUnit(8), 1);
  assert.equal(dayInUnit(14), 7);
  assert.equal(firstDayOfUnit(3), 15);
  assert.equal(lastDayOfUnit(3), 21);
});

test('levels cover the day range without a gap', () => {
  assert.equal(levelOfDay(1).id, 'a1');
  assert.equal(levelOfDay(84).id, 'a1');
  assert.equal(levelOfDay(85).id, 'a2');
  assert.equal(levelOfDay(182).id, 'a2');
  assert.equal(levelOfDay(183).id, 'b1');
  assert.equal(levelOfDay(294).id, 'b1');
  let covered = 0;
  for (const l of LEVELS) covered += l.lastDay - l.firstDay + 1;
  assert.equal(covered, TOTAL_DAYS);
});

test('the level exam sits on the last day of each level', () => {
  assert.equal(isLevelExamDay(84), true);
  assert.equal(isLevelExamDay(182), true);
  assert.equal(isLevelExamDay(294), true);
  assert.equal(isLevelExamDay(83), false);
});

/* --------------------------------------------------- day advancement ----- */

test('currentDay is the lowest day not yet completed', () => {
  assert.equal(currentDay([]), 1);
  assert.equal(currentDay([1, 2, 3]), 4);
  assert.equal(currentDay([1, 3]), 2);      // a hole is filled first
  assert.equal(currentDay([2, 3]), 1);
});

test('finishing a lesson advances exactly one day', () => {
  let s = blankState(TODAY);
  s = completeLesson(s, 1, TODAY, { score: 0.8 });
  assert.equal(s.currentDay, 2);
  assert.deepEqual(s.completedDays, [1]);
  assert.equal(s.lastSessionDate, TODAY);
  assert.equal(s.lessonInProgress, null);

  s = completeLesson(s, 2, '2026-03-02', { score: 1 });
  assert.equal(s.currentDay, 3);
  assert.deepEqual(s.completedDays, [1, 2]);
});

test('finishing the same day twice does not double-advance', () => {
  let s = blankState(TODAY);
  s = completeLesson(s, 1, TODAY, {});
  s = completeLesson(s, 1, TODAY, {});
  assert.deepEqual(s.completedDays, [1]);
  assert.equal(s.currentDay, 2);
});

test('the day counter stops one past the end of the course', () => {
  let s = blankState(TODAY);
  s = completeLesson(s, TOTAL_DAYS, TODAY, {});
  assert.equal(s.currentDay, TOTAL_DAYS + 1);
});

/* ---------------------------------------------------- the daily limit ---- */

test('one new lesson a day by default', () => {
  let s = blankState(TODAY);
  assert.equal(canStartNewLesson(s, TODAY).ok, true);
  s = completeLesson(s, 1, TODAY, {});
  const gate = canStartNewLesson(s, TODAY);
  assert.equal(gate.ok, false);
  assert.equal(gate.reason, 'daily-limit');
  // ...and it opens again the next calendar day.
  assert.equal(canStartNewLesson(s, '2026-03-02').ok, true);
});

test('settings can unlock exactly one extra lesson a day', () => {
  let s = blankState(TODAY);
  s = { ...s, settings: { ...s.settings, extraLessonsPerDay: 1 } };
  s = completeLesson(s, 1, TODAY, {});
  assert.equal(canStartNewLesson(s, TODAY).ok, true);
  s = completeLesson(s, 2, TODAY, {});
  assert.equal(canStartNewLesson(s, TODAY).ok, false);
});

test('a lock from a revision check keeps new lessons shut until its date', () => {
  const s = { ...blankState(TODAY), unlockNewLessonFrom: '2026-03-03' };
  assert.equal(canStartNewLesson(s, TODAY).reason, 'locked-until');
  assert.equal(canStartNewLesson(s, '2026-03-03').ok, true);
});

test('extra review is never gated — only new lessons are', () => {
  let s = blankState(TODAY);
  s = completeLesson(s, 1, TODAY, {});
  // completeNonLesson is the path review days take, and it has no gate.
  const after = completeNonLesson(s, TODAY, 'free-review', {});
  assert.equal(after.completedDays.length, 1);
  assert.equal(lessonsCompletedOn(TODAY, after.sessionLog), 1);
});

/* --------------------------------------------------------- the streak ---- */

test('the streak counts back over consecutive days', () => {
  assert.equal(computeStreak(['2026-02-27', '2026-02-28', '2026-03-01'], TODAY), 3);
});

test('the streak still stands if nothing has been done YET today', () => {
  // Opening the app in the morning must not show a broken streak.
  assert.equal(computeStreak(['2026-02-27', '2026-02-28'], TODAY), 2);
});

test('the streak breaks after a full day missed', () => {
  assert.equal(computeStreak(['2026-02-26', '2026-02-27'], TODAY), 0);
  assert.equal(computeStreak([], TODAY), 0);
});

/* ------------------------------------------------------- progress maths -- */

test('level percentages count only that level\u2019s days', () => {
  const p = levelProgress([1, 2, 3, 4, 5, 6, 7]);
  assert.equal(Math.round(p.a1 * 84), 7);
  assert.equal(p.a2, 0);
  assert.equal(p.b1, 0);
});

test('a unit counts as complete only when all seven days are', () => {
  assert.equal(unitsCompleted([1, 2, 3, 4, 5, 6]), 0);
  assert.equal(unitsCompleted([1, 2, 3, 4, 5, 6, 7]), 1);
  assert.equal(unitsCompleted([1, 2, 3, 4, 5, 6, 7, 8]), 1);
});

test('words learned counts vocab cards only', () => {
  const cards = { 'v:ev': { kind: 'vocab' }, 'v:su': { kind: 'vocab' }, 'g:1': { kind: 'grammar' } };
  assert.equal(wordsLearned(cards), 2);
});

test('accuracy averages the stored test scores, in either shape', () => {
  // Exit quizzes store a ratio; the check runner stores correct/total.
  assert.equal(accuracy([{ ratio: 1 }, { ratio: 0.5 }]), 0.75);
  assert.equal(accuracy([{ correct: 8, total: 10 }, { correct: 2, total: 10 }]), 0.5);
  assert.equal(accuracy([{ correct: 9, total: 10 }, { score: 0.5 }]), 9.5 / 11);
  assert.equal(accuracy([]), 0);
});

test('weakest units are reported worst first', () => {
  const weak = weakestUnits([
    { unit: 1, ratio: 0.9, correct: 9, total: 10 },
    { unit: 2, ratio: 0.4, correct: 4, total: 10 },
    { unit: 3, ratio: 0.6, correct: 6, total: 10 },
  ], 2);
  assert.equal(weak.length, 2);
  assert.equal(weak[0].unit, 2);
  assert.equal(weak[1].unit, 3);
});

/* --------------------------------------------------------- the rollback -- */

test('a rollback moves only currentDay — history stays', () => {
  // CLAUDE.md §7: "Never silently erase progress. Rolling back only moves
  // currentDay; history stays."
  let s = blankState(TODAY);
  for (let d = 1; d <= 14; d++) s = completeLesson(s, d, TODAY, { score: 0.9 });
  assert.equal(s.currentDay, 15);

  const back = rollbackToUnit(s, 2);
  assert.equal(back.currentDay, 8);
  assert.deepEqual(back.completedDays, s.completedDays);
  assert.equal(back.sessionLog.length, s.sessionLog.length);
  assert.equal(back.rollbacks.length, 1);
  assert.equal(back.rollbacks[0].toUnit, 2);
});

test('replaying a rolled-back unit steps forward one day at a time', () => {
  // The bug worth a test: deriving currentDay from completedDays would jump
  // straight back to day 15 after finishing day 8 again.
  let s = blankState(TODAY);
  for (let d = 1; d <= 14; d++) s = completeLesson(s, d, TODAY, { score: 0.9 });
  s = rollbackToUnit(s, 2);
  assert.equal(s.currentDay, 8);
  s = completeLesson(s, 8, '2026-03-02', { score: 1 });
  assert.equal(s.currentDay, 9);
  s = completeLesson(s, 9, '2026-03-03', { score: 1 });
  assert.equal(s.currentDay, 10);
});

test('allScores merges exit quizzes with the test history', () => {
  // Without this the Progress screen would read "-" for accuracy until the
  // first unit test on day 7, even after six scored lessons.
  let s = blankState(TODAY);
  s = completeLesson(s, 1, TODAY, { score: 0.6 });
  s = completeLesson(s, 2, TODAY, { score: 1 });
  const scored = allScores(s);
  assert.equal(scored.length, 2);
  assert.equal(accuracy(scored), 0.8);
  assert.equal(scored[0].unit, 1, 'and each one knows its unit');
});

test('allScores does not count a unit test twice', () => {
  let s = blankState(TODAY);
  s = completeLesson(s, 7, TODAY, { score: 0.9, kind: 'unit-test' });
  s = { ...s, testResults: [{ on: TODAY, kind: 'unit-test', unit: 1, day: 7, correct: 18, total: 20 }] };
  assert.equal(allScores(s).length, 1);
  assert.equal(allScores(s)[0].total, 20, 'the counted copy wins');
});

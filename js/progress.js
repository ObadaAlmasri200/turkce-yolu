// progress.js — the curriculum map, day advancement and the progress numbers.
//
// Pure functions. "Day" means the lesson number, never the calendar date
// (CLAUDE.md §7).

export const DAYS_PER_UNIT = 7;

/** Matches docs/CURRICULUM.md: 12 + 14 + 16 units of 7 days = 294. */
export const LEVELS = [
  { id: 'a1', label: 'A1', firstDay: 1, lastDay: 84, units: 12 },
  { id: 'a2', label: 'A2', firstDay: 85, lastDay: 182, units: 14 },
  { id: 'b1', label: 'B1', firstDay: 183, lastDay: 294, units: 16 },
];
export const TOTAL_DAYS = 294;
export const TOTAL_UNITS = 42;

/** Every unit is 7 days, so the unit number is uniform across all levels. */
export function unitOfDay(day) { return Math.ceil(day / DAYS_PER_UNIT); }
export function dayInUnit(day) { return ((day - 1) % DAYS_PER_UNIT) + 1; }
export function isUnitTestDay(day) { return dayInUnit(day) === DAYS_PER_UNIT; }
export function firstDayOfUnit(unit) { return (unit - 1) * DAYS_PER_UNIT + 1; }
export function lastDayOfUnit(unit) { return unit * DAYS_PER_UNIT; }

export function levelOfDay(day) {
  return LEVELS.find((l) => day >= l.firstDay && day <= l.lastDay) || LEVELS[LEVELS.length - 1];
}

/** Is this the last day of a level — i.e. does a level exam follow the unit test? */
export function isLevelExamDay(day) {
  return LEVELS.some((l) => l.lastDay === day);
}

/** Where the learner is: the lowest day number not yet completed. */
export function currentDay(completedDays = []) {
  const done = new Set(completedDays);
  let d = 1;
  while (done.has(d)) d++;
  return Math.min(d, TOTAL_DAYS + 1);
}

/** Per-level and overall completion, as fractions 0..1. */
export function levelProgress(completedDays = []) {
  const done = new Set(completedDays);
  const out = {};
  for (const l of LEVELS) {
    let n = 0;
    for (let d = l.firstDay; d <= l.lastDay; d++) if (done.has(d)) n++;
    out[l.id] = n / (l.lastDay - l.firstDay + 1);
  }
  out.overall = [...done].filter((d) => d >= 1 && d <= TOTAL_DAYS).length / TOTAL_DAYS;
  return out;
}

/** Units fully completed (all 7 days), for the Progress screen. */
export function unitsCompleted(completedDays = []) {
  const done = new Set(completedDays);
  let n = 0;
  for (let u = 1; u <= TOTAL_UNITS; u++) {
    let all = true;
    for (let d = firstDayOfUnit(u); d <= lastDayOfUnit(u); d++) if (!done.has(d)) { all = false; break; }
    if (all) n++;
  }
  return n;
}

/**
 * Streak: consecutive calendar days up to and including today on which a
 * session was completed. A gap of one full day ends it. If nothing was done
 * today the streak still stands until tomorrow — finishing yesterday and
 * opening the app this morning should not read "0".
 */
export function computeStreak(sessionDates = [], todayKey) {
  const days = [...new Set(sessionDates)].sort();
  if (!days.length) return 0;
  const diff = (a, b) => {
    const p = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
    return Math.round((p(b) - p(a)) / 86400000);
  };
  const last = days[days.length - 1];
  const sinceLast = diff(last, todayKey);
  if (sinceLast > 1) return 0;           // missed a whole day: broken
  let streak = 1;
  for (let i = days.length - 1; i > 0; i--) {
    if (diff(days[i - 1], days[i]) === 1) streak++;
    else break;
  }
  return streak;
}

/**
 * Day 7 logs kind 'unit-test', not 'lesson'. Counting only 'lesson' meant the
 * once-a-day gate (§7) did not see it, so finishing a unit test in the morning
 * left Day 8 startable the same afternoon - the one day of the week the gate
 * silently did nothing.
 */
const LESSON_KINDS = new Set(['lesson', 'unit-test']);

export function lessonsCompletedOn(dateKey, log = []) {
  return log.filter((e) => e.on === dateKey && LESSON_KINDS.has(e.kind)).length;
}

/**
 * One new lesson per calendar day by default; Settings can unlock one extra
 * (CLAUDE.md §7). Extra *review* is always available, which is why this only
 * gates new lessons.
 */
export function canStartNewLesson(state, todayKey) {
  const allowance = 1 + Math.max(0, Number(state.settings?.extraLessonsPerDay || 0));
  const doneToday = lessonsCompletedOn(todayKey, state.sessionLog || []);
  if (doneToday >= allowance) {
    return { ok: false, reason: 'daily-limit', doneToday, allowance };
  }
  if (currentDay(state.completedDays) > TOTAL_DAYS) {
    return { ok: false, reason: 'course-complete', doneToday, allowance };
  }
  if (state.unlockNewLessonFrom && state.unlockNewLessonFrom > todayKey) {
    return { ok: false, reason: 'locked-until', until: state.unlockNewLessonFrom, doneToday, allowance };
  }
  return { ok: true, doneToday, allowance };
}

/**
 * Mark a lesson finished: record it, advance the day, keep the streak.
 * Returns a NEW state. Never removes history (CLAUDE.md §7).
 */
export function completeLesson(state, day, todayKey, { score = null, kind = 'lesson' } = {}) {
  const completedDays = [...new Set([...(state.completedDays || []), day])].sort((a, b) => a - b);
  const sessionLog = [...(state.sessionLog || []), { on: todayKey, kind, day, score }];
  const sessionDates = [...new Set([...(state.sessionDates || []), todayKey])].sort();
  return {
    ...state,
    completedDays,
    sessionLog,
    sessionDates,
    // Walk forward one day. NOT currentDay(completedDays): after a rollback
    // the later days are still marked complete, and replaying the unit must
    // step 8 -> 9 -> 10, not jump straight back to where he was.
    currentDay: Math.min(day + 1, TOTAL_DAYS + 1),
    lessonInProgress: null,
    lastSessionDate: todayKey,
    streak: computeStreak(sessionDates, todayKey),
  };
}

/** Record a session that taught nothing new (revision, pop quiz, placement). */
export function completeNonLesson(state, todayKey, kind, extra = {}) {
  const sessionLog = [...(state.sessionLog || []), { on: todayKey, kind, ...extra }];
  const sessionDates = [...new Set([...(state.sessionDates || []), todayKey])].sort();
  return {
    ...state,
    sessionLog,
    sessionDates,
    lessonInProgress: null,
    lastSessionDate: todayKey,
    streak: computeStreak(sessionDates, todayKey),
  };
}

/**
 * Move the learner back to the start of a unit. Only currentDay moves —
 * completedDays and all history stay (CLAUDE.md §7: never silently erase).
 */
export function rollbackToUnit(state, unit) {
  const target = firstDayOfUnit(unit);
  return {
    ...state,
    currentDay: target,
    // completedDays is deliberately untouched: §7 says a rollback moves only
    // currentDay and history stays. The % bars keep showing what he did.
    rollbacks: [...(state.rollbacks || []), { at: state.lastSessionDate, toUnit: unit, from: state.currentDay }],
  };
}

export function wordsLearned(cards = {}) {
  return Object.values(cards).filter((c) => c.kind === 'vocab').length;
}

/**
 * Overall test accuracy. Results come in two shapes: counted (correct/total,
 * written by the check runner) and scored (a ratio, written by a lesson's exit
 * quiz). Counted results are weighted by their question count; scored ones
 * each count as one result.
 */
export function accuracy(testResults = []) {
  if (!testResults.length) return 0;
  let correct = 0;
  let total = 0;
  for (const r of testResults) {
    if (r.total) {
      correct += r.correct || 0;
      total += r.total;
    } else {
      const ratio = typeof r.ratio === 'number' ? r.ratio
        : typeof r.score === 'number' ? r.score : null;
      if (ratio === null) continue;
      correct += ratio;
      total += 1;
    }
  }
  return total ? correct / total : 0;
}

/**
 * Every score worth counting: the stored test results plus the exit quiz of
 * each finished lesson, which lives in sessionLog. The Progress screen's
 * "accuracy" means both, or it would read "-" until the first unit test on
 * day 7.
 */
export function allScores(state) {
  const log = (state.sessionLog || [])
    .filter((e) => typeof e.score === 'number')
    .map((e) => ({ on: e.on, kind: e.kind === 'lesson' ? 'exit-quiz' : e.kind, day: e.day, unit: e.day ? unitOfDay(e.day) : undefined, ratio: e.score }));
  // A unit test is written to both, so drop the sessionLog copy of it.
  const tested = new Set((state.testResults || []).filter((r) => r.day).map((r) => `${r.kind}:${r.day}`));
  return [
    ...(state.testResults || []),
    ...log.filter((e) => !(e.day && tested.has(`unit-test:${e.day}`))),
  ];
}

/** Weakest topics for the Progress screen: lowest-scoring units, worst first. */
export function weakestUnits(testResults = [], limit = 3) {
  const byUnit = new Map();
  for (const r of testResults) {
    if (r.unit == null) continue;
    const e = byUnit.get(r.unit) || { unit: r.unit, correct: 0, total: 0 };
    if (r.total) {
      e.correct += r.correct || 0;
      e.total += r.total;
    } else {
      const ratio = typeof r.ratio === 'number' ? r.ratio
        : typeof r.score === 'number' ? r.score : null;
      if (ratio === null) continue;
      e.correct += ratio;
      e.total += 1;
    }
    byUnit.set(r.unit, e);
  }
  return [...byUnit.values()]
    .map((e) => ({ ...e, ratio: e.correct / e.total }))
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, limit);
}

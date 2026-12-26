// gaps.js — missed-day recovery (CLAUDE.md §7) and the review backlog cap.
//
// planSession() is the single decision point: given the saved state and today's
// date it returns the shape of this session. Pure, so every band is testable
// against a fake clock.

import { addDays, dayDiff } from './clock.js';
import { selectDue } from './srs.js';
import { T } from './strings.js';
import {
  currentDay, unitOfDay, firstDayOfUnit, lastDayOfUnit, weakestUnits,
} from './progress.js';

/** The bands from the CLAUDE.md §7 table, in order. */
export const BANDS = [
  { id: 'normal',      min: 0,  max: 0 },
  { id: 'light',       min: 1,  max: 1 },
  { id: 'recap',       min: 2,  max: 3 },
  { id: 'revision',    min: 4,  max: 7 },
  { id: 'checkpoint',  min: 8,  max: 21 },
  { id: 'replacement', min: 22, max: Infinity },
];

export function bandForGap(gap) {
  return BANDS.find((b) => gap >= b.min && gap <= b.max).id;
}

/** Base review caps per band. Block 1 is 4–5 min normally (CLAUDE.md §6). */
const REVIEW = {
  normal:      { cap: 40, minutes: 5 },
  light:       { cap: 55, minutes: 6 },   // §7: extended to ~6 min after 1 missed day
  recap:       { cap: 30, minutes: 4 },   // trimmed to make room for the recap block
  revision:    { cap: 60, minutes: 9 },
  checkpoint:  { cap: 60, minutes: 8 },
  replacement: { cap: 0,  minutes: 0 },
};

/**
 * Shrink the review cap if sessions keep running over 20 minutes
 * (CLAUDE.md §6). Uses the median of the last 7 recorded durations.
 */
export function effectiveReviewCap(state, baseCap) {
  const times = (state.sessionLog || [])
    .filter((e) => typeof e.minutes === 'number')
    .slice(-7)
    .map((e) => e.minutes)
    .sort((a, b) => a - b);
  if (times.length < 3) return baseCap;
  const median = times[Math.floor(times.length / 2)];
  if (median > 23) return Math.min(baseCap, 25);
  if (median > 20) return Math.min(baseCap, 30);
  return baseCap;
}

/**
 * Decide what today's session looks like.
 *
 * Returns:
 *   { gap, band, reviewMinutes, reviewCap, review:{queue,deferred,dueTotal},
 *     newLesson, trimLesson, recap, check, checkpoint, replacement,
 *     headline, detail }
 */
export function planSession(state, todayKey) {
  const cards = state.srsCards || {};
  const day = state.currentDay ?? currentDay(state.completedDays);

  // First ever launch, or an import that has not been placed yet.
  if (!state.placementDone) {
    return {
      gap: 0,
      band: 'placement',
      reviewMinutes: 0,
      reviewCap: 0,
      review: { queue: [], deferred: [], dueTotal: 0 },
      newLesson: null,
      trimLesson: false,
      recap: null,
      study: null,
      check: null,
      checkpoint: null,
      replacement: null,
      placement: { scope: 'imported', questions: 15, minutes: 15 },
      headline: T.gaps.placementHead,
      detail: T.gaps.placementDetail,
    };
  }

  const last = state.lastSessionDate;
  const gap = last ? Math.max(0, dayDiff(last, todayKey)) : 0;
  const band = bandForGap(gap);
  const base = REVIEW[band];
  const cap = effectiveReviewCap(state, base.cap);
  const review = selectDue(cards, todayKey, cap);

  const plan = {
    gap,
    band,
    reviewMinutes: base.minutes,
    reviewCap: cap,
    review,
    newLesson: null,
    trimLesson: false,
    recap: null,
    study: null,
    check: null,
    checkpoint: null,
    replacement: null,
    placement: null,
    headline: '',
    detail: '',
  };

  if (band === 'normal' || band === 'light') {
    plan.newLesson = day;
    plan.headline = T.gaps.dayHead(day);
    plan.detail = band === 'light'
      ? T.gaps.oneDayMissed
      : T.gaps.todaysLesson;
    return plan;
  }

  if (band === 'recap') {
    plan.newLesson = day;
    plan.trimLesson = true;
    plan.recap = {
      // 3 days away earns a slightly longer reminder than 2.
      minutes: gap >= 3 ? 6 : 5,
      maxItems: gap >= 3 ? 14 : 10,
      lessons: lastCompletedLessons(state, 2),
      label: T.gaps.recapLabel,
    };
    plan.headline = T.gaps.comebackHead;
    plan.detail = T.gaps.comebackDetail(gap, day);
    return plan;
  }

  if (band === 'revision') {
    const { unit, days } = unitToRevise(state, day);
    plan.newLesson = null;
    // The 15 minutes this band promises are a study phase, not the check.
    plan.study = { days, minutes: 9, maxItems: 18, unit };
    plan.check = {
      questions: 10,
      passMark: 0.70,
      scope: 'unit',
      unit,
      days,
      onPass: 'unlock-tomorrow',
      onFail: 'replay-weakest',
    };
    plan.headline = T.gaps.revisionHead;
    plan.detail = T.gaps.revisionDetail(gap, unit);
    return plan;
  }

  if (band === 'checkpoint') {
    const unit = unitOfDay(day);
    const units = [unit - 1, unit].filter((u) => u >= 1);
    plan.newLesson = null;
    const cpDays = units.flatMap((u) => unitDaysCompleted(state, u));
    plan.study = { days: cpDays.slice(-4), minutes: 8, maxItems: 16, unit };
    plan.checkpoint = {
      questions: 20,
      passMark: 0.60,
      scope: 'last-2-units',
      units,
      days: cpDays,
      onFail: 'offer-rollback',
    };
    plan.headline = T.gaps.checkpointHead;
    plan.detail = T.gaps.checkpointDetail(gap, units);
    return plan;
  }

  // 22+ days
  const done = (state.completedDays || []);
  plan.newLesson = null;
  plan.replacement = {
    scope: 'all-completed',
    questions: Math.min(30, Math.max(12, Math.round(done.length / 3))),
    units: [...new Set(done.map(unitOfDay))].sort((a, b) => a - b),
    onDone: 'propose-resume-day',
  };
  plan.headline = T.gaps.replacementHead;
  plan.detail = T.gaps.replacementDetail(gap);
  return plan;
}

/**
 * Which unit a revision day should actually revise.
 *
 * `currentDay` is the NEXT lesson, so on the first day of a unit the current
 * unit has nothing completed in it. Revising it would mean testing him on
 * material he has never opened — and `app.js` used to fall back to the whole
 * unseen unit when the day list came back empty. Walk back to the last unit he
 * has actually studied.
 */
export function unitToRevise(state, day) {
  let unit = unitOfDay(day);
  while (unit >= 1) {
    const days = unitDaysCompleted(state, unit);
    if (days.length) return { unit, days };
    unit -= 1;
  }
  const done = [...(state.completedDays || [])].sort((a, b) => a - b);
  return { unit: unitOfDay(day), days: done.slice(-6) };
}

/** The last n distinct lesson days completed, most recent first. */
export function lastCompletedLessons(state, n = 2) {
  const days = (state.sessionLog || [])
    .filter((e) => e.kind === 'lesson' && typeof e.day === 'number')
    .map((e) => e.day);
  const uniq = [...new Set(days.reverse())];
  if (uniq.length) return uniq.slice(0, n);
  return [...(state.completedDays || [])].sort((a, b) => b - a).slice(0, n);
}

function unitDaysCompleted(state, unit) {
  const done = new Set(state.completedDays || []);
  const out = [];
  for (let d = firstDayOfUnit(unit); d <= lastDayOfUnit(unit); d++) if (done.has(d)) out.push(d);
  return out;
}

/**
 * Outcome of the 4–7 day revision check.
 * >= 70%: the next new lesson unlocks tomorrow, or immediately if he chooses.
 * <  70%: replay the weakest lesson of the unit.
 */
export function applyRevisionCheck(state, plan, result, todayKey) {
  const ratio = result.total ? result.correct / result.total : 0;
  const passed = ratio >= plan.check.passMark;
  const next = {
    ...state,
    testResults: [...(state.testResults || []), {
      on: todayKey, kind: 'revision-check', unit: plan.check.unit,
      correct: result.correct, total: result.total, ratio,
    }],
  };
  // Obada's decision, 2026-12-26: having done the revision, he may always go
  // on to a new lesson. A low score still queues the weakest day as a replay
  // and says so, but it no longer locks him out — and the message no longer
  // claims an enforcement that was never there.
  const pct100 = Math.round(ratio * 100);
  next.unlockNewLessonFrom = todayKey;
  if (passed) {
    next.replayDay = null;
    return {
      state: next,
      outcome: {
        passed: true, ratio,
        action: 'unlock-now',
        canUnlockNow: true,
        message: T.gaps.passedUnlock(pct100),
      },
    };
  }
  const weakest = weakestDayIn(next, plan.check.days);
  next.replayDay = weakest;
  return {
    state: next,
    outcome: {
      passed: false, ratio,
      action: 'replay-weakest',
      replayDay: weakest,
      canUnlockNow: true,
      message: T.gaps.failedButOpen(pct100, weakest),
    },
  };
}

/**
 * Outcome of the 8–21 day checkpoint. A fail only PROPOSES a rollback — the
 * learner confirms, having seen the scores (CLAUDE.md §7).
 */
export function applyCheckpoint(state, plan, result, todayKey) {
  const ratio = result.total ? result.correct / result.total : 0;
  const perUnit = result.perUnit || {};
  const next = {
    ...state,
    testResults: [
      ...(state.testResults || []),
      ...plan.checkpoint.units.map((u) => ({
        on: todayKey, kind: 'checkpoint', unit: u,
        correct: perUnit[u]?.correct ?? 0, total: perUnit[u]?.total ?? 0,
        ratio: perUnit[u]?.total ? perUnit[u].correct / perUnit[u].total : null,
      })).filter((r) => r.total > 0),
    ],
  };
  if (ratio >= plan.checkpoint.passMark) {
    next.unlockNewLessonFrom = null;
    return { state: next, outcome: { passed: true, ratio, action: 'continue', message: `${Math.round(ratio * 100)}% — carry on with Day ${state.currentDay}.` } };
  }
  const scores = plan.checkpoint.units.map((u) => ({
    unit: u,
    correct: perUnit[u]?.correct ?? 0,
    total: perUnit[u]?.total ?? 0,
    ratio: perUnit[u]?.total ? perUnit[u].correct / perUnit[u].total : null,
  }));
  const weakest = [...scores].filter((s) => s.total > 0).sort((a, b) => a.ratio - b.ratio)[0];
  return {
    state: next,
    outcome: {
      passed: false, ratio,
      action: 'propose-rollback',
      needsConfirmation: true,
      proposedUnit: weakest ? weakest.unit : plan.checkpoint.units[0],
      scores,
      message: `${Math.round(ratio * 100)}% — below 60%. I'd suggest going back to the start of Unit ${weakest ? weakest.unit : plan.checkpoint.units[0]}. Your history stays either way.`,
    },
  };
}

/**
 * Outcome of the 22+ day re-placement test: propose a resume day, explain it,
 * and wait for confirmation.
 */
export function applyReplacement(state, plan, result, todayKey) {
  const perUnit = result.perUnit || {};
  const next = {
    ...state,
    testResults: [
      ...(state.testResults || []),
      ...Object.entries(perUnit).map(([u, v]) => ({
        on: todayKey, kind: 'replacement', unit: Number(u),
        correct: v.correct, total: v.total, ratio: v.total ? v.correct / v.total : null,
      })),
    ],
  };

  // Resume at the start of the earliest unit scoring below 60%; if every unit
  // is solid, resume where he left off.
  const shaky = Object.entries(perUnit)
    .map(([u, v]) => ({ unit: Number(u), ratio: v.total ? v.correct / v.total : 0 }))
    .filter((x) => x.ratio < 0.60)
    .sort((a, b) => a.unit - b.unit);

  const resumeDay = shaky.length ? firstDayOfUnit(shaky[0].unit) : state.currentDay;
  const reason = shaky.length
    ? `Unit ${shaky[0].unit} scored ${Math.round(shaky[0].ratio * 100)}%, so that is the earliest thing worth re-doing.`
    : T.gaps.allHeldUp;

  return {
    state: next,
    outcome: {
      action: 'propose-resume',
      needsConfirmation: true,
      resumeDay,
      reason,
      scores: Object.entries(perUnit).map(([u, v]) => ({
        unit: Number(u), correct: v.correct, total: v.total,
        ratio: v.total ? v.correct / v.total : null,
      })).sort((a, b) => a.unit - b.unit),
      message: `I'd resume you at Day ${resumeDay}. ${reason}`,
    },
  };
}

/** Lowest-scoring day among `days`, by recorded exit-quiz and test scores. */
export function weakestDayIn(state, days = []) {
  if (!days.length) return state.currentDay;
  // sessionLog stores an exit-quiz score as a ratio; testResults store counts.
  // Both are averaged per day, and a day with no score at all ranks worst,
  // because an unmeasured day is exactly the one worth re-doing.
  const score = new Map();
  const add = (day, ratio) => {
    if (typeof day !== 'number' || typeof ratio !== 'number' || Number.isNaN(ratio)) return;
    const s = score.get(day) || { sum: 0, n: 0 };
    s.sum += ratio;
    s.n += 1;
    score.set(day, s);
  };
  for (const e of state.sessionLog || []) add(e.day, e.score);
  for (const r of state.testResults || []) {
    if (r.total) add(r.day, r.correct / r.total);
    else add(r.day, typeof r.ratio === 'number' ? r.ratio : r.score);
  }
  const ranked = days
    .map((d) => {
      const s = score.get(d);
      return { day: d, ratio: s && s.n ? s.sum / s.n : -1 };
    })
    .sort((a, b) => a.ratio - b.ratio || a.day - b.day);
  return ranked[0].day;
}

/**
 * Spread a deferred backlog over the coming days instead of dumping it all
 * tomorrow (CLAUDE.md §7).
 */
export function spreadDeferred(cards, deferred, todayKey, perDay = 20) {
  if (!deferred.length) return cards;
  const next = { ...cards };
  deferred.forEach((card, i) => {
    const offset = 1 + Math.floor(i / perDay);
    next[card.id] = { ...card, due: addDays(todayKey, offset) };
  });
  return next;
}

export { weakestUnits };

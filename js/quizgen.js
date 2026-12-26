/**
 * Builds the quizzes that are not written by hand: the comeback checks of
 * CLAUDE.md §7, the pop quiz and the placement check.
 *
 * It draws on questions that are already in the content and already verified,
 * rather than inventing new ones at runtime — the only generated items are
 * vocab recalls, whose answer comes straight from the vocab entry.
 */

import { loadDay, loadIndex, vocabThrough } from './content.js';
import { shuffled } from './ui.js';
import { T } from './strings.js';
import { firstDayOfUnit, lastDayOfUnit } from './progress.js';

/** Every ready-made question from the given days, tagged with its source. */
async function harvest(days) {
  const index = await loadIndex();
  const available = days.filter(
    (d) => d >= index.available.firstDay && d <= index.available.lastDay,
  );
  const lessons = await Promise.all(available.map((d) => loadDay(d)));
  const out = [];
  for (const lesson of lessons) {
    for (const q of lesson.quiz || []) {
      out.push({ ...q, day: lesson.day, unit: lesson.unit, tag: q.tag || q.ref || null });
    }
    for (const q of lesson.test || []) {
      // Skip the open writing task: it cannot be auto-graded in a check.
      if (q.type === 'write') continue;
      out.push({ ...q, day: lesson.day, unit: lesson.unit });
    }
  }
  return out;
}

/** A 'what does X mean' choice question built from a vocab entry. */
function recallQuestion(item, pool) {
  const wrong = shuffled(pool.filter((v) => v.tr !== item.tr && v.en !== item.en)).slice(0, 2);
  const options = shuffled([item, ...wrong]).map((v) => v.en);
  return {
    type: 'choice',
    prompt: T.exercise.whatDoesItMean(item.tr),
    options,
    answer: options.indexOf(item.en),
    explain: item.note || null,
    ref: item.tr,
    tag: 'kelime',
    day: item.day,
    unit: item.unit,
  };
}

/**
 * buildCheck({ days, count, weakTags })
 * Prefers questions whose tag is in weakTags, then fills from the rest, then
 * tops up with generated vocab recalls if the content cannot supply enough.
 */
export async function buildCheck({ days, count = 10, weakTags = [] }) {
  const ready = await harvest(days);
  const weak = new Set(weakTags);
  const preferred = shuffled(ready.filter((q) => q.tag && weak.has(q.tag)));
  const rest = shuffled(ready.filter((q) => !(q.tag && weak.has(q.tag))));
  const picked = [...preferred, ...rest].slice(0, count);

  if (picked.length < count) {
    const maxDay = Math.max(...days, 1);
    const pool = (await vocabThrough(maxDay)).filter((v) => days.includes(v.day));
    const used = new Set(picked.map((q) => q.ref).filter(Boolean));
    for (const item of shuffled(pool)) {
      if (picked.length >= count) break;
      if (used.has(item.tr)) continue;
      picked.push(recallQuestion(item, pool));
      used.add(item.tr);
    }
  }
  return picked.slice(0, count);
}

export function daysOfUnit(unit) {
  const out = [];
  for (let d = firstDayOfUnit(unit); d <= lastDayOfUnit(unit); d++) out.push(d);
  return out;
}

export function daysUpTo(day) {
  const out = [];
  for (let d = 1; d <= day; d++) out.push(d);
  return out;
}

/** §8: a 3-minute surprise quiz drawing from everything done so far. */
export async function buildPopQuiz(completedDays) {
  const days = completedDays.length ? completedDays : [1];
  return buildCheck({ days, count: 6 });
}

/**
 * The first-launch placement check (RESEARCH.md §5, decision Q1). Spreads
 * questions across the written days so the result says where to start.
 */
export async function buildPlacement() {
  const index = await loadIndex();
  const days = [];
  for (let d = index.available.firstDay; d <= index.available.lastDay; d++) days.push(d);
  return buildCheck({ days, count: Math.min(12, days.length * 2) });
}

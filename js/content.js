/**
 * Loads the lesson JSON under /content. Everything is fetched lazily and
 * cached in memory, so a level's content and audio only cost what you open
 * (CLAUDE.md §4: "lazy-load each level's content and audio").
 */

import { recordProblem } from './errors.js';

const dayCache = new Map();
let indexPromise = null;

function base() {
  // Works both at the site root and under a GitHub Pages project path.
  return new URL('../content/', import.meta.url).href;
}

export function loadIndex() {
  if (!indexPromise) {
    indexPromise = fetch(base() + 'index.json')
      .then((r) => {
        if (!r.ok) throw new Error(`content index: HTTP ${r.status}`);
        return r.json();
      })
      .catch((err) => {
        indexPromise = null;
        throw err;
      });
  }
  return indexPromise;
}

export async function dayEntry(day) {
  const index = await loadIndex();
  return index.days.find((d) => d.day === day) || null;
}

export async function isWritten(day) {
  const index = await loadIndex();
  return day >= index.available.firstDay && day <= index.available.lastDay;
}

export async function loadDay(day) {
  if (dayCache.has(day)) return dayCache.get(day);
  const entry = await dayEntry(day);
  if (!entry) {
    const err = new Error(`Day ${day} is not written yet.`);
    err.code = 'NOT_WRITTEN';
    throw err;
  }
  const promise = fetch(base() + entry.path)
    .then((r) => {
      if (!r.ok) throw new Error(`${entry.path}: HTTP ${r.status}`);
      return r.json();
    })
    .catch((err) => {
      dayCache.delete(day);
      recordProblem('content', `Day ${day} would not load`, err && err.message);
      throw err;
    });
  dayCache.set(day, promise);
  return promise;
}

/** Every vocab item from every written day up to and including `day`. */
export async function vocabThrough(day) {
  const index = await loadIndex();
  const days = index.days.filter((d) => d.day <= day);
  const loaded = await Promise.all(days.map((d) => loadDay(d.day)));
  const out = [];
  for (const lesson of loaded) {
    for (const item of lesson.vocab || []) out.push({ ...item, day: lesson.day, unit: lesson.unit, level: lesson.level });
  }
  return out;
}

/** Look up one vocab item by its Turkish headword, across written days. */
export async function findVocab(tr, upToDay = Infinity) {
  const all = await vocabThrough(upToDay === Infinity ? 1e9 : upToDay);
  return all.find((v) => v.tr === tr) || null;
}

export function clearCache() {
  dayCache.clear();
  indexPromise = null;
}

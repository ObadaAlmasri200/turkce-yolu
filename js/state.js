// state.js — the saved state, its defaults, and auto-save after every answer.
//
// Shape follows CLAUDE.md §7 and adds the bookkeeping the gap rules need.

import { dayKey, now } from './clock.js';
import { recordProblem } from './errors.js';
import { currentDay as deriveCurrentDay, computeStreak } from './progress.js';

export const SCHEMA_VERSION = 1;
export const STATE_KEY = 'state';
export const APP_VERSION = '0.4.0';

export function defaultSettings() {
  return {
    extraLessonsPerDay: 0,   // §7: one extra new lesson a day can be unlocked
    audioSpeed: 1,           // §4: 0.75 or 1
    showArabic: true,        // §9
    uiLanguage: 'auto',      // auto = English in A1, Turkish creeping in from A2
    lastBackupPrompt: null,  // §9: prompt a backup once a week
  };
}

export function blankState(todayKey = dayKey()) {
  return {
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    createdOn: todayKey,

    currentDay: 1,
    completedDays: [],
    lessonInProgress: null,   // { id, day, blockIndex, itemIndex, answers[], startedAt, elapsedMs }

    srsCards: {},
    testResults: [],
    sessionLog: [],           // { on, kind, day?, score?, minutes? }
    sessionDates: [],

    lastSessionDate: null,
    streak: 0,

    placementDone: false,
    importedFrom: null,
    unlockNewLessonFrom: null,
    replayDay: null,
    rollbacks: [],
    popQuizCounter: 0,
    popQuizAt: null,          // §8: a surprise quiz every 8-12 lessons
    remedial: null,           // §8: { unit, tags[], createdOn } after a failed unit test

    settings: defaultSettings(),
    savedAt: 0,
  };
}

/** Fill in anything a newer version added, without touching existing values. */
export function migrate(state) {
  if (!state || typeof state !== 'object') return blankState();
  const base = blankState(state.createdOn || dayKey());
  const merged = { ...base, ...state, settings: { ...base.settings, ...(state.settings || {}) } };
  merged.schemaVersion = SCHEMA_VERSION;
  merged.appVersion = APP_VERSION;
  if (!Array.isArray(merged.completedDays)) merged.completedDays = [];
  if (!merged.srsCards || typeof merged.srsCards !== 'object') merged.srsCards = {};
  if (typeof merged.currentDay !== 'number') merged.currentDay = deriveCurrentDay(merged.completedDays);
  return merged;
}

export async function loadState(store, todayKey = dayKey()) {
  const raw = await store.get(STATE_KEY);
  if (!raw) return blankState(todayKey);
  const s = migrate(raw);
  // Recompute the streak against today, so it reads correctly after a gap.
  s.streak = computeStreak(s.sessionDates, todayKey);
  return s;
}

export async function saveState(store, state) {
  const toSave = { ...state, savedAt: now(), appVersion: APP_VERSION };
  await store.set(STATE_KEY, toSave);
  return toSave;
}

/**
 * The auto-save hub (CLAUDE.md §2: saves after every single answer, so closing
 * the app mid-lesson resumes at the exact exercise; the user never presses
 * save). Holds the live state and persists on every mutation.
 */
export class Session {
  constructor(store, state) {
    this.store = store;
    this.state = state;
    this.listeners = new Set();
    this.saveCount = 0;
    this.lastSaveError = null;
  }

  static async open(store, todayKey = dayKey()) {
    return new Session(store, await loadState(store, todayKey));
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  notify() { for (const fn of this.listeners) { try { fn(this.state); } catch { /* keep going */ } } }

  /** Replace state via a reducer and persist immediately. */
  async update(fn) {
    const next = fn(this.state);
    if (next && next !== this.state) this.state = next;
    this.notify();
    try {
      this.state = await saveState(this.store, this.state);
      this.saveCount++;
      this.lastSaveError = null;
    } catch (e) {
      this.lastSaveError = e;
      // Progress that could not be written is the worst thing that can happen
      // here (§2.2), and until now it was swallowed: lastSaveError was only
      // ever read by the hidden debug panel.
      recordProblem('save', e, `day ${this.state && this.state.currentDay}`);
    }
    return this.state;
  }

  /**
   * Begin (or resume) a lesson.
   *
   * `extra` carries anything the lesson must remember across a close, most
   * importantly which review cards its warm-up chose: that block is rebuilt
   * from the due set on every open, and grading a card takes it out of the due
   * set, so a saved cursor of "item 3" pointed into a shorter list each time
   * and quietly skipped cards. §2.2 says closing the app resumes at the exact
   * exercise, which it cannot do if the list underneath has changed.
   */
  async startLesson(lessonId, day, extra = {}) {
    return this.update((s) => {
      if (s.lessonInProgress && s.lessonInProgress.id === lessonId) {
        return { ...s, lessonInProgress: { ...s.lessonInProgress, resumedAt: now() } };
      }
      return {
        ...s,
        lessonInProgress: {
          id: lessonId, day,
          blockIndex: 0, itemIndex: 0,
          answers: [], startedAt: now(), elapsedMs: 0,
          ...extra,
        },
      };
    });
  }

  /**
   * Record one answer and move the cursor. This is the call that makes the
   * "resumes at the exact exercise" guarantee true.
   */
  async recordAnswer({ blockIndex, itemIndex, itemId, given, correct, almost, graded }) {
    return this.update((s) => {
      const lip = s.lessonInProgress;
      if (!lip) return s;
      const answers = [...lip.answers.filter((a) => !(a.blockIndex === blockIndex && a.itemIndex === itemIndex))];
      answers.push({ blockIndex, itemIndex, itemId, given, correct, almost, graded, at: now() });
      return { ...s, lessonInProgress: { ...lip, blockIndex, itemIndex, answers } };
    });
  }

  /**
   * Move the cursor without recording an answer (block boundaries, skips).
   * `progress` is how far through the lesson this cursor sits, 0..1, so Home
   * can say "Continue Day N - 60% done" without loading the lesson first.
   */
  async setCursor(blockIndex, itemIndex, progress = null) {
    return this.update((s) => (s.lessonInProgress
      ? {
        ...s,
        lessonInProgress: {
          ...s.lessonInProgress,
          blockIndex,
          itemIndex,
          progress: progress === null ? s.lessonInProgress.progress ?? 0 : progress,
        },
      }
      : s));
  }

  async addElapsed(ms) {
    return this.update((s) => (s.lessonInProgress
      ? { ...s, lessonInProgress: { ...s.lessonInProgress, elapsedMs: (s.lessonInProgress.elapsedMs || 0) + ms } }
      : s));
  }

  async setSrsCards(cards) { return this.update((s) => ({ ...s, srsCards: cards })); }
  async setSettings(patch) { return this.update((s) => ({ ...s, settings: { ...s.settings, ...patch } })); }
  async flush() { return this.store.flush(); }
}

/** Export for the iOS share sheet (CLAUDE.md §9). */
export function exportBackup(state) {
  return JSON.stringify({
    kind: 'turkce-yolu-backup',
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date(now()).toISOString(),
    state,
  }, null, 2);
}

/** Import a backup. Validates before returning; never half-applies. */
export function parseBackup(text) {
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error('That file is not valid JSON.'); }
  if (!data || data.kind !== 'turkce-yolu-backup' || !data.state) {
    throw new Error('That does not look like a Türkçe Yolu backup.');
  }
  if (Number(data.schemaVersion) > SCHEMA_VERSION) {
    throw new Error('That backup was made by a newer version of the app.');
  }
  return migrate(data.state);
}

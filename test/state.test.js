/**
 * Auto-save, resume and backup — CLAUDE.md §2: "Auto-saves after every single
 * answer, so closing the app mid-lesson resumes at the exact exercise."
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryBackend } from '../js/store.js';
import {
  Session, blankState, migrate, loadState, saveState, exportBackup, parseBackup,
  SCHEMA_VERSION, STATE_KEY,
} from '../js/state.js';
import { setFakeNow, clearFakeNow } from '../js/clock.js';

test.afterEach(() => clearFakeNow());

function freshStore() {
  return new Store({ primary: new MemoryBackend(), mirror: new MemoryBackend() });
}

test('a blank state is a complete state', () => {
  const s = blankState('2026-03-01');
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  assert.equal(s.currentDay, 1);
  assert.deepEqual(s.completedDays, []);
  assert.equal(s.lessonInProgress, null);
  assert.equal(s.placementDone, false);
  assert.equal(s.settings.audioSpeed, 1);
  assert.equal(s.settings.showArabic, true);
});

test('migrate fills in fields a newer version added, keeping the old ones', () => {
  const old = { schemaVersion: 1, currentDay: 9, completedDays: [1, 2], settings: { audioSpeed: 0.75 } };
  const m = migrate(old);
  assert.equal(m.currentDay, 9);
  assert.deepEqual(m.completedDays, [1, 2]);
  assert.equal(m.settings.audioSpeed, 0.75, 'kept');
  assert.equal(m.settings.showArabic, true, 'defaulted');
  assert.deepEqual(m.srsCards, {});
  assert.equal(m.remedial, null, 'a field added later is present');
});

test('migrate repairs junk instead of throwing', () => {
  assert.equal(migrate(null).currentDay, 1);
  assert.equal(migrate('nonsense').currentDay, 1);
  assert.deepEqual(migrate({ completedDays: 'oops' }).completedDays, []);
});

test('every answer is persisted as it is given', async () => {
  const store = freshStore();
  const session = await Session.open(store, '2026-03-01');
  await session.startLesson('a1-u01-d01', 1);

  const before = session.saveCount;
  await session.recordAnswer({ blockIndex: 1, itemIndex: 0, itemId: 'v:harf', given: 'harf', correct: true, almost: false, graded: false });
  await session.recordAnswer({ blockIndex: 1, itemIndex: 1, itemId: 'v:kelime', given: 'kelme', correct: true, almost: true, graded: false });
  assert.equal(session.saveCount, before + 2, 'one write per answer, not one per block');

  const raw = await store.get(STATE_KEY);
  assert.equal(raw.lessonInProgress.answers.length, 2);
  assert.equal(raw.lessonInProgress.blockIndex, 1);
  assert.equal(raw.lessonInProgress.itemIndex, 1);
});

test('reopening resumes at the exact exercise', async () => {
  const store = freshStore();
  const first = await Session.open(store, '2026-03-01');
  await first.startLesson('a1-u01-d06', 6);
  await first.recordAnswer({ blockIndex: 4, itemIndex: 2, itemId: 'ex:2', given: 'lar', correct: true, almost: false, graded: false });
  await first.flush();

  // Simulate the app being closed and opened again.
  const second = await Session.open(store, '2026-03-01');
  const lip = second.state.lessonInProgress;
  assert.equal(lip.id, 'a1-u01-d06');
  assert.equal(lip.day, 6);
  assert.equal(lip.blockIndex, 4);
  assert.equal(lip.itemIndex, 2);
  assert.equal(lip.answers.length, 1);
});

test('restarting the same lesson keeps the answers; a different one starts clean', async () => {
  const store = freshStore();
  const s = await Session.open(store, '2026-03-01');
  await s.startLesson('day-1', 1);
  await s.recordAnswer({ blockIndex: 0, itemIndex: 0, itemId: 'x', given: 'a', correct: true, almost: false, graded: false });

  await s.startLesson('day-1', 1);
  assert.equal(s.state.lessonInProgress.answers.length, 1, 'resumed');

  await s.startLesson('day-2', 2);
  assert.equal(s.state.lessonInProgress.answers.length, 0, 'a new lesson starts fresh');
});

test('re-answering the same item replaces it rather than duplicating', async () => {
  const store = freshStore();
  const s = await Session.open(store, '2026-03-01');
  await s.startLesson('day-1', 1);
  await s.recordAnswer({ blockIndex: 0, itemIndex: 0, itemId: 'x', given: 'wrong', correct: false, almost: false, graded: true });
  await s.recordAnswer({ blockIndex: 0, itemIndex: 0, itemId: 'x', given: 'right', correct: true, almost: false, graded: true });
  const answers = s.state.lessonInProgress.answers;
  assert.equal(answers.length, 1);
  assert.equal(answers[0].given, 'right');
});

test('elapsed time accumulates across a session', async () => {
  const store = freshStore();
  const s = await Session.open(store, '2026-03-01');
  await s.startLesson('day-1', 1);
  await s.addElapsed(60000);
  await s.addElapsed(45000);
  assert.equal(s.state.lessonInProgress.elapsedMs, 105000);
});

test('the localStorage mirror is written on every save', async () => {
  const primary = new MemoryBackend();
  const mirror = new MemoryBackend();
  const store = new Store({ primary, mirror });
  const s = await Session.open(store, '2026-03-01');
  await s.setSettings({ audioSpeed: 0.75 });
  await s.flush();
  assert.equal((await mirror.get(STATE_KEY)).settings.audioSpeed, 0.75);
  assert.equal((await primary.get(STATE_KEY)).settings.audioSpeed, 0.75);
});

test('a dead IndexedDB does not lose the answer — the mirror still has it', async () => {
  const broken = {
    async get() { throw new Error('IDB is gone'); },
    async set() { throw new Error('IDB is gone'); },
  };
  const mirror = new MemoryBackend();
  const store = new Store({ primary: broken, mirror });
  const s = await Session.open(store, '2026-03-01');
  await s.startLesson('day-1', 1);
  await s.recordAnswer({ blockIndex: 0, itemIndex: 0, itemId: 'x', given: 'a', correct: true, almost: false, graded: false });
  assert.equal(s.lastSaveError, null, 'one working backend is enough');
  assert.equal((await mirror.get(STATE_KEY)).lessonInProgress.answers.length, 1);
});

test('the newer copy wins when the two backends disagree', async () => {
  const primary = new MemoryBackend();
  const mirror = new MemoryBackend();
  await primary.set(STATE_KEY, { ...blankState('2026-03-01'), currentDay: 3, savedAt: 1000 });
  await mirror.set(STATE_KEY, { ...blankState('2026-03-01'), currentDay: 9, savedAt: 2000 });
  const store = new Store({ primary, mirror });
  const state = await loadState(store, '2026-03-01');
  assert.equal(state.currentDay, 9);
});

test('writes are serialised, so two fast answers cannot interleave', async () => {
  const store = freshStore();
  const s = await Session.open(store, '2026-03-01');
  await s.startLesson('day-1', 1);
  await Promise.all([
    s.recordAnswer({ blockIndex: 0, itemIndex: 0, itemId: 'a', given: '1', correct: true, almost: false, graded: false }),
    s.recordAnswer({ blockIndex: 0, itemIndex: 1, itemId: 'b', given: '2', correct: true, almost: false, graded: false }),
    s.recordAnswer({ blockIndex: 0, itemIndex: 2, itemId: 'c', given: '3', correct: true, almost: false, graded: false }),
  ]);
  await s.flush();
  const raw = await store.get(STATE_KEY);
  assert.equal(raw.lessonInProgress.answers.length, 3);
});

test('a backup round-trips through export and import', async () => {
  const store = freshStore();
  const s = await Session.open(store, '2026-03-01');
  await s.startLesson('day-1', 1);
  await s.recordAnswer({ blockIndex: 0, itemIndex: 0, itemId: 'x', given: 'a', correct: true, almost: false, graded: true });
  await s.setSettings({ showArabic: false });

  const text = exportBackup(s.state);
  const restored = parseBackup(text);
  assert.equal(restored.settings.showArabic, false);
  assert.equal(restored.lessonInProgress.answers.length, 1);
  assert.equal(restored.schemaVersion, SCHEMA_VERSION);
});

test('import refuses anything that is not one of our backups', () => {
  assert.throws(() => parseBackup('not json'), /valid JSON/);
  assert.throws(() => parseBackup('{"kind":"something-else","state":{}}'), /Türkçe Yolu backup/);
  assert.throws(
    () => parseBackup(JSON.stringify({ kind: 'turkce-yolu-backup', schemaVersion: 99, state: {} })),
    /newer version/,
  );
});

test('saveState stamps the time from the clock, fake clock included', async () => {
  setFakeNow('2026-06-15T12:00:00');
  const store = freshStore();
  const saved = await saveState(store, blankState('2026-06-15'));
  assert.equal(new Date(saved.savedAt).getFullYear(), 2026);
  assert.equal(new Date(saved.savedAt).getMonth(), 5);
});

test('the streak is recomputed against today when the state loads', async () => {
  const store = freshStore();
  await store.set(STATE_KEY, {
    ...blankState('2026-03-01'),
    sessionDates: ['2026-02-20', '2026-02-21'],
    streak: 2,
  });
  const state = await loadState(store, '2026-03-01');
  assert.equal(state.streak, 0, 'a stale streak does not survive a gap');
});

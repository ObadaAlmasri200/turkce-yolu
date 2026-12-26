/**
 * Picking a lesson back up where it was left (CLAUDE.md §2.2).
 *
 * "Auto-saves after every single answer, so closing the app mid-lesson resumes
 * at the exact exercise." These are the four ways that was not true. Each test
 * here fails against the code as it stood before 2026-12-26.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, uninstallDom, findButton } from './helpers/dom.js';
import { Session } from '../js/state.js';
import { Store, MemoryBackend } from '../js/store.js';
import { createLessonPlayer } from '../js/lesson.js';
import { newCard } from '../js/srs.js';
import { completeLesson, lessonsCompletedOn, canStartNewLesson } from '../js/progress.js';
import { Player } from '../js/audio.js';
import { T } from '../js/strings.js';

/** Let the player's awaits settle. */
const tickOnce = () => new Promise((r) => setTimeout(r, 0));

/** The button that moves a block on, whatever that block calls it. */
function advanceButton(mount) {
  return findButton(mount, T.common.continue)
    || findButton(mount, T.common.gotIt)
    || findButton(mount, T.common.next)
    || null;
}

test.before(() => installDom());
test.after(() => uninstallDom());

async function openSession() {
  const store = new Store({ backend: new MemoryBackend(), mirror: new MemoryBackend() });
  return Session.open(store);
}

/** Five words, all due, as the warm-up would select them. */
function dueDeck(on) {
  const cards = {};
  const vocab = [];
  for (let i = 1; i <= 5; i++) {
    const tr = `kelime${i}`;
    cards[`v:${tr}`] = { ...newCard(`v:${tr}`, { kind: 'vocab', ref: tr, on }), interval: 1, due: on };
    vocab.push({ tr, en: `word ${i}`, ar: `كلمة${i}` });
  }
  return { cards, vocab };
}

const LESSON = {
  id: 'a1-u01-d03', level: 'A1', unit: 1, day: 3, title: 'Test',
  vocab: [{ tr: 'yeni', en: 'new' }],
  grammar: { point: 'something' },
  exercises: [], quiz: [], speak: { lines: [] },
};

/* ------------------------------------------- the warm-up keeps its list -- */

test('reopening a lesson shows the review cards that were not reached', async () => {
  const today = '2026-03-01';
  const { cards, vocab } = dueDeck(today);
  const session = await openSession();
  await session.update((s) => ({ ...s, srsCards: cards }));

  const queue = Object.values(cards).map((card) => ({
    card, vocab: vocab.find((v) => v.tr === card.ref),
  }));
  const plan = { reviewQueue: queue };
  const mount = document.createElement('div');

  await session.startLesson(LESSON.id, 3, { reviewIds: queue.map((e) => e.card.id) });
  const first = createLessonPlayer({
    mount, session, lesson: LESSON, plan, player: new Player(), vocabPool: vocab, todayKey: today,
  });
  assert.equal(first.blocks[0].items.length, 5, 'the warm-up starts with five cards');

  // Grade the first two, as answering them would, then leave.
  const graded = { ...session.state.srsCards };
  for (const id of ['v:kelime1', 'v:kelime2']) {
    graded[id] = { ...graded[id], due: '2026-03-08', interval: 7 };
  }
  await session.setSrsCards(graded);
  await session.setCursor(0, 2, 0.1);

  // Reopen. Only three cards are still due, so a freshly selected queue is
  // three long — and a cursor of 2 would land on the last one.
  const stillDue = Object.values(session.state.srsCards)
    .filter((c) => c.due <= today)
    .map((card) => ({ card, vocab: vocab.find((v) => v.tr === card.ref) }));
  assert.equal(stillDue.length, 3, 'the due set really did shrink');

  const mount2 = document.createElement('div');
  const second = createLessonPlayer({
    mount: mount2, session, lesson: LESSON,
    plan: { reviewQueue: stillDue }, player: new Player(), vocabPool: vocab, todayKey: today,
  });

  assert.equal(second.blocks[0].items.length, 5, 'the warm-up is rebuilt to its original length');
  assert.equal(second.cursor.blockIndex, 0);
  assert.equal(second.cursor.itemIndex, 2, 'and the cursor still points at card 3');
  assert.deepEqual(
    second.blocks[0].items.map((i) => i.card.id),
    ['v:kelime1', 'v:kelime2', 'v:kelime3', 'v:kelime4', 'v:kelime5'],
    'in the same order, so cards 3, 4 and 5 are not skipped',
  );
});

test('a lesson with no stored ids still opens (an older save)', async () => {
  const today = '2026-03-01';
  const { cards, vocab } = dueDeck(today);
  const session = await openSession();
  await session.update((s) => ({ ...s, srsCards: cards }));
  // startLesson without `extra`, as the previous version wrote it.
  await session.startLesson(LESSON.id, 3);
  const queue = Object.values(cards).map((card) => ({ card, vocab: vocab.find((v) => v.tr === card.ref) }));
  const player = createLessonPlayer({
    mount: document.createElement('div'), session, lesson: LESSON,
    plan: { reviewQueue: queue }, player: new Player(), vocabPool: vocab, todayKey: today,
  });
  assert.equal(player.blocks[0].items.length, 5);
});

/* ----------------------------------------- an answer goes where it came -- */

test('two quiz answers are filed against their own questions', async () => {
  const today = '2026-03-01';
  const session = await openSession();
  const lesson = {
    ...LESSON,
    quiz: [
      { type: 'choice', prompt: 'one?', options: ['right1', 'wrong1'], answer: 0 },
      { type: 'choice', prompt: 'two?', options: ['wrong2', 'right2'], answer: 1 },
    ],
  };
  await session.startLesson(lesson.id, 3, { reviewIds: [] });
  const mount = document.createElement('div');
  const player = createLessonPlayer({
    mount, session, lesson, plan: { reviewQueue: [] },
    player: new Player(), vocabPool: lesson.vocab, todayKey: today,
  });

  // Walk forward to the quiz block, which is the last one.
  const quizBlock = player.blocks.length - 1;
  for (let i = 0; i < 60 && player.cursor.blockIndex < quizBlock; i++) {
    const next = advanceButton(mount);
    if (!next) break;
    next.click();
    await tickOnce();
  }
  assert.equal(player.cursor.blockIndex, quizBlock, 'reached the quiz');

  // Answer question 1, move on, answer question 2.
  findButton(mount, 'right1').click();
  await tickOnce();
  advanceButton(mount)?.click();
  await tickOnce();
  findButton(mount, 'right2')?.click();
  await tickOnce();

  const filed = session.state.lessonInProgress.answers.filter((a) => a.blockIndex === quizBlock);
  assert.equal(filed.length, 2, 'both answers kept');
  assert.deepEqual(filed.map((a) => a.itemIndex).sort(), [0, 1],
    'one against each question, not both against the second');
  assert.ok(filed.every((a) => a.correct), 'and both recorded as right');
});

/* ------------------------------------------------ finishing happens once -- */

test('tapping the last Continue twice completes the lesson once', async () => {
  const today = '2026-03-01';
  const session = await openSession();
  const lesson = { ...LESSON, quiz: [{ type: 'choice', prompt: 'q', options: ['a', 'b'], answer: 0 }] };
  await session.startLesson(lesson.id, 3, { reviewIds: [] });

  const mount = document.createElement('div');
  let finished = 0;
  const player = createLessonPlayer({
    mount, session, lesson, plan: { reviewQueue: [] },
    player: new Player(), vocabPool: lesson.vocab, todayKey: today,
    onFinish: () => { finished += 1; },
  });

  // Walk to the last item of the last block.
  for (let i = 0; i < 60; i++) {
    const last = player.cursor.blockIndex === player.blocks.length - 1
      && player.cursor.itemIndex === player.blocks[player.blocks.length - 1].items.length - 1;
    if (last) break;
    const btn = findButton(mount, 'a') || advanceButton(mount);
    if (!btn) break;
    btn.click();
    await tickOnce();
  }

  // The test is worthless if it never reaches the end, so say so out loud.
  assert.equal(player.cursor.blockIndex, player.blocks.length - 1, 'reached the last block');
  const lastBlock = player.blocks[player.blocks.length - 1];
  assert.equal(player.cursor.itemIndex, lastBlock.items.length - 1, 'on its last item');

  // Answer it, so the Continue that appears is the one that ends the lesson.
  findButton(mount, 'a')?.click();
  await tickOnce();

  const before = session.state.sessionLog.length;
  const done = advanceButton(mount);
  assert.ok(done, 'there is a button to finish with');

  // A double tap: both handlers fire before either await settles.
  done.click();
  done.click();
  await tickOnce();
  await tickOnce();
  await tickOnce();

  // onFinish fires when he leaves the "done" screen, so completion is read
  // from the state, not from the callback.
  assert.equal(session.state.lessonInProgress, null, 'the lesson did finish');
  assert.ok(session.state.completedDays.includes(3));
  void finished;
  const logged = session.state.sessionLog.length - before;
  assert.equal(logged, 1, `the day is logged once, got ${logged}`);
  assert.equal(session.state.completedDays.filter((d) => d === 3).length, 1,
    'and appears once in completedDays');
});

/* ------------------------------------- a unit test counts as the day's -- */

test('a Day 7 unit test counts towards the one-lesson-a-day gate', () => {
  const log = [{ on: '2026-03-01', day: 7, kind: 'unit-test', score: 0.9 }];
  assert.equal(lessonsCompletedOn('2026-03-01', log), 1,
    'otherwise Day 8 could be started the same afternoon');
});

test('and the gate actually closes after one', () => {
  let s = completeLesson({
    currentDay: 7, completedDays: [1, 2, 3, 4, 5, 6], sessionLog: [], sessionDates: [],
    srsCards: {}, testResults: [], settings: { extraLessonPerDay: false },
  }, 7, '2026-03-01', { score: 0.9, kind: 'unit-test' });
  const gate = canStartNewLesson(s, '2026-03-01');
  assert.equal(gate.ok, false, 'the unit test was today\u2019s lesson');
  assert.equal(gate.reason, 'daily-limit');
});

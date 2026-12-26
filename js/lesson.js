/**
 * The lesson player: walks the seven blocks of CLAUDE.md §6, saves after every
 * single answer (§2), tracks real time spent, and closes the lesson out by
 * updating the SRS deck and the day counter.
 *
 * It owns no state of its own that matters — everything that must survive a
 * mid-lesson close lives in session.state.lessonInProgress.
 */

import { el, clear, button, scrollTop, pct, explainParts } from './ui.js';
import { renderExercise } from './exercise.js';
import { blocksForLesson, blocksForTest, blocksForComeback, countItems, normalizeCursor, vocabCardId } from './blocks/items.js';
import { newCard, review as reviewCard, registerFailure, GRADE } from './srs.js';
import { completeLesson, completeNonLesson, unitOfDay } from './progress.js';
import { dayKey, now } from './clock.js';
import { T } from './strings.js';
import { lineAudio, speechText } from './audiokey.js';

export function createLessonPlayer(opts) {
  const { mount, session, lesson, plan, player, onFinish, vocabPool = [] } = opts;
  const isTest = lesson.kind === 'unit-test';
  // A comeback is a study-only session: no score, no day completed, nothing
  // added to the streak. It is the reminder that runs before a revision check
  // (§7), so finishing it must not look like finishing a lesson.
  const isComeback = lesson.kind === 'comeback';
  const todayKey = opts.todayKey || dayKey();

  const lip = session.state.lessonInProgress;
  const resuming = Boolean(lip && lip.id === lesson.id);

  /**
   * The warm-up list, as it was when this lesson was first opened.
   *
   * Block 0 is built from the cards due today. Grading a card pushes it out of
   * the due set, so on reopening, the list was shorter and the saved cursor
   * ("item 3") pointed past the cards that had not been seen yet: grade two of
   * five, close, reopen, and you were shown card five with three and four
   * never reviewed. §2.2 asks for the exact exercise back, which is only
   * possible if the list underneath is the same one. The ids are stored when
   * the lesson starts; cards graded since are rebuilt from state.
   */
  let reviewQueue = plan.reviewQueue || [];
  if (resuming && Array.isArray(lip.reviewIds)) {
    const stillDue = new Map(reviewQueue.map((entry) => [entry.card.id, entry]));
    const byTr = new Map(vocabPool.map((v) => [v.tr, v]));
    const saved = session.state.srsCards || {};
    reviewQueue = lip.reviewIds
      .map((id) => stillDue.get(id)
        || (saved[id] ? { card: saved[id], vocab: byTr.get(saved[id].ref) || null } : null))
      .filter(Boolean);
  }

  let blocks;
  if (isComeback) {
    blocks = blocksForComeback(lesson.lessons || [], {
      cards: session.state.srsCards || {},
      todayKey,
      maxItems: lesson.maxItems || 12,
      vocabPool,
    });
  } else if (isTest) {
    blocks = blocksForTest(lesson, { reviewQueue });
  } else {
    blocks = blocksForLesson(lesson, {
      reviewQueue,
      trim: Boolean(plan.trimLesson),
      vocabPool,
      comeback: plan.recap && plan.recap.lessonObjects
        ? { lessons: plan.recap.lessonObjects, cards: session.state.srsCards || {},
            todayKey, maxItems: plan.recap.maxItems || 10, vocabPool }
        : null,
    });
  }

  const total = countItems(blocks);
  let cursor = normalizeCursor(blocks, resuming ? lip.blockIndex : 0, resuming ? lip.itemIndex : 0);

  // Local SRS working copy; flushed to the session as cards change.
  let cards = { ...session.state.srsCards };
  let lastTick = now();

  const root = el('div', { class: 'player' });
  const head = el('header', { class: 'player-head' });
  const bar = el('div', { class: 'blockbar', role: 'progressbar' });
  const stage = el('main', { class: 'stage' });
  root.appendChild(head);
  root.appendChild(bar);
  root.appendChild(stage);
  clear(mount).appendChild(root);

  function answersSoFar() {
    const lp = session.state.lessonInProgress;
    return (lp && lp.id === lesson.id ? lp.answers : []) || [];
  }

  function answerAt(blockIndex, itemIndex) {
    return answersSoFar().find((a) => a.blockIndex === blockIndex && a.itemIndex === itemIndex) || null;
  }

  function doneCount() {
    let n = 0;
    for (let b = 0; b < cursor.blockIndex; b++) n += blocks[b].items.length;
    return n + cursor.itemIndex;
  }

  /** Bank the wall-clock time since the last interaction. */
  async function tick() {
    const ts = now();
    const delta = Math.min(ts - lastTick, 120000); // a long pause is not study time
    lastTick = ts;
    if (delta > 0) await session.addElapsed(delta);
  }

  function drawHead() {
    clear(head);
    const block = blocks[cursor.blockIndex];
    head.appendChild(
      el('div', { class: 'head-row' },
        el('button', { type: 'button', class: 'btn ghost small', onclick: () => leave() }, T.common.back),
        el('span', { class: 'head-title' }, T.lesson.dayTitle(lesson.day)),
        el('span', { class: 'head-count' }, `${Math.min(doneCount() + 1, total)}/${total}`)),
    );
    head.appendChild(el('h1', { class: 'lesson-title' }, lesson.title));
    if (block) {
      head.appendChild(
        el('p', { class: 'block-label' },
          `${block.title}`,
          // At A1 the title is already English, so the second label would only
          // repeat it. At A2 (§6) the title turns Turkish and this is the gloss.
          block.label === block.title ? null : el('span', { class: 'block-en' }, ` · ${block.label}`)),
      );
    }

    clear(bar);
    blocks.forEach((b, i) => {
      const state = i < cursor.blockIndex ? 'done' : i === cursor.blockIndex ? 'now' : 'todo';
      const seg = el('span', { class: `seg ${state}`, title: b.label, style: `flex:${Math.max(b.items.length, 1)}` });
      if (i === cursor.blockIndex && b.items.length) {
        seg.appendChild(el('span', { class: 'seg-fill', style: `width:${pct(cursor.itemIndex / b.items.length)}` }));
      }
      bar.appendChild(seg);
    });
  }

  async function advance() {
    const block = blocks[cursor.blockIndex];
    let next = { blockIndex: cursor.blockIndex, itemIndex: cursor.itemIndex + 1 };
    if (!block || next.itemIndex >= block.items.length) {
      next = normalizeCursor(blocks, cursor.blockIndex + 1, 0);
    }
    cursor = next;
    await tick();
    if (cursor.blockIndex >= blocks.length) {
      await finish();
      return;
    }
    await session.setCursor(cursor.blockIndex, cursor.itemIndex, total ? doneCount() / total : 0);
    draw();
  }

  /**
   * `at` is where the item was when it was drawn, not where the cursor is now.
   * Several item renderers call onAnswer() without awaiting it and then call
   * onNext(), so by the time this ran the cursor had already moved and the
   * answer was filed against the following item.
   */
  async function onAnswer(item, result, at) {
    await tick();
    await session.recordAnswer({
      blockIndex: at.blockIndex,
      itemIndex: at.itemIndex,
      itemId: item.id || null,
      given: result.given ?? null,
      correct: Boolean(result.correct),
      almost: Boolean(result.almost),
      graded: Boolean(item.graded),
    });
    // A wrong answer anywhere creates or resets a card (CLAUDE.md §6).
    if (!result.correct && item.ref) {
      const id = vocabPool.some((v) => v.tr === item.ref) ? vocabCardId(item.ref) : `q:${lesson.id}:${item.ref}`;
      cards = registerFailure(cards, id, todayKey, { kind: item.ref === 'grammar' ? 'grammar' : 'vocab', ref: item.ref });
      await session.setSrsCards(cards);
    }
  }

  function draw() {
    drawHead();
    clear(stage);
    const block = blocks[cursor.blockIndex];
    const item = block && block.items[cursor.itemIndex];
    if (!item) {
      finish();
      return;
    }
    const at = { blockIndex: cursor.blockIndex, itemIndex: cursor.itemIndex };
    const ctx = {
      player,
      showArabic: session.state.settings.showArabic,
      onNext: () => advance(),
      onAnswer: (result) => onAnswer(item, result, at),
    };
    const prior = answerAt(cursor.blockIndex, cursor.itemIndex);
    stage.appendChild(renderItem(item, ctx, { prior, cards, setCards: async (next) => { cards = next; await session.setSrsCards(cards); }, todayKey, lesson }));
    scrollTop();
  }

  function renderItem(item, ctx, extra) {
    switch (item.kind) {
      case 'srs': return renderSrsCard(item, ctx, extra);
      case 'vocab': return renderVocabCard(item, ctx);
      case 'grammar': return renderGrammar(item, ctx);
      case 'dialogue': return renderDialogue(item, ctx);
      case 'recap': return renderRecap(item, ctx);
      case 'speak': return renderSpeak(item, ctx);
      case 'exercise': return renderExercise(item.ex, ctx);
      default: return el('p', { class: 'warn' }, `Unknown item: ${item.kind}`);
    }
  }

  async function leave() {
    await tick();
    await session.flush();
    onFinish?.({ left: true });
  }

  // Finishing twice duplicates the day in the history, the heatmap and the
  // accuracy figures. Two taps on the last Continue did exactly that.
  let finishing = false;

  async function finish() {
    if (finishing) return;
    finishing = true;
    await tick();
    // A comeback banks its time and hands straight on to whatever comes next.
    // It completes no day and writes no score, so none of the lesson-finishing
    // work below applies to it.
    if (isComeback) {
      await session.flush();
      onFinish?.({ comeback: true });
      return;
    }
    const answers = answersSoFar();
    const graded = answers.filter((a) => a.graded);
    const score = graded.length ? graded.filter((a) => a.correct).length / graded.length : null;
    const minutes = Math.round(((session.state.lessonInProgress?.elapsedMs) || 0) / 60000);

    // New words become SRS cards, due tomorrow.
    for (const item of lesson.vocab || []) {
      const id = vocabCardId(item.tr);
      if (!cards[id]) cards[id] = newCard(id, { kind: 'vocab', ref: item.tr, on: todayKey });
    }
    await session.setSrsCards(cards);

    const testUnit = lesson.unit;
    const passMark = lesson.passMark || 0.75;
    const failedTags = isTest
      ? blocks[1].items
          .map((it, i) => ({ it, a: answerAt(1, i) }))
          .filter(({ a }) => a && !a.correct)
          .map(({ it }) => it.tag)
          .filter(Boolean)
      : [];

    await session.update((s) => {
      let next = completeLesson(s, lesson.day, todayKey, { score, kind: isTest ? 'unit-test' : 'lesson' });
      next = { ...next, lessonInProgress: null };
      if (isTest) {
        next = {
          ...next,
          testResults: [
            ...next.testResults,
            { on: todayKey, kind: 'unit-test', unit: testUnit, day: lesson.day,
              score, ratio: score, correct: graded.filter((a) => a.correct).length,
              total: graded.length, passed: score >= passMark, tags: failedTags },
          ],
        };
        if (score < passMark) {
          next = { ...next, remedial: { unit: testUnit, tags: Array.from(new Set(failedTags)), createdOn: todayKey } };
        }
      } else {
        const count = (next.popQuizCounter || 0) + 1;
        let at = next.popQuizAt;
        if (!at) at = 8 + Math.floor(Math.random() * 5); // §8: every 8-12 lessons
        next = { ...next, popQuizCounter: count, popQuizAt: at };
      }
      return next;
    });
    await session.flush();

    clear(stage);
    clear(bar);
    clear(head);
    stage.appendChild(renderDone({ lesson, score, minutes, isTest, passMark, onFinish }));
    scrollTop();
  }

  drawHead();
  draw();
  return {
    get cursor() { return cursor; },
    get blocks() { return blocks; },
    destroy() { clear(mount); },
  };
}

/* ----------------------------------------------------------- item renders -- */

/**
 * A speaker button. Returns null when the line has no recording and nothing a
 * voice should say — the alphabet table's "c = ج", for instance — so no dead
 * button is drawn.
 */
function audioButton(player, src, text, label = '🔊') {
  const path = src || lineAudio(text);
  // No recording AND nothing a voice should say: draw nothing at all.
  if (!path && (!text || speechText(text) === null)) return null;
  const b = button(label, {
    class: 'btn audio',
    'aria-label': T.lesson.listenLabel(text || ''),
    onclick: async () => {
      const how = await player?.play(path, text);
      if (how === 'no-turkish-voice' || how === 'none') {
        b.classList.add('silent');
        b.title = T.lesson.noAudioLine;
      }
    },
  });
  return b;
}

/** The speaker button for a dialogue line, in that line's own voice. */
function lineAudioButton(player, line, label = '🔊') {
  return audioButton(player, line.audio || lineAudio(line.tr, line.voice || 'f'), line.tr, label);
}

/** A due review card: show the Turkish, reveal, then self-grade (SM-2). */
function renderSrsCard(item, ctx, extra) {
  const v = item.vocab;
  const front = v ? v.tr : item.card.ref || item.card.id;
  const root = el('div', { class: 'card srs' });
  root.appendChild(el('p', { class: 'kicker' }, T.lesson.blockReview));
  root.appendChild(el('p', { class: 'big-tr' }, front, ' ', audioButton(ctx.player, v && v.audio, front)));
  const back = el('div', { class: 'srs-back hidden' });
  if (v) {
    back.appendChild(el('p', { class: 'gloss' }, v.en));
    if (ctx.showArabic && v.ar) back.appendChild(el('p', { class: 'ar', dir: 'rtl', lang: 'ar' }, v.ar));
    if (v.example) {
      back.appendChild(el('p', { class: 'example' }, v.example.tr, ' ', audioButton(ctx.player, null, v.example.tr)));
      back.appendChild(el('p', { class: 'example-en' }, v.example.en));
    }
  }
  root.appendChild(back);

  const grades = el('div', { class: 'row grades hidden' });
  const gradeButton = (label, grade, cls) =>
    button(label, {
      class: `btn grade ${cls}`,
      onclick: async () => {
        const updated = reviewCard(extra.cards[item.card.id] || item.card, grade, extra.todayKey);
        const next = { ...extra.cards, [item.card.id]: updated };
        await extra.setCards(next);
        ctx.onAnswer?.({ correct: grade >= 3, almost: grade === 3, given: label, grade });
        ctx.onNext?.();
      },
    });
  grades.appendChild(gradeButton(T.lesson.gradeAgain, GRADE.AGAIN, 'again'));
  grades.appendChild(gradeButton(T.lesson.gradeHard, GRADE.HARD, 'hard'));
  grades.appendChild(gradeButton(T.lesson.gradeGood, GRADE.GOOD, 'good'));
  grades.appendChild(gradeButton(T.lesson.gradeEasy, GRADE.EASY, 'easy'));
  root.appendChild(grades);

  const reveal = button(T.common.show, {
    class: 'btn primary',
    onclick: () => {
      back.classList.remove('hidden');
      grades.classList.remove('hidden');
      reveal.remove();
    },
  });
  root.appendChild(reveal);
  return root;
}

/** A new word: audio first, then meaning, then the Arabic bridge (§6). */
function renderVocabCard(item, ctx) {
  const v = item.vocab;
  const root = el('div', { class: 'card vocab' });
  root.appendChild(el('p', { class: 'kicker' }, T.lesson.blockNewWord));
  root.appendChild(el('p', { class: 'big-tr' }, v.tr, ' ', audioButton(ctx.player, v.audio, v.tr)));
  if (v.ipa) root.appendChild(el('p', { class: 'ipa' }, v.ipa));
  root.appendChild(el('p', { class: 'gloss' }, v.en));
  if (ctx.showArabic && v.ar) root.appendChild(el('p', { class: 'ar', dir: 'rtl', lang: 'ar' }, v.ar));

  if (v.arabicOrigin && v.arabicCognate) {
    root.appendChild(
      el('div', { class: 'bridge' },
        el('span', { class: 'badge ar-badge' }, T.lesson.arabic),
        el('span', null, ` ${v.tr} ← `),
        el('span', { dir: 'rtl', lang: 'ar' }, v.arabicCognate)),
    );
  }
  if (v.falseFriend) {
    root.appendChild(el('div', { class: 'bridge warn-bridge' }, el('span', { class: 'badge ff-badge' }, 'Dikkat'), el('span', null, ' false friend')));
  }
  if (v.note) root.appendChild(el('p', { class: 'note' }, v.note));
  if (v.example) {
    root.appendChild(
      el('div', { class: 'example-box' },
        el('p', { class: 'example' }, v.example.tr, ' ', audioButton(ctx.player, null, v.example.tr)),
        el('p', { class: 'example-en' }, v.example.en)),
    );
  }
  root.appendChild(button(T.common.continue, { class: 'btn primary', onclick: () => ctx.onNext?.() }));
  return root;
}

function renderGrammar(item, ctx) {
  const g = item.grammar || {};
  const root = el('div', { class: 'card grammar' });
  root.appendChild(el('p', { class: 'kicker' }, T.lesson.grammarKicker));
  root.appendChild(el('h2', null, g.point || ''));
  for (const part of explainParts(g.explain)) {
    root.appendChild(el('pre', {
      class: part.kind === 'table' ? 'explain explain-table' : 'explain',
    }, part.text));
  }
  for (const ex of g.examples || []) {
    root.appendChild(
      el('div', { class: 'example-box' },
        el('p', { class: 'example' }, ex.tr, ' ', audioButton(ctx.player, null, ex.tr)),
        el('p', { class: 'example-en' }, ex.en),
        ex.note ? el('p', { class: 'note' }, ex.note) : null),
    );
  }
  root.appendChild(button(T.common.gotIt, { class: 'btn primary', onclick: () => ctx.onNext?.() }));
  return root;
}

/** Listening: audio only on the first pass, transcript on the second (§6). */
function renderDialogue(item, ctx) {
  const d = item.dialogue;
  const root = el('div', { class: 'card dialogue' });
  root.appendChild(el('p', { class: 'kicker' }, item.showTranscript ? T.lesson.transcriptKicker : T.lesson.listeningKicker));
  root.appendChild(el('h2', null, d.title || ''));
  if (d.setting) root.appendChild(el('p', { class: 'setting' }, d.setting));

  if (!item.showTranscript) {
    root.appendChild(
      button(T.lesson.blockDialogue, {
        class: 'btn primary big',
        onclick: async () => {
          for (const line of d.lines) {
            // Sequential on purpose: two voices taking turns, not a chorus.
            // eslint-disable-next-line no-await-in-loop
            await ctx.player?.play(line.audio || lineAudio(line.tr, line.voice || 'f'), line.tr);
          }
        },
      }),
    );
    root.appendChild(el('p', { class: 'hint' }, T.lesson.dialogueHint));
  } else {
    const list = el('div', { class: 'transcript' });
    for (const line of d.lines) {
      list.appendChild(
        el('div', { class: `line ${line.voice === 'f' ? 'v-f' : 'v-m'}` },
          el('p', { class: 'speaker', lang: 'tr' }, line.speaker),
          el('p', { class: 'tr', lang: 'tr' }, line.tr, ' ', lineAudioButton(ctx.player, line)),
          el('p', { class: 'en' }, line.en)),
      );
    }
    root.appendChild(list);
  }
  root.appendChild(button(T.common.continue, { class: 'btn primary', onclick: () => ctx.onNext?.() }));
  return root;
}

/** The Day 7 / Day 14 recap screen. */
function renderRecap(item, ctx) {
  const r = item.review;
  const root = el('div', { class: 'card recap' });
  root.appendChild(el('p', { class: 'kicker' }, T.lesson.unitRecap));
  if (r.instruction) root.appendChild(el('p', { class: 'hint' }, r.instruction));
  for (const g of r.grammarRecap || []) {
    root.appendChild(el('div', { class: 'recap-row' }, el('p', { class: 'recap-point' }, g.point), el('p', { class: 'recap-detail' }, g.detail)));
  }
  if (r.cards && r.cards.length) {
    const chips = el('div', { class: 'chips' });
    for (const word of r.cards) {
      chips.appendChild(button(word, { class: 'btn chip', onclick: () => ctx.player?.play(lineAudio(word), word) }));
    }
    root.appendChild(el('p', { class: 'hint' }, T.lesson.readAloud));
    root.appendChild(chips);
  }
  root.appendChild(button(T.lesson.startTest, { class: 'btn primary', onclick: () => ctx.onNext?.() }));
  return root;
}

/** Shadowing: play, repeat aloud, self-rate (§6 block 6). */
function renderSpeak(item, ctx) {
  const root = el('div', { class: 'card speak' });
  root.appendChild(el('p', { class: 'kicker' }, T.lesson.shadowing));
  if (item.instruction) root.appendChild(el('p', { class: 'hint' }, item.instruction));
  root.appendChild(el('p', { class: 'big-tr' }, item.line.tr));
  root.appendChild(el('p', { class: 'example-en' }, item.line.en));
  root.appendChild(
    el('div', { class: 'row' },
      button(T.common.listen, {
        class: 'btn primary',
        onclick: () => ctx.player?.play(item.line.audio || lineAudio(item.line.tr), item.line.tr),
      }),
      button('🐢 0.75×', {
        class: 'btn ghost',
        onclick: async () => {
          const was = ctx.player?.speed ?? 1;
          ctx.player?.setSpeed(0.75);
          await ctx.player?.play(item.line.audio || lineAudio(item.line.tr), item.line.tr);
          ctx.player?.setSpeed(was);
        },
      })),
  );
  root.appendChild(el('p', { class: 'hint' }, T.lesson.shadowHint));
  const rate = (label, score) =>
    button(label, {
      class: 'btn option',
      onclick: () => {
        ctx.onAnswer?.({ correct: score > 0, almost: score === 0.5, given: label, score });
        ctx.onNext?.();
      },
    });
  root.appendChild(el('div', { class: 'row' }, rate(T.lesson.rateGood, 1), rate(T.lesson.rateOkay, 0.5), rate(T.lesson.rateAgain, 0)));
  return root;
}

function renderDone({ lesson, score, minutes, isTest, passMark, onFinish }) {
  const passed = score === null || score >= passMark;
  const root = el('div', { class: 'card done' });
  root.appendChild(el('h2', null, isTest ? T.lesson.unitTestDone : T.lesson.dayDone(lesson.day)));
  if (score !== null) {
    root.appendChild(el('p', { class: 'score' }, T.lesson.score(pct(score))));
  }
  root.appendChild(el('p', { class: 'minutes' }, T.lesson.timeSpent(minutes || '<1')));
  if (isTest && !passed) {
    root.appendChild(
      el('p', { class: 'warn' },
        `Below the ${pct(passMark)} pass mark. The app has queued a remedial review of your weakest items before the next unit.`),
    );
  }
  root.appendChild(el('p', { class: 'next' }, T.lesson.seeYouTomorrow(lesson.day + 1)));
  root.appendChild(button(T.common.home, { class: 'btn primary', onclick: () => onFinish?.({ completed: true, score }) }));
  return root;
}

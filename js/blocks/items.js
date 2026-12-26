/**
 * Builds the flat item list a lesson walks through: the seven blocks of
 * CLAUDE.md §6 flattened into one addressable sequence, so a cursor of
 * (blockIndex, itemIndex) resumes at the exact exercise.
 *
 * Nothing here touches the DOM — it is all data, which makes the block sizes
 * and the trimming rules testable.
 */

import { shuffled } from '../ui.js';
import { T } from '../strings.js';

export const BLOCKS = [
  { id: 'review', title: T.blocks.review, label: 'Warm-up review', minutes: 5 },
  { id: 'vocab', title: T.blocks.newWords, label: 'New words', minutes: 4 },
  { id: 'grammar', title: T.blocks.grammar, label: 'Grammar bite', minutes: 3 },
  { id: 'listening', title: T.blocks.listening, label: 'Listening', minutes: 3 },
  { id: 'practice', title: T.blocks.practice, label: 'Practice', minutes: 3 },
  { id: 'speak', title: T.blocks.speaking, label: 'Speak', minutes: 2 },
  { id: 'quiz', title: T.blocks.quiz, label: 'Exit quiz', minutes: 2 },
];

export const TEST_BLOCKS = [
  { id: 'recap', title: T.blocks.recap, label: 'Unit recap', minutes: 5 },
  { id: 'test', title: T.blocks.unitTest, label: 'Unit test', minutes: 13 },
];

export function cardId(kind, ref) {
  return `${kind}:${ref}`;
}

export function vocabCardId(tr) {
  return cardId('v', tr);
}

/**
 * A distractor set for a vocab recall question: three other English glosses
 * from the same or nearby lessons, so the choice is not trivially guessable.
 */
function distractors(item, pool, count = 2) {
  const others = pool.filter((v) => v.tr !== item.tr && v.en !== item.en);
  return shuffled(others).slice(0, count);
}

/**
 * blocksForLesson(lesson, opts) -> [{ ...block, items: [...] }]
 *
 * opts:
 *   reviewQueue  SRS cards selected for today, each with its vocab resolved
 *   trim         true when the gap band says to shorten today's lesson
 *   vocabPool    vocab from this and earlier lessons, for distractors
 */
export function blocksForLesson(lesson, opts = {}) {
  const { reviewQueue = [], trim = false, vocabPool = [] } = opts;
  const pool = vocabPool.length ? vocabPool : lesson.vocab || [];

  const review = {
    ...BLOCKS[0],
    items: reviewQueue.map((entry) => ({ kind: 'srs', card: entry.card, vocab: entry.vocab })),
  };

  const vocabItems = [];
  for (const item of lesson.vocab || []) {
    vocabItems.push({ kind: 'vocab', vocab: item, id: vocabCardId(item.tr) });
  }
  // One mini-recall per three new words keeps the block near its 4 minutes.
  const recallFor = (lesson.vocab || []).filter((_, i) => i % 3 === 2);
  for (const item of recallFor) {
    const wrong = distractors(item, pool, 2);
    const options = shuffled([item, ...wrong]).map((v) => v.en);
    vocabItems.push({
      kind: 'exercise',
      id: `recall:${item.tr}`,
      ref: item.tr,
      ex: {
        type: 'choice',
        prompt: T.exercise.whatDoesItMean(item.tr),
        options,
        answer: options.indexOf(item.en),
        explain: item.note || null,
      },
    });
  }
  const vocab = { ...BLOCKS[1], items: vocabItems };

  const grammarItems = [{ kind: 'grammar', grammar: lesson.grammar }];
  if (lesson.grammar && lesson.grammar.spotThePattern) {
    const stp = lesson.grammar.spotThePattern;
    grammarItems.push({
      kind: 'exercise',
      id: `stp:${lesson.id}`,
      ref: 'grammar',
      ex: {
        type: 'choice',
        prompt: stp.prompt,
        options: stp.options,
        answer: stp.answer,
        explain: stp.explain,
        keepOrder: true,
      },
    });
  }
  const grammar = { ...BLOCKS[2], items: grammarItems };

  const listenItems = [];
  if (lesson.dialogue) {
    listenItems.push({ kind: 'dialogue', dialogue: lesson.dialogue, showTranscript: false });
    (lesson.dialogue.questions || []).forEach((q, i) => {
      listenItems.push({
        kind: 'exercise',
        id: `dq:${lesson.id}:${i}`,
        ref: 'dialogue',
        ex: { type: 'choice', prompt: q.prompt, options: q.options, answer: q.answer, explain: q.explain || null, keepOrder: true },
      });
    });
    listenItems.push({ kind: 'dialogue', dialogue: lesson.dialogue, showTranscript: true });
  }
  const listening = { ...BLOCKS[3], items: listenItems };

  let exercises = (lesson.exercises || []).map((ex, i) => ({
    kind: 'exercise',
    id: `ex:${lesson.id}:${i}`,
    ref: ex.ref || null,
    ex,
  }));
  // §7: a trimmed lesson keeps the total under 20 minutes by halving practice.
  if (trim) exercises = exercises.filter((_, i) => i % 2 === 0);
  const practice = { ...BLOCKS[4], items: exercises };

  const speakLines = (lesson.speak && lesson.speak.lines) || [];
  const speak = {
    ...BLOCKS[5],
    items: (trim ? speakLines.slice(0, 2) : speakLines).map((line, i) => ({
      kind: 'speak',
      id: `sp:${lesson.id}:${i}`,
      line,
      instruction: lesson.speak && lesson.speak.instruction,
    })),
  };

  const quiz = {
    ...BLOCKS[6],
    graded: true,
    items: (lesson.quiz || []).map((q, i) => ({
      kind: 'exercise',
      id: `qz:${lesson.id}:${i}`,
      ref: q.ref || null,
      graded: true,
      ex: q,
    })),
  };

  return [review, vocab, grammar, listening, practice, speak, quiz];
}

/** Day 7 / Day 14: a recap screen then the 20-question unit test. */
export function blocksForTest(lesson, opts = {}) {
  const { reviewQueue = [] } = opts;
  const recapItems = [];
  if (lesson.review) {
    recapItems.push({ kind: 'recap', review: lesson.review });
  }
  for (const entry of reviewQueue) {
    recapItems.push({ kind: 'srs', card: entry.card, vocab: entry.vocab });
  }
  const recap = { ...TEST_BLOCKS[0], items: recapItems };
  const test = {
    ...TEST_BLOCKS[1],
    graded: true,
    items: (lesson.test || []).map((q, i) => ({
      kind: 'exercise',
      id: `test:${lesson.id}:${i}`,
      ref: q.ref || null,
      tag: q.tag || null,
      unit: q.unit || lesson.unit,
      graded: true,
      ex: q,
    })),
  };
  return [recap, test];
}

/** Total items, used for the progress bar and for the resume cursor bounds. */
export function countItems(blocks) {
  return blocks.reduce((n, b) => n + b.items.length, 0);
}

/** The first (blockIndex, itemIndex) that has an item, from a given cursor. */
export function normalizeCursor(blocks, blockIndex, itemIndex) {
  let bi = Math.max(0, Math.min(blockIndex || 0, blocks.length));
  let ii = Math.max(0, itemIndex || 0);
  while (bi < blocks.length && ii >= blocks[bi].items.length) {
    bi += 1;
    ii = 0;
  }
  return { blockIndex: bi, itemIndex: ii };
}

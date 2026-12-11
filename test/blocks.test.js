/**
 * The seven-block lesson shape of CLAUDE.md §6, and the cursor that makes
 * "resumes at the exact exercise" work.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BLOCKS, TEST_BLOCKS, blocksForLesson, blocksForTest,
  countItems, normalizeCursor, vocabCardId,
} from '../js/blocks/items.js';

const day1 = JSON.parse(readFileSync(new URL('../content/a1/unit-01/day-01.json', import.meta.url), 'utf8'));
const day7 = JSON.parse(readFileSync(new URL('../content/a1/unit-01/day-07.json', import.meta.url), 'utf8'));

test('the blocks are the seven of §6, in order', () => {
  assert.deepEqual(BLOCKS.map((b) => b.id),
    ['review', 'vocab', 'grammar', 'listening', 'practice', 'speak', 'quiz']);
  const minutes = BLOCKS.reduce((n, b) => n + b.minutes, 0);
  assert.ok(minutes >= 15 && minutes <= 22, `budget was ${minutes} min`);
});

test('a lesson builds all seven blocks with items in each', () => {
  const blocks = blocksForLesson(day1, { reviewQueue: [], vocabPool: day1.vocab });
  assert.equal(blocks.length, 7);
  assert.equal(blocks[1].items.length > day1.vocab.length, true, 'words plus mini-recalls');
  assert.ok(blocks[2].items.length >= 2, 'the grammar point and its spot-the-pattern');
  assert.ok(blocks[3].items.length >= 2, 'the dialogue, its questions and the transcript');
  assert.equal(blocks[4].items.length, day1.exercises.length);
  assert.equal(blocks[5].items.length, day1.speak.lines.length);
  assert.equal(blocks[6].items.length, day1.quiz.length);
});

test('only the exit quiz is graded', () => {
  const blocks = blocksForLesson(day1, { vocabPool: day1.vocab });
  assert.equal(blocks[6].graded, true);
  for (const b of blocks.slice(0, 6)) assert.notEqual(b.graded, true);
  assert.ok(blocks[6].items.every((i) => i.graded));
});

test('the listening block hides the transcript until after the questions', () => {
  const blocks = blocksForLesson(day1, { vocabPool: day1.vocab });
  const items = blocks[3].items;
  assert.equal(items[0].showTranscript, false);
  assert.equal(items[items.length - 1].showTranscript, true);
  const firstTranscript = items.findIndex((i) => i.showTranscript);
  const lastQuestion = items.map((i) => i.kind).lastIndexOf('exercise');
  assert.ok(firstTranscript > lastQuestion, 'transcript comes after every question');
});

test('a trimmed lesson is shorter but still has every block', () => {
  const full = blocksForLesson(day1, { vocabPool: day1.vocab });
  const trim = blocksForLesson(day1, { vocabPool: day1.vocab, trim: true });
  assert.equal(trim.length, 7);
  assert.ok(countItems(trim) < countItems(full));
  assert.equal(trim[1].items.length, full[1].items.length, 'new words are never cut');
  assert.equal(trim[6].items.length, full[6].items.length, 'nor is the exit quiz');
  assert.ok(trim[4].items.length < full[4].items.length, 'practice is halved');
});

test('the review block is exactly the cards handed to it', () => {
  const queue = [
    { card: { id: 'v:ev', ref: 'ev' }, vocab: { tr: 'ev', en: 'house' } },
    { card: { id: 'v:su', ref: 'su' }, vocab: { tr: 'su', en: 'water' } },
  ];
  const blocks = blocksForLesson(day1, { reviewQueue: queue, vocabPool: day1.vocab });
  assert.equal(blocks[0].items.length, 2);
  assert.equal(blocks[0].items[0].kind, 'srs');
  assert.equal(blocks[0].items[0].card.id, 'v:ev');
});

test('a mini-recall never offers the right answer twice', () => {
  const blocks = blocksForLesson(day1, { vocabPool: day1.vocab });
  const recalls = blocks[1].items.filter((i) => i.kind === 'exercise');
  assert.ok(recalls.length > 0);
  for (const r of recalls) {
    assert.equal(new Set(r.ex.options).size, r.ex.options.length, 'options are distinct');
    assert.ok(r.ex.answer >= 0, 'the right answer is in the list');
    assert.equal(r.ex.options[r.ex.answer], day1.vocab.find((v) => v.tr === r.ref).en);
  }
});

test('a unit-test day builds a recap then the 20-question test', () => {
  const blocks = blocksForTest(day7, { reviewQueue: [] });
  assert.equal(blocks.length, 2);
  assert.deepEqual(blocks.map((b) => b.id), TEST_BLOCKS.map((b) => b.id));
  assert.equal(blocks[0].items[0].kind, 'recap');
  assert.equal(blocks[1].items.length, 20);
  assert.equal(blocks[1].graded, true);
  assert.ok(blocks[1].items.every((i) => i.unit === 1));
});

test('countItems totals every block', () => {
  const blocks = blocksForLesson(day1, { vocabPool: day1.vocab });
  assert.equal(countItems(blocks), blocks.reduce((n, b) => n + b.items.length, 0));
});

test('the cursor skips empty blocks instead of showing a blank screen', () => {
  // With no cards due, the review block is empty and must be stepped over.
  const blocks = blocksForLesson(day1, { reviewQueue: [], vocabPool: day1.vocab });
  assert.equal(blocks[0].items.length, 0);
  const c = normalizeCursor(blocks, 0, 0);
  assert.equal(c.blockIndex, 1);
  assert.equal(c.itemIndex, 0);
});

test('a cursor past the end of a block rolls into the next one', () => {
  const blocks = blocksForLesson(day1, { vocabPool: day1.vocab });
  const last = blocks[1].items.length;
  const c = normalizeCursor(blocks, 1, last);
  assert.equal(c.blockIndex, 2);
  assert.equal(c.itemIndex, 0);
});

test('a cursor past the whole lesson lands one past the last block', () => {
  const blocks = blocksForLesson(day1, { vocabPool: day1.vocab });
  const c = normalizeCursor(blocks, 99, 99);
  assert.equal(c.blockIndex, blocks.length);
});

test('a negative or missing cursor is treated as the start', () => {
  const blocks = blocksForLesson(day1, { vocabPool: day1.vocab });
  assert.deepEqual(normalizeCursor(blocks, -3, -3), normalizeCursor(blocks, 0, 0));
  assert.deepEqual(normalizeCursor(blocks, undefined, undefined), normalizeCursor(blocks, 0, 0));
});

test('card ids are stable, so a word keeps its schedule across lessons', () => {
  assert.equal(vocabCardId('kitap'), 'v:kitap');
  assert.equal(vocabCardId('hoş geldiniz'), 'v:hoş geldiniz');
});

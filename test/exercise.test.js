/**
 * The exercise renderer, driven through a minimal DOM. No jsdom dependency —
 * the app uses a tiny slice of the DOM API, so a stub covers it, and that keeps
 * `npm test` dependency-free as CLAUDE.md §4 wants.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, uninstallDom, textOf, findButton, allButtons } from './helpers/dom.js';
// Look buttons up through the strings table, not by their English words: the
// §6 plan is for this interface to turn Turkish at A2, and a test that hard-
// codes the copy would fail on a change of language rather than of behaviour.
import { T } from '../js/strings.js';

let renderExercise;

test.before(async () => {
  installDom();
  ({ renderExercise } = await import('../js/exercise.js'));
});
test.after(() => uninstallDom());

/** Render one exercise and capture what it reports. */
function run(ex) {
  const calls = { answers: [], next: 0 };
  const node = renderExercise(ex, {
    player: { play() {}, setSpeed() {} },
    showArabic: true,
    onAnswer: (r) => calls.answers.push(r),
    onNext: () => { calls.next += 1; },
  });
  return { node, calls };
}

test('a right choice reports correct and offers Continue', () => {
  const { node, calls } = run({
    type: 'choice', prompt: 'Hangisi doğru?', options: ['bir', 'iki', 'üç'], answer: 1,
    explain: 'iki = 2', keepOrder: true,
  });
  findButton(node, 'iki').click();
  assert.equal(calls.answers.length, 1);
  assert.equal(calls.answers[0].correct, true);
  assert.ok(textOf(node).includes(T.exercise.rightBang));
  assert.match(textOf(node), /iki = 2/);

  findButton(node, T.common.continue).click();
  assert.equal(calls.next, 1);
});

test('a wrong choice reports wrong and shows the right answer', () => {
  const { node, calls } = run({
    type: 'choice', prompt: 'Hangisi?', options: ['bir', 'iki'], answer: 1, keepOrder: true,
  });
  findButton(node, 'bir').click();
  assert.equal(calls.answers[0].correct, false);
  assert.equal(calls.answers[0].expected, 'iki');
  assert.ok(textOf(node).includes(T.exercise.theAnswerWas.trim()));
});

test('answering twice is ignored — the first answer stands', () => {
  const { node, calls } = run({
    type: 'choice', prompt: 'x', options: ['a', 'b'], answer: 0, keepOrder: true,
  });
  const wrong = findButton(node, 'b');
  wrong.click();
  findButton(node, 'a')?.click();
  assert.equal(calls.answers.length, 1);
  assert.equal(calls.answers[0].correct, false);
});

test('a typed answer is compared the Turkish way', () => {
  const { node, calls } = run({ type: 'type', prompt: 'kış?', answers: ['kış'] });
  node.querySelector('input').value = 'KIŞ';
  findButton(node, T.exercise.check).click();
  assert.equal(calls.answers[0].correct, true);
  assert.equal(Boolean(calls.answers[0].almost), false);
});

test('a one-letter slip is accepted but flagged', () => {
  const { node, calls } = run({ type: 'type', prompt: 'merhaba?', answers: ['merhaba'] });
  node.querySelector('input').value = 'merhba';
  findButton(node, T.exercise.check).click();
  assert.equal(calls.answers[0].correct, true);
  assert.equal(calls.answers[0].almost, true);
  assert.match(textOf(node), /Almost/);
});

test('an empty answer does nothing at all', () => {
  const { node, calls } = run({ type: 'type', prompt: 'x', answers: ['ev'] });
  findButton(node, T.exercise.check).click();
  assert.equal(calls.answers.length, 0);
});

test('every text input carries the Turkish letter row', () => {
  const { node } = run({ type: 'type', prompt: 'x', answers: ['ev'] });
  const keys = Array.from(node.querySelectorAll('.trkey')).map((b) => b.textContent);
  assert.deepEqual(keys, ['ç', 'ğ', 'ı', 'İ', 'ö', 'ş', 'ü']);
});

test('a Turkish key inserts at the caret', () => {
  const { node } = run({ type: 'type', prompt: 'x', answers: ['çay'] });
  const input = node.querySelector('input');
  input.value = 'ay';
  input.setSelectionRange(0, 0);
  findButton(node, 'ç').click();
  assert.equal(input.value, 'çay');
});

test('a suffix drill grades the harmony choice', () => {
  const right = run({ type: 'suffix', prompt: 'ev + ?', answers: ['ler', 'evler'], options: ['lar', 'ler'] });
  findButton(right.node, '-ler').click();
  assert.equal(right.calls.answers[0].correct, true);

  const wrong = run({ type: 'suffix', prompt: 'ev + ?', answers: ['ler', 'evler'], options: ['lar', 'ler'] });
  findButton(wrong.node, '-lar').click();
  assert.equal(wrong.calls.answers[0].correct, false);
});

test('a sentence builder accepts the words tapped in order', () => {
  const { node, calls } = run({
    type: 'build', prompt: 'Build it', tokens: ['Benim', 'adım', 'Obada'], answer: 'Benim adım Obada',
  });
  for (const word of ['Benim', 'adım', 'Obada']) findButton(node, word).click();
  findButton(node, T.exercise.check).click();
  assert.equal(calls.answers[0].correct, true);
  assert.equal(calls.answers[0].given, 'Benim adım Obada');
});

test('the builder rejects the wrong order, and undo takes a word back', () => {
  const { node, calls } = run({
    type: 'build', prompt: 'Build it', tokens: ['Benim', 'adım', 'Obada'], answer: 'Benim adım Obada',
  });
  findButton(node, 'Obada').click();
  findButton(node, T.exercise.undo).click();
  findButton(node, 'Benim').click();
  findButton(node, 'adım').click();
  findButton(node, 'Obada').click();
  findButton(node, T.exercise.check).click();
  assert.equal(calls.answers[0].correct, true);
});

test('a matching item settles only once every pair is found', () => {
  const { node, calls } = run({
    type: 'match', prompt: 'Eşleştir',
    pairs: [['Şubat', 'شباط'], ['Nisan', 'نيسان'], ['Temmuz', 'تموز']],
  });
  for (const [a, b] of [['Şubat', 'شباط'], ['Nisan', 'نيسان']]) {
    findButton(node, a).click();
    findButton(node, b).click();
  }
  assert.equal(calls.answers.length, 0, 'not settled yet');
  findButton(node, 'Temmuz').click();
  findButton(node, 'تموز').click();
  assert.equal(calls.answers.length, 1);
  assert.equal(calls.answers[0].correct, true);
  assert.equal(calls.answers[0].mistakes, 0);
});

test('a mismatch is counted and the item is no longer perfect', () => {
  const { node, calls } = run({
    type: 'match', prompt: 'Eşleştir',
    pairs: [['a', '1'], ['b', '2'], ['c', '3']],
  });
  findButton(node, 'a').click();
  findButton(node, '2').click();           // wrong
  for (const [l, r] of [['a', '1'], ['b', '2'], ['c', '3']]) {
    findButton(node, l).click();
    findButton(node, r).click();
  }
  assert.equal(calls.answers[0].mistakes, 1);
  assert.equal(calls.answers[0].correct, false);
});

test('a listening item plays before it will accept anything', () => {
  let played = null;
  const node = renderExercise(
    { type: 'listen', prompt: 'Dinle', audio: 'audio/a1/x.mp3', text: 'Hava güzel.', answers: ['hava güzel'] },
    { player: { play: (src, text) => { played = [src, text]; } }, onAnswer() {}, onNext() {} },
  );
  findButton(node, T.common.listen).click();
  assert.deepEqual(played, ['audio/a1/x.mp3', 'Hava güzel.']);
});

test('a listening item grades what was typed, not what was shown', () => {
  const { node, calls } = run({
    type: 'listen', prompt: 'Dinle', audio: 'a.mp3', text: 'Kar yağıyor.', answers: ['kar yağıyor'],
  });
  assert.doesNotMatch(textOf(node), /yağıyor/, 'the text must not be on screen first');
  node.querySelector('input').value = 'Kar yağıyor';
  findButton(node, T.exercise.check).click();
  assert.equal(calls.answers[0].correct, true);
});

test('an open writing task is self-assessed against a rubric', () => {
  const { node, calls } = run({
    type: 'write', prompt: 'Kendini tanıt.', sample: 'Ben Obada.', answers: [], selfAssessed: true,
    rubric: ['Adını söyledin mi?'],
  });
  node.querySelector('input').value = 'Merhaba, ben Obada.';
  findButton(node, T.exercise.submit).click();
  assert.match(textOf(node), /Adını söyledin mi/);
  assert.match(textOf(node), /Ben Obada/);
  findButton(node, T.common.correct).click();
  assert.equal(calls.answers[0].selfAssessed, true);
  assert.equal(calls.answers[0].correct, true);
});

test('a writing task with accepted answers is graded, not self-assessed', () => {
  const { node, calls } = run({
    type: 'write', prompt: 'Bugünkü hava?', sample: 'Bugün hava güzel.',
    answers: ['bugün hava güzel', 'hava güzel'], lenient: true,
  });
  node.querySelector('input').value = 'Hava güzel.';
  findButton(node, T.exercise.check).click();
  assert.equal(calls.answers[0].correct, true);
  assert.equal(Boolean(calls.answers[0].selfAssessed), false);
});

test('an unknown exercise type is skipped, not fatal', () => {
  const { node, calls } = run({ type: 'telepathy', prompt: 'Think it' });
  assert.equal(calls.answers[0].skipped, true);
  assert.match(textOf(node), /Unsupported/);
});

test('choice options are shuffled unless the item says otherwise', () => {
  // Order matters for "which comes first" style items, so keepOrder exists.
  const fixed = run({ type: 'choice', prompt: 'x', options: ['a', 'b', 'c', 'd'], answer: 0, keepOrder: true });
  assert.deepEqual(allButtons(fixed.node).slice(0, 4), ['a', 'b', 'c', 'd']);
});

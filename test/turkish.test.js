import test from 'node:test';
import assert from 'node:assert/strict';
import { trLower, trUpper, normalize, levenshtein, checkAnswer, checkAnyAnswer, TR_KEYS } from '../js/turkish.js';

test('Turkish lowercasing keeps the two i pairs apart', () => {
  // The whole reason CLAUDE.md §4 insists on tr-TR comparison.
  assert.equal(trLower('İstanbul'), 'istanbul');
  assert.equal(trLower('IĞDIR'), 'ığdır');
  assert.equal(trLower('KIŞ'), 'kış');
  assert.equal(trLower('ÇOCUK'), 'çocuk');
  assert.notEqual(trLower('I'), 'i');
});

test('Turkish uppercasing is the mirror image', () => {
  assert.equal(trUpper('istanbul'), 'İSTANBUL');
  assert.equal(trUpper('ığdır'), 'IĞDIR');
});

test('normalize folds punctuation, quotes and spacing', () => {
  assert.equal(normalize('  Merhaba!  '), normalize('merhaba'));
  assert.equal(normalize('“Merhaba”'), normalize('Merhaba'));
  assert.equal(normalize("Nasılsın?"), normalize('nasılsın'));
  assert.equal(normalize('bir   iki'), normalize('bir iki'));
});

test('levenshtein counts single edits', () => {
  assert.equal(levenshtein('ev', 'ev'), 0);
  assert.equal(levenshtein('ev', 'el'), 1);
  assert.equal(levenshtein('merhba', 'merhaba'), 1);
  assert.equal(levenshtein('kitap', 'kitaplar'), 3);
});

test('a one-letter slip in a long word is "almost", not wrong', () => {
  const r = checkAnswer('merhba', 'merhaba');
  assert.equal(r.ok, true);
  assert.equal(r.almost, true);
});

test('a one-letter slip in a SHORT word is wrong', () => {
  // CLAUDE.md §4: tolerance only on words of 5+ letters, or ev/el passes.
  const r = checkAnswer('el', 'ev');
  assert.equal(r.ok, false);
});

test('an exact answer is right and not flagged almost', () => {
  const r = checkAnswer('Günaydın', 'günaydın');
  assert.equal(r.ok, true);
  assert.equal(Boolean(r.almost), false);
});

test('two wrong words in a sentence is wrong', () => {
  const r = checkAnswer('biraz turkce biliyorom', 'biraz türkçe biliyorum');
  assert.equal(r.ok, false);
});

test('one wrong long word in a sentence is almost', () => {
  const r = checkAnswer('biraz türkçe biliyorom', 'biraz türkçe biliyorum');
  assert.equal(r.ok, true);
  assert.equal(r.almost, true);
});

test('checkAnyAnswer accepts any of the listed answers', () => {
  const r = checkAnyAnswer('ben mühendisim', ['mühendisim', 'ben mühendisim']);
  assert.equal(r.ok, true);
  assert.equal(Boolean(r.almost), false);
});

test('the Turkish key row holds exactly the letters §4 lists', () => {
  assert.deepEqual(TR_KEYS, ['ç', 'ğ', 'ı', 'İ', 'ö', 'ş', 'ü']);
});

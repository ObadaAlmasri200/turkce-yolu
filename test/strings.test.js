/**
 * The interface language table.
 *
 * CLAUDE.md §6 plans for the interface to be English during A1 and to turn
 * Turkish from A2. That only works if the two tables stay the same shape: a
 * key that exists in English but not Turkish silently falls back and the A2
 * switch leaks English, and a key used in the code but missing from both
 * renders the word "undefined" on screen.
 *
 * These tests read the source, so they catch a key that was added to one table
 * and forgotten in the other without anyone having to notice by eye.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, T, setUiLang, uiLang } from '../js/strings.js';

test.afterEach(() => setUiLang('en'));

/** Every .js file under js/, except the table itself. */
function sourceFiles(dir = 'js', out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sourceFiles(p, out);
    else if (name.endsWith('.js') && name !== 'strings.js') out.push(p);
  }
  return out;
}

/** Every `T.section.key` the code actually reads. */
function keysUsed() {
  const used = new Map();
  for (const file of sourceFiles()) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\bT\.([a-zA-Z]+)\.([a-zA-Z0-9_]+)/g)) {
      const key = `${m[1]}.${m[2]}`;
      if (!used.has(key)) used.set(key, file);
    }
  }
  return used;
}

test('every string the code asks for exists in English', () => {
  const missing = [];
  for (const [key, file] of keysUsed()) {
    const [section, name] = key.split('.');
    if (LANGS.en[section]?.[name] === undefined) missing.push(`${key}  (${file})`);
  }
  assert.deepEqual(missing, [], 'these would render as "undefined" on screen');
});

test('and in Turkish, so the A2 switch does not leak English', () => {
  const missing = [];
  for (const [key, file] of keysUsed()) {
    const [section, name] = key.split('.');
    if (LANGS.tr[section]?.[name] === undefined) missing.push(`${key}  (${file})`);
  }
  assert.deepEqual(missing, [], 'these would stay English after the A2 switch');
});

test('the two tables have the same shape', () => {
  const shape = (table) => Object.entries(table)
    .flatMap(([section, entries]) => Object.keys(entries).map((k) => `${section}.${k}`))
    .sort();
  const en = shape(LANGS.en);
  const tr = shape(LANGS.tr);
  assert.deepEqual(tr.filter((k) => !en.includes(k)), [], 'Turkish has keys English does not');
  assert.deepEqual(en.filter((k) => !tr.includes(k)), [], 'English has keys Turkish does not');
});

test('a string and its translation are the same kind of thing', () => {
  const wrong = [];
  for (const [section, entries] of Object.entries(LANGS.en)) {
    for (const [key, value] of Object.entries(entries)) {
      const other = LANGS.tr[section]?.[key];
      if (typeof other !== typeof value) wrong.push(`${section}.${key}: ${typeof value} vs ${typeof other}`);
      // A function takes parameters; both languages must take the same number,
      // or one of them drops a value the sentence needs.
      if (typeof value === 'function' && typeof other === 'function' && value.length !== other.length) {
        wrong.push(`${section}.${key}: ${value.length} args vs ${other.length}`);
      }
    }
  }
  assert.deepEqual(wrong, []);
});

test('A1 shows English, and switching language switches every section', () => {
  setUiLang('en');
  assert.equal(uiLang(), 'en');
  assert.equal(T.nav.home, 'Home');
  setUiLang('tr');
  assert.equal(uiLang(), 'tr');
  assert.equal(T.nav.home, 'Ana sayfa');
  setUiLang('en');
  assert.equal(T.nav.home, 'Home');
});

test('an unknown language falls back to English rather than breaking', () => {
  setUiLang('fr');
  assert.equal(T.nav.home, 'Home');
});

test('the Turkish being learned is not in the interface table', () => {
  // The lesson content is Turkish in both languages; it is not interface copy.
  // If one of these ever appears as an English UI string, something that
  // belongs in /content has been pulled into the chrome.
  const en = JSON.stringify(Object.values(LANGS.en).map((s) =>
    Object.values(s).filter((v) => typeof v === 'string')));
  for (const word of ['Merhaba, nasılsınız', 'Hoş geldiniz', 'Günaydın']) {
    assert.ok(!en.includes(word), `${word} is lesson content, not interface copy`);
  }
});

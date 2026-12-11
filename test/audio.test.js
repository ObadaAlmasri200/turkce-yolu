/**
 * The audio key scheme, and the rule that decides what a voice should say.
 *
 * The file names here must match tools/make_audio.py byte for byte: if they
 * drift, the app asks for files the generator never wrote and every line
 * silently falls back to the device voice. The last test in this file walks
 * the real content and checks that every path the app will ask for exists on
 * disk, which is the check that actually catches a drift.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { lineAudio, slowVariant, slugify, fnv1a, canonical, speechText, VOICES } from '../js/audiokey.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CONTENT = path.join(ROOT, 'content');
const index = JSON.parse(readFileSync(path.join(CONTENT, 'index.json'), 'utf8'));
const lessons = index.days.map((e) => JSON.parse(readFileSync(path.join(CONTENT, e.path), 'utf8')));

test('the two voices are the ones §4 names', () => {
  assert.equal(VOICES.f.id, 'tr-TR-EmelNeural');
  assert.equal(VOICES.m.id, 'tr-TR-AhmetNeural');
});

test('slugify folds Turkish letters the way they are read', () => {
  assert.equal(slugify('Türk alfabesi'), 'turk-alfabesi');
  assert.equal(slugify('Tanıştığımıza memnun oldum.'), 'tanistigimiza-memnun-oldum');
  assert.equal(slugify('İstanbul\u2019da'), 'istanbul-da');
  assert.equal(slugify('Nasılsınız?'), 'nasilsiniz');
});

test('slugify always yields something usable', () => {
  assert.equal(slugify('!!!'), 'x');
  assert.ok(slugify('a '.repeat(50)).length <= 40);
});

test('the hash is stable and depends on the voice', () => {
  assert.equal(fnv1a('f|Hava güzel.'), fnv1a('f|Hava güzel.'));
  assert.notEqual(fnv1a('f|Hava güzel.'), fnv1a('m|Hava güzel.'));
  assert.match(fnv1a('x'), /^[0-9a-f]{8}$/);
});

test('canonical collapses whitespace and nothing else', () => {
  assert.equal(canonical('  Hava   güzel.  '), 'Hava güzel.');
  assert.equal(canonical('Nasılsınız?'), 'Nasılsınız?');
});

test('the same line in the same voice always gets the same file', () => {
  assert.equal(lineAudio('Hava güzel.'), lineAudio('  Hava   güzel.  '));
});

test('the two voices get different files for the same line', () => {
  assert.notEqual(lineAudio('Buyurun.', 'm'), lineAudio('Buyurun.', 'f'));
  assert.match(lineAudio('Buyurun.', 'm'), /\/m-/);
  assert.match(lineAudio('Buyurun.', 'f'), /\/f-/);
});

test('an unknown voice falls back to Emel rather than inventing a path', () => {
  assert.equal(lineAudio('Buyurun.', 'z'), lineAudio('Buyurun.', 'f'));
});

test('the slow twin is the same name with .slow before the extension', () => {
  const normal = lineAudio('Hava güzel.');
  assert.equal(lineAudio('Hava güzel.', 'f', true), slowVariant(normal));
  assert.match(slowVariant(normal), /\.slow\.mp3$/);
});

test('slowVariant works on the hand-written vocabulary paths too', () => {
  assert.equal(slowVariant('audio/a1/harf.mp3'), 'audio/a1/harf.slow.mp3');
});

test('slowVariant never doubles up', () => {
  const slow = slowVariant('audio/a1/harf.mp3');
  assert.equal(slowVariant(slow), slow);
});

/* --------------------------------------------- what should be spoken ----- */

test('notation is never read aloud', () => {
  // "c = ج" read by a Turkish voice is noise, not a pronunciation model.
  assert.equal(speechText('c = ج'), null);
  assert.equal(speechText('ş = ش'), null);
  assert.equal(speechText('كتاب'), null);
  assert.equal(speechText('→'), null);
  assert.equal(speechText('   '), null);
});

test('an arrow becomes a pause, because the progression is worth hearing', () => {
  assert.equal(speechText('ev → evde'), 'ev, evde');
  assert.equal(speechText('İstanbul → İstanbul\u2019da'), 'İstanbul, İstanbul\u2019da');
});

test('a line with no audio gets no path, so no dead button is drawn', () => {
  assert.equal(lineAudio('c = ج'), null);
  assert.equal(lineAudio(''), null);
});

test('ordinary Turkish passes through untouched', () => {
  assert.equal(speechText('Günaydın, nasılsınız?'), 'Günaydın, nasılsınız?');
});

/* ------------------------------------------------ against the real files -- */

/** Every path the app will ask for, walking the content as the player does. */
function wantedPaths() {
  const want = new Map();
  const add = (p, why) => { if (p) want.set(p, why); };
  for (const L of lessons) {
    for (const v of L.vocab || []) {
      add(v.audio, `word ${v.tr}`);
      add(lineAudio((v.example || {}).tr || ''), `example ${v.tr}`);
    }
    for (const ex of (L.grammar || {}).examples || []) add(lineAudio(ex.tr), `grammar d${L.day}`);
    for (const l of (L.dialogue || {}).lines || []) add(lineAudio(l.tr, l.voice), `dialogue d${L.day}`);
    for (const l of (L.speak || {}).lines || []) add(lineAudio(l.tr), `speak d${L.day}`);
    for (const w of (L.review || {}).cards || []) add(lineAudio(w), `recap ${w}`);
    for (const q of L.test || []) if (q.type === 'listen' && q.audio) add(q.audio, `listen d${L.day}`);
  }
  return want;
}

test('every line the app will play has a recording on disk', () => {
  const missing = [];
  for (const [p, why] of wantedPaths()) {
    if (!existsSync(path.join(ROOT, p))) missing.push(`${p}  (${why})`);
  }
  assert.deepEqual(missing, [], `run tools/make_audio.py — missing:\n${missing.slice(0, 10).join('\n')}`);
});

test('every recording has a slow twin for the 0.75× setting', () => {
  const missing = [];
  for (const p of wantedPaths().keys()) {
    const slow = slowVariant(p);
    if (!existsSync(path.join(ROOT, slow))) missing.push(slow);
  }
  assert.deepEqual(missing, [], `missing slow files:\n${missing.slice(0, 10).join('\n')}`);
});

test('no recording is empty', () => {
  const { statSync } = require_fs();
  const tiny = [];
  for (const p of wantedPaths().keys()) {
    const full = path.join(ROOT, p);
    if (existsSync(full) && statSync(full).size < 1000) tiny.push(`${p} (${statSync(full).size} bytes)`);
  }
  assert.deepEqual(tiny, [], `suspiciously small:\n${tiny.join('\n')}`);
});

test('the dialogue of every lesson uses both voices', () => {
  // A two-voice dialogue is the single biggest reason it sounds like people.
  for (const L of lessons) {
    const d = L.dialogue;
    if (!d) continue;
    const voices = new Set(d.lines.map((l) => l.voice));
    const speakers = new Set(d.lines.map((l) => l.speaker));
    if (speakers.size > 1) {
      assert.equal(voices.size, 2, `day ${L.day}: ${speakers.size} speakers but ${voices.size} voice(s)`);
    }
  }
});

function require_fs() {
  // eslint-disable-next-line no-undef
  return { statSync: statSyncRef };
}
let statSyncRef;
test.before(async () => { ({ statSync: statSyncRef } = await import('node:fs')); });

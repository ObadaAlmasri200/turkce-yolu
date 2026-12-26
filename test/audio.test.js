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
import {
  lineAudio, slowVariant, slugify, fnv1a, canonical, speechText, VOICES,
  exchangeTurns, isExchange, LETTER_NAMES,
} from '../js/audiokey.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CONTENT = path.join(ROOT, 'content');
const index = JSON.parse(readFileSync(path.join(CONTENT, 'index.json'), 'utf8'));
const lessons = index.days.map((e) => JSON.parse(readFileSync(path.join(CONTENT, e.path), 'utf8')));

test('the voices are the ones §4 names', () => {
  assert.equal(VOICES.f.id, 'tr-TR-EmelNeural');
  // Changed 2026-12-26 on Obada's decision, after hearing eight candidates.
  // Andrew is an English-locale multilingual voice, not a Turkish one; §4
  // records why that was chosen knowingly.
  assert.equal(VOICES.m.id, 'en-US-AndrewMultilingualNeural');
  assert.equal(VOICES.m2.id, 'tr-TR-AhmetNeural');
});

test('the JavaScript and Python voice tables agree', () => {
  // make_audio.py synthesises with its copy of this table while the app plays
  // files named from this one. If they drift, the app asks for a path the
  // generator never wrote, or plays a line in a voice nobody chose - and
  // nothing else in the suite would notice.
  const py = readFileSync(path.join(ROOT, 'tools', 'make_audio.py'), 'utf8');
  // To the dict's own closing brace, not the first inner one.
  const start = py.indexOf('VOICES = {');
  const table = py.slice(start, py.indexOf('\n}', start));
  for (const [slot, voice] of Object.entries(VOICES)) {
    const row = new RegExp(`"${slot}":\\s*\\{[^}]*"id":\\s*"([^"]+)"[^}]*"pitch":\\s*"([^"]+)"[^}]*"rate":\\s*"([^"]+)"`);
    const m = table.match(row);
    assert.ok(m, `tools/make_audio.py has no voice slot "${slot}"`);
    assert.equal(m[1], voice.id, `voice id for "${slot}"`);
    assert.equal(m[2], voice.pitch, `pitch for "${slot}"`);
    assert.equal(m[3], voice.rate, `rate for "${slot}"`);
  }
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

/* ------------------------------------------------- Turkish prosody ------- */

test('a lone consonant is read as its Turkish letter name', () => {
  // The alphabet lesson shows "ğ"; a teacher says "yumuşak ge". A voice given
  // the bare letter produces a noise, not a model to copy.
  assert.equal(speechText('ğ'), 'yumuşak ge');
  assert.equal(speechText('ş'), 'şe');
  assert.equal(speechText('C'), 'ce');
});

test('a vowel is left as itself, because its name IS its sound', () => {
  assert.equal(speechText('ö, ü'), 'ö, ü');
  assert.equal(speechText('a'), 'a');
  assert.equal(speechText('ı'), 'ı');
});

test('letter names cover every Turkish consonant, and no vowel', () => {
  const vowels = [...'aeıioöuü'];
  for (const v of vowels) assert.ok(!(v in LETTER_NAMES), `${v} should not be named`);
  for (const c of [...'bcçdfgğhjklmnprsştvyz']) {
    assert.ok(LETTER_NAMES[c], `${c} has no letter name`);
  }
});

test('syllable hyphens are a reading aid, not a pronunciation', () => {
  // "Şu-ra-da" is written to show the syllables. Said with the hyphens it
  // would be three clipped fragments instead of a word.
  assert.equal(speechText('Şu-ra-da, sağ-da.'), 'Şurada, sağda.');
  assert.equal(speechText('ka-pı'), 'kapı');
});

test('a hyphen joining two words becomes a pause, not a join', () => {
  // "Türk-Arap" is two words. Joining them the way syllables are joined
  // would invent a word that does not exist.
  assert.equal(speechText('Türk-Arap ilişkileri'), 'Türk Arap ilişkileri');
  assert.equal(speechText('İstanbul-Ankara'), 'İstanbul Ankara');
  // ...while lowercase syllable fragments still join up.
  assert.equal(speechText('ka-pı'), 'kapı');
});

test('an exchange on one line becomes two turns', () => {
  const turns = exchangeTurns('— Hoş geldiniz! — Hoş bulduk.');
  assert.equal(turns.length, 2);
  assert.deepEqual(turns.map((t) => t.text), ['Hoş geldiniz!', 'Hoş bulduk.']);
  assert.notEqual(turns[0].voice, turns[1].voice);
});

test('the content decides who speaks first', () => {
  // Who opens an exchange is a meaning question: Obada is the one leaving in
  // "Hoşça kalın", so his voice goes first there and second in "Hoş geldiniz".
  const leaving = exchangeTurns('— Hoşça kalın! — Güle güle!', ['m', 'f']);
  assert.deepEqual(leaving.map((t) => t.voice), ['m', 'f']);
  const arriving = exchangeTurns('— Hoş geldiniz! — Hoş bulduk.', ['f', 'm']);
  assert.deepEqual(arriving.map((t) => t.voice), ['f', 'm']);
});

test('an ordinary sentence is one turn, in one voice', () => {
  const turns = exchangeTurns('Bugün hava güzel.');
  assert.equal(turns.length, 1);
  assert.equal(turns[0].text, 'Bugün hava güzel.');
  assert.equal(isExchange('Bugün hava güzel.'), false);
});

test('a dash inside a sentence does not split it into speakers', () => {
  // Only the em/en dash marks a turn. A hyphen or a minus must not.
  assert.equal(exchangeTurns('İki-üç gün.').length, 1);
});

test('notation inside an exchange is dropped, not spoken', () => {
  const turns = exchangeTurns('— c = ج — Hoş bulduk.');
  assert.deepEqual(turns.map((t) => t.text), ['Hoş bulduk.']);
});

test('every exchange in the content has a declared speaker order', () => {
  // Left to alternate by default, half of them would put Obada's line in the
  // wrong voice. If a new exchange is written, this fails until it says who
  // speaks first.
  const missing = [];
  for (const L of lessons) {
    const check = (what, obj) => {
      if (obj && typeof obj.tr === 'string' && isExchange(obj.tr) && !obj.voices) {
        missing.push(`day ${L.day} ${what}: ${obj.tr}`);
      }
    };
    for (const v of L.vocab || []) check('example', v.example);
    for (const g of (L.grammar || {}).examples || []) check('grammar', g);
    for (const sp of (L.speak || {}).lines || []) check('speak', sp);
  }
  assert.deepEqual(missing, [], `exchanges with no voices field:\n${missing.join('\n')}`);
});

test('a declared speaker order names real voices and matches the turns', () => {
  for (const L of lessons) {
    const items = [
      ...(L.vocab || []).map((v) => v.example).filter(Boolean),
      ...((L.grammar || {}).examples || []),
      ...((L.speak || {}).lines || []),
    ];
    for (const item of items) {
      if (!item.voices) continue;
      for (const v of item.voices) assert.ok(VOICES[v], `day ${L.day}: bad voice ${v}`);
      const turns = exchangeTurns(item.tr, item.voices);
      assert.ok(turns.length >= 2, `day ${L.day}: voices on a non-exchange: ${item.tr}`);
      assert.equal(new Set(turns.map((t) => t.voice)).size, 2,
        `day ${L.day}: both turns got the same voice: ${item.tr}`);
    }
  }
});

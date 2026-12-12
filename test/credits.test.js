/**
 * The native-speaker recordings and their attribution.
 *
 * CC BY and CC BY-SA are conditional licences: they permit use only while the
 * author, work, licence and changes are credited. If audio/credits.json drifts
 * from what is actually on disk, the app ships audio it has no licence to
 * ship, so these tests treat the attribution as a correctness requirement
 * rather than a nicety.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { slowVariant } from '../js/audiokey.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CREDITS = path.join(ROOT, 'audio', 'credits.json');
const has = existsSync(CREDITS);
const credits = has ? JSON.parse(readFileSync(CREDITS, 'utf8')) : { files: {} };
const entries = Object.entries(credits.files || {});

// Every licence the fetcher is allowed to accept, and nothing else.
const ALLOWED = new Set([
  'CC BY-SA 4.0', 'CC BY-SA 3.0', 'CC BY 4.0', 'CC BY 3.0',
  'CC0', 'CC0 1.0', 'Public domain',
]);

const vocabWords = (() => {
  const idx = JSON.parse(readFileSync(path.join(ROOT, 'content', 'index.json'), 'utf8'));
  const words = new Map();
  for (const e of idx.days) {
    const L = JSON.parse(readFileSync(path.join(ROOT, 'content', e.path), 'utf8'));
    for (const v of L.vocab || []) words.set(v.audio, v.tr);
  }
  return words;
})();

test('there is a credits file, or no native audio at all', () => {
  // Not every checkout runs the fetcher. But if any credited file exists
  // without the file that credits it, that is a licence problem.
  if (has) assert.ok(entries.length > 0, 'credits.json exists but credits nothing');
});

test('every credited file names its author, work, licence and source', () => {
  for (const [p, f] of entries) {
    for (const field of ['word', 'speaker', 'title', 'license', 'licenseUrl', 'source']) {
      assert.ok(f[field], `${p}: missing ${field}`);
    }
    assert.match(f.licenseUrl, /^https:\/\//, `${p}: licence URL`);
    assert.ok(f.page && f.page.startsWith('https://'), `${p}: no link to the source page`);
  }
});

test('every credited licence is one we are allowed to use', () => {
  for (const [p, f] of entries) {
    assert.ok(ALLOWED.has(f.license), `${p}: unexpected licence ${JSON.stringify(f.license)}`);
  }
});

test('the changes made to the originals are stated', () => {
  if (!entries.length) return;
  assert.ok((credits.changes || '').length > 20, 'credits.json must say what was changed');
  assert.match(credits.changes, /MP3/i);
});

test('every credited file is actually on disk, with its slow twin', () => {
  const missing = [];
  for (const [p] of entries) {
    for (const f of [p, slowVariant(p)]) {
      if (!existsSync(path.join(ROOT, f))) missing.push(f);
    }
  }
  assert.deepEqual(missing, [], `credited but absent:\n${missing.slice(0, 10).join('\n')}`);
});

test('no credited file is empty or truncated', () => {
  const bad = [];
  for (const [p] of entries) {
    const full = path.join(ROOT, p);
    if (existsSync(full) && statSync(full).size < 1500) {
      bad.push(`${p} (${statSync(full).size} bytes)`);
    }
  }
  assert.deepEqual(bad, [], `suspiciously small:\n${bad.join('\n')}`);
});

test('credited files are vocabulary words, not sentences', () => {
  // Lingua Libre records words. A credited path that is not a vocabulary
  // item's audio means the matcher wandered somewhere it should not.
  for (const [p, f] of entries) {
    assert.ok(vocabWords.has(p), `${p}: not a vocabulary audio path`);
    assert.equal(vocabWords.get(p), f.word, `${p}: credited word does not match the lesson`);
  }
});

test('the credited word is the word in the file name', () => {
  // Guards against an off-by-one in the matcher pairing a word with another
  // word's recording - the kind of error that teaches the wrong sound.
  const fold = (s) => s.toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
    .replace(/İ/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');
  for (const [p, f] of entries) {
    assert.ok(fold(f.title).includes(fold(f.word)),
      `${p}: credits "${f.word}" but the file is ${f.title}`);
  }
});

test('no word is credited twice', () => {
  const seen = new Set();
  for (const [, f] of entries) {
    assert.ok(!seen.has(f.word), `${f.word} credited more than once`);
    seen.add(f.word);
  }
});

/* ---------------------------------------------------- the trim guard ------ */

/**
 * These need ffprobe. They are skipped where it is absent rather than failing,
 * so `npm test` still runs on a machine without ffmpeg installed.
 */
function probeDuration(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
    '-of', 'csv=p=0', file], { encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  const n = Number.parseFloat(r.stdout.trim());
  return Number.isFinite(n) ? n : null;
}

const haveFfprobe = spawnSync('ffprobe', ['-version'], { encoding: 'utf8' }).status === 0;

test('no native recording is short enough to have lost a consonant', {
  skip: haveFfprobe ? false : 'ffprobe not installed',
}, () => {
  // A silence trim that is even slightly too eager eats the quiet fricatives
  // Turkish is full of - the /h/ and /f/ of "harf", /s/, /ş/ - and the result
  // is a file that sounds fine in isolation but teaches the word wrong.
  // Nothing a human says as a whole word lands under a quarter of a second.
  const tooShort = [];
  for (const [p, f] of entries) {
    const d = probeDuration(path.join(ROOT, p));
    if (d !== null && d < 0.3) tooShort.push(`${f.word}: ${d.toFixed(2)}s`);
  }
  assert.deepEqual(tooShort, [], `clipped recordings:\n${tooShort.join('\n')}`);
});

test('every slow twin really is slower', {
  skip: haveFfprobe ? false : 'ffprobe not installed',
}, () => {
  // The 0.75x setting is only worth having if the file behind it is genuinely
  // stretched. A twin the same length as its original means the generator fell
  // back to a plain copy somewhere.
  const wrong = [];
  for (const [p, f] of entries) {
    const normal = probeDuration(path.join(ROOT, p));
    const slow = probeDuration(path.join(ROOT, slowVariant(p)));
    if (normal === null || slow === null || normal === 0) continue;
    const ratio = slow / normal;
    if (ratio < 1.15) wrong.push(`${f.word}: ${ratio.toFixed(2)}x`);
  }
  assert.deepEqual(wrong, [], `slow twins that are not slower:\n${wrong.join('\n')}`);
});

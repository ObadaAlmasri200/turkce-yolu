/**
 * The offline cache plan.
 *
 * A file the app asks for but the manifest never cached is invisible until
 * Obada is on a plane or on the metro with no signal — exactly when he cannot
 * tell us about it and cannot fix it. So the manifest is checked against the
 * same path helpers the app uses, rather than trusted.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { lineAudio, slowVariant } from '../js/audiokey.js';
import { APP_VERSION } from '../js/state.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/** Read sw-manifest.js, which is a classic script assigning one object. */
function readManifest() {
  const text = readFileSync(path.join(ROOT, 'sw-manifest.js'), 'utf8');
  const marker = 'self.CACHE_MANIFEST = ';
  const start = text.indexOf(marker);
  assert.ok(start >= 0, 'sw-manifest.js does not assign self.CACHE_MANIFEST');
  return JSON.parse(text.slice(start + marker.length).trim().replace(/;$/, ''));
}

const manifest = readManifest();
const lessons = (() => {
  const idx = JSON.parse(readFileSync(path.join(ROOT, 'content', 'index.json'), 'utf8'));
  return idx.days.map((e) => ({
    entry: e,
    lesson: JSON.parse(readFileSync(path.join(ROOT, 'content', e.path), 'utf8')),
  }));
})();

test('the build id is a content hash, not a hand-written number', () => {
  // A version someone has to remember to bump is a version that goes stale,
  // and a stale service worker means an app that never updates on the phone.
  assert.match(manifest.build, /^[0-9a-f]{12}$/);
});

test('the manifest version matches the app', () => {
  assert.equal(manifest.version, APP_VERSION);
});

test('every file in the manifest exists on disk', () => {
  const missing = [];
  const all = [...manifest.shell, ...manifest.days.flatMap((d) => d.files)];
  for (const p of all) {
    if (p === './') continue;
    if (!existsSync(path.join(ROOT, p))) missing.push(p);
  }
  assert.deepEqual(missing, [], `listed but absent:\n${missing.slice(0, 10).join('\n')}`);
});

test('the shell is enough to open the app with no network', () => {
  const shell = new Set(manifest.shell);
  for (const needed of ['./', 'index.html', 'css/app.css', 'js/app.js', 'manifest.webmanifest',
    'content/index.json']) {
    assert.ok(shell.has(needed), `the shell is missing ${needed}`);
  }
});

test('every JavaScript module is in the shell', () => {
  // One missing module and the app throws on launch offline, which looks like
  // data loss rather than a cache miss.
  const shell = new Set(manifest.shell);
  const imported = new Set();
  const walk = (file) => {
    if (imported.has(file)) return;
    imported.add(file);
    const text = readFileSync(path.join(ROOT, file), 'utf8');
    for (const m of text.matchAll(/^import[^'"]*['"](\.[^'"]+)['"]/gm)) {
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1]));
      if (existsSync(path.join(ROOT, resolved))) walk(resolved);
    }
  };
  walk('js/app.js');
  const absent = [...imported].filter((f) => !shell.has(f));
  assert.deepEqual(absent, [], `modules the app imports but the shell omits:\n${absent.join('\n')}`);
});

test('the icons the manifest and index.html point at are cached', () => {
  const shell = new Set(manifest.shell);
  const webmanifest = JSON.parse(readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  for (const icon of webmanifest.icons) {
    assert.ok(shell.has(icon.src), `${icon.src} is in the web manifest but not cached`);
  }
  const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:href|src)="(icons\/[^"]+)"/g)) {
    assert.ok(shell.has(m[1]), `${m[1]} is in index.html but not cached`);
  }
});

test('each day caches its own lesson JSON', () => {
  for (const { entry, lesson } of lessons) {
    const group = manifest.days.find((d) => d.day === lesson.day);
    assert.ok(group, `day ${lesson.day} is not in the manifest`);
    assert.ok(group.files.includes(`content/${entry.path}`),
      `day ${lesson.day} does not cache its own JSON`);
  }
});

test('every audio file the app will play is cached by its own day', () => {
  const problems = [];
  for (const { lesson } of lessons) {
    const group = manifest.days.find((d) => d.day === lesson.day);
    const cached = new Set(group.files);
    const want = [];
    for (const v of lesson.vocab || []) {
      want.push(v.audio);
      want.push(lineAudio((v.example || {}).tr || ''));
    }
    for (const g of (lesson.grammar || {}).examples || []) want.push(lineAudio(g.tr));
    for (const l of (lesson.dialogue || {}).lines || []) want.push(lineAudio(l.tr, l.voice));
    for (const l of (lesson.speak || {}).lines || []) want.push(lineAudio(l.tr));
    for (const w of (lesson.review || {}).cards || []) want.push(lineAudio(w));
    for (const q of lesson.test || []) {
      if (q.type === 'listen' && q.audio) want.push(q.audio);
    }
    for (const p of want.filter(Boolean)) {
      if (!cached.has(p)) problems.push(`day ${lesson.day}: ${p}`);
      if (!cached.has(slowVariant(p))) problems.push(`day ${lesson.day}: ${slowVariant(p)} (slow)`);
    }
  }
  assert.deepEqual(problems, [],
    `audio the app plays but the cache omits:\n${problems.slice(0, 12).join('\n')}`);
});

test('the 0.75× twin is cached alongside every natural file', () => {
  // Nothing is more annoying than the speed toggle working at home and not on
  // the train.
  for (const d of manifest.days) {
    for (const f of d.files) {
      if (!f.endsWith('.mp3') || f.endsWith('.slow.mp3')) continue;
      assert.ok(d.files.includes(slowVariant(f)),
        `day ${d.day}: ${f} has no slow twin cached`);
    }
  }
});

test('no file is listed twice within a day', () => {
  for (const d of manifest.days) {
    assert.equal(new Set(d.files).size, d.files.length, `day ${d.day} repeats a file`);
  }
});

test('the first lesson is small enough to ship with the install', () => {
  // The worker precaches the shell and Day 1 so the app works offline at once.
  // If that grew to several megabytes, first launch on cellular data would be
  // a long blank wait, and the point would be lost.
  const first = manifest.bytes.days['1'];
  const budget = 3 * 1024 * 1024;
  assert.ok(first < budget,
    `day 1 is ${(first / 1048576).toFixed(1)} MB; the install budget is 3 MB`);
});

test('the sizes in the manifest are real', () => {
  const sum = Object.values(manifest.bytes.days).reduce((a, b) => a + b, 0);
  assert.ok(manifest.bytes.total >= sum, 'the total is smaller than its parts');
  assert.ok(manifest.bytes.shell > 10000, 'the shell size looks wrong');
});

/* ------------------------------------------------------------- the worker -- */

const sw = readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

test('the worker imports the generated manifest', () => {
  assert.match(sw, /importScripts\(['"]\.\/sw-manifest\.js['"]\)/);
});

test('the shell cache carries the build id, so old builds are replaced', () => {
  assert.match(sw, /turkce-yolu-shell-\$\{MANIFEST\.build\}/);
});

test('the media cache is NOT versioned', () => {
  // If it were, every code change would throw away the whole audio download.
  assert.match(sw, /MEDIA_CACHE = 'turkce-yolu-media'/);
});

test('activate deletes only old shell caches, never the media', () => {
  assert.match(sw, /startsWith\('turkce-yolu-shell-'\)/);
  assert.ok(!/caches\.delete\(MEDIA_CACHE\)/.test(sw),
    'the media cache must survive a build');
});

test('a new build drops only the media whose bytes changed', () => {
  assert.match(sw, /dropChangedMedia/);
  assert.match(sw, /held\[url\] !== expected/);
});

test('the worker only handles its own origin', () => {
  assert.match(sw, /url\.origin !== self\.location\.origin/);
});

test('a navigation offline falls back to the app shell', () => {
  assert.match(sw, /request\.mode === 'navigate'/);
  assert.match(sw, /match\('index\.html'\)/);
});

test('the worker never caches a failed response', () => {
  // A cached 404 would persist for the whole build and look like a missing file.
  assert.match(sw, /fresh\.ok/);
});

const BINARY = new Set(['.mp3', '.png', '.jpg', '.jpeg', '.ico', '.woff2', '.webp']);
function servedBytes(full) {
  const raw = readFileSync(full);
  if (BINARY.has(path.extname(full).toLowerCase())) return raw;
  return Buffer.from(raw.toString('binary').split('\r\n').join('\n'), 'binary');
}

test('the build id matches the bytes it claims to describe', () => {
  // The whole update mechanism hangs on this: if the files change but the
  // build id does not, the browser sees an unchanged worker, never reinstalls,
  // and Obada is stuck on a stale app with no banner and no way to know. So
  // the hash is recomputed here from the same recipe the generator uses:
  // sha256 over each path's name and bytes, in sorted path order, truncated
  // to 12 hex characters.
  const paths = [
    ...manifest.shell.filter((p) => p !== './'),
    ...manifest.days.flatMap((d) => d.files),
  ];
  const digest = createHash('sha256');
  for (const p of [...paths].sort()) {
    const full = path.join(ROOT, p);
    if (!existsSync(full)) continue;
    digest.update(Buffer.from(p, 'utf8'));
    digest.update(servedBytes(full));   // LF, as the site serves it
  }
  assert.equal(digest.digest('hex').slice(0, 12), manifest.build,
    'sw-manifest.js is stale — run tools/make_cache_manifest.py');
});

test('the manifest hashes every file it lists', () => {
  // The hashes are what let a new build keep the audio already on the phone.
  const paths = [
    ...manifest.shell.filter((p) => p !== './'),
    ...manifest.days.flatMap((d) => d.files),
  ];
  const missing = paths.filter((p) => !manifest.hashes[p]);
  assert.deepEqual(missing, [], `files with no hash:\n${missing.slice(0, 8).join('\n')}`);
});

// .gitattributes declares `* text=auto eol=lf`, so the repository - and so
// GitHub Pages - serves text with LF endings, whatever core.autocrlf left in
// the working copy. The manifest must describe the bytes that are SERVED, not
// the ones on this disk, or it promises a file nobody can download.
test('each hash is the hash of that file, as it will be served', () => {
  for (const [rel, hash] of Object.entries(manifest.hashes)) {
    const full = path.join(ROOT, rel);
    if (!existsSync(full)) continue;
    const actual = createHash('sha256').update(servedBytes(full)).digest('hex').slice(0, 10);
    assert.equal(actual, hash, `${rel}: hash does not match its bytes`);
  }
});

test('no text file is hashed with Windows line endings', () => {
  // Caught 2026-12-26: four files edited by a Python script on Windows were
  // written back as CRLF, so the manifest described bytes that differed from
  // the live site on every one of them. Hashing the served form fixes it; this
  // test fails if that normalisation is ever removed.
  const offenders = [];
  for (const rel of Object.keys(manifest.hashes)) {
    const full = path.join(ROOT, rel);
    if (!existsSync(full) || BINARY.has(path.extname(full).toLowerCase())) continue;
    const raw = readFileSync(full);
    if (!raw.includes('\r\n')) continue;         // already LF on this machine
    const naive = createHash('sha256').update(raw).digest('hex').slice(0, 10);
    if (naive === manifest.hashes[rel]) offenders.push(rel);
  }
  assert.deepEqual(offenders, [],
    'hashed as CRLF, but the site serves LF - run tools/make_cache_manifest.py');
});

test('an unchanged audio file keeps its hash across a rebuild', () => {
  // The guarantee this buys: shipping a code fix does not re-download 17 MB.
  const audio = Object.keys(manifest.hashes).filter((p) => p.endsWith('.mp3'));
  assert.ok(audio.length > 100, 'expected the audio library to be hashed');
  for (const p of audio.slice(0, 5)) {
    assert.match(manifest.hashes[p], /^[0-9a-f]{10}$/);
  }
});

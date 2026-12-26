/**
 * The problem recorder.
 *
 * The app has no backend and no analytics by design, so this log is the only
 * way a fault on the phone leaves any trace. What matters in these tests: it
 * never throws (it is called from catch blocks in paths that are already
 * failing), it does not let one repeating fault push everything else out, and
 * the report it produces carries no lesson content.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startRecording, recordProblem, problems, clearProblems,
  problemReportText, onProblems, resetRecorderForTests,
} from '../js/errors.js';
import { MemoryBackend, Store } from '../js/store.js';

test.beforeEach(() => resetRecorderForTests());

function store() {
  return new Store({ backend: new MemoryBackend(), mirror: new MemoryBackend() });
}

test('a problem is recorded with its kind, message and detail', async () => {
  await startRecording({ version: '0.4.0' });
  recordProblem('audio', 'recording would not play', 'audio/a1/merhaba.mp3');
  const [p] = problems();
  assert.equal(p.kind, 'audio');
  assert.equal(p.message, 'recording would not play');
  assert.equal(p.detail, 'audio/a1/merhaba.mp3');
  assert.equal(p.count, 1);
  assert.equal(p.version, '0.4.0');
});

test('an Error is recorded by name and message, not as [object Object]', async () => {
  await startRecording({});
  recordProblem('save', new TypeError('no room'));
  assert.equal(problems()[0].message, 'TypeError: no room');
});

test('the same fault twice is counted, not listed twice', async () => {
  await startRecording({});
  recordProblem('audio', 'would not play', 'a.mp3');
  recordProblem('audio', 'would not play', 'a.mp3');
  recordProblem('audio', 'would not play', 'a.mp3');
  const found = problems();
  assert.equal(found.length, 1);
  assert.equal(found[0].count, 3);
  assert.ok(found[0].last >= found[0].first);
});

test('one repeating fault cannot push the others out of the log', async () => {
  await startRecording({});
  recordProblem('save', 'could not write progress');
  for (let i = 0; i < 500; i++) recordProblem('audio', 'would not play', 'a.mp3');
  const found = problems();
  assert.equal(found.length, 2, 'two distinct faults, however many times they happened');
  assert.ok(found.some((p) => p.kind === 'save'), 'the save failure survived');
});

test('distinct faults are capped so the log cannot grow without limit', async () => {
  await startRecording({});
  for (let i = 0; i < 120; i++) recordProblem('content', `Day ${i} would not load`);
  assert.equal(problems().length, 50);
  assert.match(problems()[0].message, /Day 119/, 'newest first');
});

test('recording never throws, even with awkward input', async () => {
  await startRecording({});
  assert.doesNotThrow(() => recordProblem('script', undefined));
  assert.doesNotThrow(() => recordProblem('script', null, { a: 1 }));
  assert.doesNotThrow(() => recordProblem('script', { toString() { throw new Error('nope'); } }));
});

test('problems survive a restart', async () => {
  const s = store();
  await startRecording({ store: s, version: '0.4.0' });
  recordProblem('save', 'could not write progress');
  await s.flush();

  resetRecorderForTests();
  await startRecording({ store: s, version: '0.4.0' });
  const found = problems();
  assert.equal(found.length, 1);
  assert.equal(found[0].message, 'could not write progress');
});

test('clearing empties the log and the store', async () => {
  const s = store();
  await startRecording({ store: s });
  recordProblem('audio', 'would not play');
  await clearProblems();
  assert.deepEqual(problems(), []);

  resetRecorderForTests();
  await startRecording({ store: s });
  assert.deepEqual(problems(), []);
});

test('listeners are told when something is recorded', async () => {
  await startRecording({});
  let seen = 0;
  const off = onProblems(() => { seen += 1; });
  recordProblem('audio', 'would not play');
  assert.equal(seen, 1);
  off();
  recordProblem('audio', 'something else');
  assert.equal(seen, 1, 'and not after unsubscribing');
});

test('a listener that throws does not stop the recorder', async () => {
  await startRecording({});
  onProblems(() => { throw new Error('bad listener'); });
  assert.doesNotThrow(() => recordProblem('save', 'could not write'));
  assert.equal(problems().length, 1);
});

test('the shared report carries the faults but no lesson content', async () => {
  await startRecording({ version: '0.4.0' });
  recordProblem('audio', 'recording would not play', 'audio/a1/u01/d01/merhaba.mp3');
  const text = problemReportText({ currentDay: 7, completedDays: [1, 2, 3, 4, 5, 6] });
  assert.match(text, /problem report/i);
  assert.match(text, /0\.4\.0/);
  assert.match(text, /Day 7/);
  assert.match(text, /6 lessons done/);
  assert.match(text, /recording would not play/);
  assert.ok(!/Merhaba|nasılsınız|Hoş geldiniz/.test(text), 'no Turkish lesson text in the report');
});

test('an empty report says so rather than looking broken', async () => {
  await startRecording({});
  assert.match(problemReportText(), /No problems recorded/);
});

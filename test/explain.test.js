// How a grammar explanation is split into prose and aligned tables.
//
// The content mixes two kinds of text in one string. Prose must wrap to the
// screen; the little space-aligned tables must NOT, because wrapping destroys
// the columns. On a 375px phone the shared <pre> broke rows mid-phrase, so
// they are now rendered as separate elements. These tests pin the rule that
// decides which is which.
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/dom.js';
import { explainParts } from '../js/ui.js';

const SAMPLE = [
  "Arabic points twice: this for near, that for far.",
  "",
  "  bu    this    - here, within reach",
  "  su    that    - just there, where you are pointing",
  "",
  "su is the one with no Arabic equivalent.",
].join('\n');

test('prose and table are split into separate parts', () => {
  const parts = explainParts(SAMPLE);
  assert.deepEqual(parts.map((p) => p.kind), ['prose', 'table', 'prose']);
});

test('a table part keeps its leading spaces, which are the columns', () => {
  const [, table] = explainParts(SAMPLE);
  assert.ok(table.text.startsWith('  bu'), table.text.slice(0, 20));
  assert.equal(table.text.split('\n').length, 2);
});

test('the blank lines between runs are dropped, not kept as padding', () => {
  for (const part of explainParts(SAMPLE)) {
    assert.notEqual(part.text.split('\n')[0].trim(), '');
    assert.notEqual(part.text.split('\n').pop().trim(), '');
  }
});

test('a single-space indent is prose, not a table', () => {
  // Two spaces is the signal. One space is just a typo in a sentence.
  const parts = explainParts(' a sentence that happens to be indented');
  assert.deepEqual(parts.map((p) => p.kind), ['prose']);
});

test('text with no table at all comes back as one prose part', () => {
  const parts = explainParts('Just a sentence.\nAnd another.');
  assert.equal(parts.length, 1);
  assert.equal(parts[0].kind, 'prose');
  assert.equal(parts[0].text, 'Just a sentence.\nAnd another.');
});

test('empty and missing text produce nothing to render', () => {
  assert.deepEqual(explainParts(''), []);
  assert.deepEqual(explainParts(null), []);
  assert.deepEqual(explainParts(undefined), []);
  assert.deepEqual(explainParts('\n\n  \n'), []);
});

test('two tables separated by prose stay separate', () => {
  const parts = explainParts('One:\n\n  a  b\n\nTwo:\n\n  c  d');
  assert.deepEqual(parts.map((p) => p.kind), ['prose', 'table', 'prose', 'table']);
});

test('every explanation already written splits without losing a line', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const units = await readdir('content/a1');
  let checked = 0;
  for (const unit of units) {
    for (const file of await readdir(`content/a1/${unit}`)) {
      const day = JSON.parse(await readFile(`content/a1/${unit}/${file}`, 'utf8'));
      const explain = day.grammar && day.grammar.explain;
      if (!explain) continue;
      const rejoined = explainParts(explain).map((p) => p.text).join('\n');
      for (const line of explain.split('\n')) {
        if (line.trim()) assert.ok(rejoined.includes(line), `${file} lost: ${line}`);
      }
      checked++;
    }
  }
  assert.ok(checked >= 18, `only ${checked} explanations checked`);
});

test('indented prose is NOT treated as a table', () => {
  // Day 1 indents two long sentences about the i / dotless-i pair. They have
  // no columns, so they must stay prose and keep wrapping - a 109-character
  // sentence in a non-wrapping box would have to be scrolled to be read.
  const text = [
    'The one that matters most is the i pair:',
    '',
    "  i (dotted) is the 'ee' sound, like Arabic ya",
    '  i (dotless) is a dull sound made at the back of the mouth',
  ].join('\n');
  const parts = explainParts(text);
  assert.deepEqual(parts.map((p) => p.kind), ['prose']);
});

test('columns are what makes a table, and they are kept', () => {
  const parts = explainParts('  bu    this\n  su    that');
  assert.deepEqual(parts.map((p) => p.kind), ['table']);
});

test('no real explanation turns a long sentence into a scrolling box', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const offenders = [];
  for (const unit of await readdir('content/a1')) {
    for (const file of await readdir(`content/a1/${unit}`)) {
      const day = JSON.parse(await readFile(`content/a1/${unit}/${file}`, 'utf8'));
      const explain = day.grammar && day.grammar.explain;
      if (!explain) continue;
      for (const part of explainParts(explain)) {
        if (part.kind !== 'table') continue;
        const rows = part.text.split('\n');
        rows.forEach((line, i) => {
          if (!line.trim()) return;
          if (/\S {2,}\S/.test(line)) return;                 // a real row
          const indent = line.match(/^ */)[0].length;
          const prev = i > 0 ? rows[i - 1].match(/^ */)[0].length : 0;
          if (indent > prev) return;    // a hanging continuation of the row above
          // Otherwise it is a sentence that got swept in, and it would scroll
          // sideways instead of wrapping.
          if (line.trim().split(/\s+/).length > 8) {
            offenders.push(`${file}: ${line.trim().slice(0, 60)}`);
          }
        });
      }
    }
  }
  assert.deepEqual(offenders, []);
});

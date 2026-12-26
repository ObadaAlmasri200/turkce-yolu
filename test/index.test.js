// content/index.json is how the app finds its lessons. It used to be edited by
// hand, so a new unit needed a code change as well as its content - and a day
// missing from this file is invisible to the app however good its JSON is.
// tools/make_index.py generates it now; these tests fail if it was not re-run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const index = JSON.parse(await readFile('content/index.json', 'utf8'));

async function dayFilesOnDisk() {
  const found = [];
  for (const level of await readdir('content', { withFileTypes: true })) {
    if (!level.isDirectory()) continue;
    for (const unit of await readdir(path.join('content', level.name))) {
      const dir = path.join('content', level.name, unit);
      for (const file of await readdir(dir)) {
        if (/^day-\d+\.json$/.test(file)) {
          found.push(`${level.name}/${unit}/${file}`.replace(/\\/g, '/'));
        }
      }
    }
  }
  return found.sort();
}

const RERUN = 'run: .venv/Scripts/python tools/make_index.py';

test('every lesson file on disk is listed in the index', async () => {
  const onDisk = await dayFilesOnDisk();
  const listed = index.days.map((d) => d.path).sort();
  const missing = onDisk.filter((p) => !listed.includes(p));
  assert.deepEqual(missing, [], `lesson files the app cannot see. ${RERUN}`);
});

test('every path in the index points at a file that exists', async () => {
  for (const d of index.days) {
    await assert.doesNotReject(
      () => readFile(path.join('content', d.path), 'utf8'),
      `day ${d.day} points at ${d.path}, which is not there. ${RERUN}`,
    );
  }
});

test('the index title and kind match the lesson file', async () => {
  for (const d of index.days) {
    const day = JSON.parse(await readFile(path.join('content', d.path), 'utf8'));
    assert.equal(d.title, day.title, `day ${d.day} title is out of date. ${RERUN}`);
    assert.equal(d.kind, day.kind ?? 'lesson', `day ${d.day} kind is out of date. ${RERUN}`);
    assert.equal(d.day, day.day, `${d.path} says day ${day.day}. ${RERUN}`);
  }
});

test('the days run 1..N with no gaps, so currentDay can never miss one', () => {
  const days = index.days.map((d) => d.day);
  assert.deepEqual(days, [...days].sort((a, b) => a - b), 'days are out of order');
  for (let i = 1; i < days.length; i++) {
    assert.equal(days[i], days[i - 1] + 1, `a gap between day ${days[i - 1]} and ${days[i]}`);
  }
  assert.equal(index.available.firstDay, days[0]);
  assert.equal(index.available.lastDay, days[days.length - 1]);
});

test('every listed unit covers days that exist', () => {
  const have = new Set(index.days.map((d) => d.day));
  for (const u of index.units) {
    const span = [];
    for (let d = u.firstDay; d <= u.lastDay; d++) span.push(d);
    const written = span.filter((d) => have.has(d));
    assert.ok(written.length, `unit ${u.unit} is listed but has no lessons. ${RERUN}`);
    assert.equal(u.written, written.length === span.length,
      `unit ${u.unit}'s "written" flag is wrong. ${RERUN}`);
  }
});

test('a unit the app has not been told about would fail this suite', async () => {
  // Guards the guard: if the comparison above were vacuous, this would pass
  // with an empty index, and the suite would never notice a forgotten unit.
  const onDisk = await dayFilesOnDisk();
  assert.ok(onDisk.length >= 21, `only ${onDisk.length} lesson files found`);
  assert.equal(index.days.length, onDisk.length);
});

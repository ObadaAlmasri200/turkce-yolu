/**
 * Validates every lesson file on disk against the schema of CLAUDE.md §5 and
 * the content rules of §10. This is the test that catches an authoring slip
 * before it reaches the phone, and it runs over whatever is in /content, so it
 * keeps working as A1 fills out.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { EXERCISE_TYPES } from '../js/exercise.js';
import { unitOfDay, dayInUnit, isUnitTestDay, levelOfDay } from '../js/progress.js';

const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));
const index = JSON.parse(readFileSync(path.join(CONTENT, 'index.json'), 'utf8'));

function load(entry) {
  return JSON.parse(readFileSync(path.join(CONTENT, entry.path), 'utf8'));
}

const lessons = index.days.map((entry) => ({ entry, data: load(entry) }));

/* ----------------------------------------------------------- the index -- */

test('the index lists a file for every day it claims', () => {
  for (const entry of index.days) {
    assert.ok(existsSync(path.join(CONTENT, entry.path)), `missing ${entry.path}`);
  }
});

test('the index covers its own available range with no holes', () => {
  const days = index.days.map((d) => d.day).sort((a, b) => a - b);
  assert.equal(days[0], index.available.firstDay);
  assert.equal(days[days.length - 1], index.available.lastDay);
  for (let i = 1; i < days.length; i++) {
    assert.equal(days[i], days[i - 1] + 1, `hole before day ${days[i]}`);
  }
});

test('no lesson file on disk is missing from the index', () => {
  const listed = new Set(index.days.map((d) => path.normalize(d.path)));
  const walk = (dir, base = '') => {
    for (const name of readdirSync(path.join(CONTENT, dir), { withFileTypes: true })) {
      const rel = path.join(base, name.name);
      if (name.isDirectory()) walk(path.join(dir, name.name), rel);
      else if (/^day-\d+\.json$/.test(name.name)) {
        assert.ok(listed.has(path.normalize(rel)), `${rel} is not in index.json`);
      }
    }
  };
  for (const level of index.levels) {
    if (existsSync(path.join(CONTENT, level.id))) walk(level.id, level.id);
  }
});

test('the index agrees with each file about day, title and kind', () => {
  for (const { entry, data } of lessons) {
    assert.equal(data.day, entry.day, entry.path);
    assert.equal(data.title, entry.title, entry.path);
    assert.equal(data.kind || 'lesson', entry.kind, entry.path);
  }
});

/* -------------------------------------------------------- the day files -- */

for (const { entry, data } of lessons) {
  const where = `day ${data.day}`;

  test(`${where}: has every field §5 requires`, () => {
    for (const field of ['id', 'level', 'unit', 'day', 'title', 'canDo', 'estMinutes']) {
      assert.ok(data[field] !== undefined && data[field] !== '', `${where} missing ${field}`);
    }
    assert.ok(data.canDo.length > 10, 'the can-do should be a sentence');
  });

  test(`${where}: id, level, unit and day agree with the curriculum map`, () => {
    assert.equal(data.unit, unitOfDay(data.day), `${where} is in unit ${unitOfDay(data.day)}`);
    assert.equal(data.level, levelOfDay(data.day).id);
    const u = String(data.unit).padStart(2, '0');
    const d = String(data.day).padStart(2, '0');
    assert.equal(data.id, `${data.level}-u${u}-d${d}`);
    assert.equal(entry.path, `${data.level}/unit-${u}/day-${d}.json`);
  });

  test(`${where}: the seventh day of a unit is the unit test, and only it`, () => {
    assert.equal((data.kind === 'unit-test'), isUnitTestDay(data.day),
      `${where} is day ${dayInUnit(data.day)} of its unit`);
  });

  test(`${where}: fits the 15-20 minute budget`, () => {
    assert.ok(data.estMinutes >= 14 && data.estMinutes <= 20, `estMinutes was ${data.estMinutes}`);
  });

  if (data.kind === 'unit-test') {
    test(`${where}: unit test is 20 questions at a 75% pass mark`, () => {
      assert.equal(data.test.length, 20);
      assert.equal(data.passMark, 0.75);
      assert.ok(data.review, 'a recap comes before the test');
      assert.ok(data.review.grammarRecap.length >= 3);
    });

    test(`${where}: the test includes listening and a typed sentence`, () => {
      const types = data.test.map((q) => q.type);
      assert.ok(types.includes('listen'), 'no listening question');
      assert.ok(types.includes('write'), 'no short typed sentence');
      assert.ok(types.filter((t) => t === 'choice').length >= 8);
    });

    test(`${where}: every test question is tagged, for the remedial lesson`, () => {
      for (const q of data.test) assert.ok(q.tag, `untagged: ${q.prompt}`);
    });
  } else {
    test(`${where}: has 7-10 new words, a grammar point, a dialogue and a quiz`, () => {
      assert.ok(data.vocab.length >= 7 && data.vocab.length <= 10, `${data.vocab.length} words`);
      assert.ok(data.grammar && data.grammar.point && data.grammar.explain);
      assert.ok(data.grammar.examples.length >= 3, '§6: ONE point, 3 examples');
      assert.ok(data.grammar.spotThePattern, '§6: 1 spot-the-pattern question');
      assert.ok(data.dialogue && data.dialogue.lines.length >= 5);
      assert.ok(data.dialogue.questions.length >= 2 && data.dialogue.questions.length <= 3);
      assert.equal(data.quiz.length, 5, '§6: 5 exit-quiz questions');
      assert.ok(data.exercises.length >= 5);
      assert.ok(data.speak.lines.length >= 2);
    });

    test(`${where}: the dialogue uses two voices, as §6 asks`, () => {
      const voices = new Set(data.dialogue.lines.map((l) => l.voice));
      const speakers = new Set(data.dialogue.lines.map((l) => l.speaker));
      for (const line of data.dialogue.lines) {
        assert.ok(['m', 'm2', 'f'].includes(line.voice), `bad voice: ${line.voice}`);
        assert.ok(line.speaker && line.tr && line.en);
      }
      // Two people must not share a voice, or the dialogue sounds like one
      // person answering himself.
      if (speakers.size > 1) {
        assert.ok(voices.size >= 2, `${where}: ${speakers.size} speakers share one voice`);
      }
    });

    test(`${where}: every vocab item is complete and checked`, () => {
      for (const v of data.vocab) {
        for (const field of ['tr', 'en', 'ar', 'ipa', 'audio', 'example', 'source', 'note']) {
          assert.ok(v[field] !== undefined, `${v.tr} missing ${field}`);
        }
        assert.equal(typeof v.arabicOrigin, 'boolean', `${v.tr}: arabicOrigin must be a boolean`);
        assert.equal(typeof v.falseFriend, 'boolean', `${v.tr}: falseFriend must be a boolean`);
        assert.ok(v.example.tr && v.example.en, `${v.tr}: the example needs both languages`);
        assert.equal(v.verified, true, `${v.tr} is not marked verified (§10)`);
      }
    });

    test(`${where}: an Arabic origin always names the Arabic word (§10)`, () => {
      // "No made-up etymologies. If the Arabic origin can't be confirmed, set
      // arabicOrigin: false."
      for (const v of data.vocab) {
        if (v.arabicOrigin) {
          assert.ok(v.arabicCognate, `${v.tr} claims an Arabic origin with no cognate`);
          assert.match(v.arabicCognate, /[\u0600-\u06FF]/, `${v.tr}: cognate is not Arabic script`);
          assert.ok(v.note && v.note.length > 10, `${v.tr}: an origin claim needs a note`);
        } else {
          assert.equal(v.arabicCognate, null, `${v.tr}: cognate without arabicOrigin`);
        }
      }
    });

    test(`${where}: no word is taught twice in the same lesson`, () => {
      const seen = new Set();
      for (const v of data.vocab) {
        assert.ok(!seen.has(v.tr), `${v.tr} appears twice`);
        seen.add(v.tr);
      }
    });

    test(`${where}: every exit-quiz ref points at a word already taught`, () => {
      // The ref names the SRS card a wrong answer should reset, so it may
      // legitimately be an earlier word the question builds on - but never a
      // word that has not been introduced yet.
      const taught = new Set();
      for (const { data: earlier } of lessons) {
        if (earlier.day > data.day) continue;
        for (const v of earlier.vocab || []) taught.add(v.tr);
      }
      for (const q of data.quiz) {
        assert.ok(q.ref, `a quiz question has no ref: ${q.prompt}`);
        assert.ok(taught.has(q.ref) || ['grammar', 'dialogue'].includes(q.ref),
          `${where}: quiz ref "${q.ref}" has not been taught by day ${data.day}`);
      }
    });
  }

  test(`${where}: every exercise is a type the player can render`, () => {
    const all = [...(data.exercises || []), ...(data.quiz || []), ...(data.test || [])];
    for (const ex of all) {
      assert.ok(EXERCISE_TYPES.includes(ex.type), `${where}: unknown type "${ex.type}"`);
      assert.ok(ex.prompt, `${where}: an exercise has no prompt`);
    }
  });

  test(`${where}: every answer is reachable`, () => {
    const all = [...(data.exercises || []), ...(data.quiz || []), ...(data.test || []),
      ...((data.dialogue && data.dialogue.questions) || []),
      ...(data.grammar && data.grammar.spotThePattern ? [data.grammar.spotThePattern] : [])];
    for (const ex of all) {
      if (ex.options && typeof ex.answer === 'number') {
        assert.ok(ex.answer >= 0 && ex.answer < ex.options.length,
          `${where}: answer ${ex.answer} is outside ${ex.options.length} options`);
        assert.equal(new Set(ex.options).size, ex.options.length,
          `${where}: duplicate options in "${ex.prompt}"`);
      }
      if (ex.type === 'type' || ex.type === 'listen') {
        const answers = ex.answers || [];
        if (ex.type === 'type') assert.ok(answers.length, `${where}: a type item with no answers`);
        for (const a of answers) assert.equal(typeof a, 'string');
      }
      if (ex.type === 'build') {
        assert.ok(ex.tokens && ex.tokens.length, `${where}: a build item with no tokens`);
        for (const word of ex.answer.split(' ')) {
          assert.ok(ex.tokens.includes(word),
            `${where}: "${word}" is in the answer but not among the tokens`);
        }
      }
      if (ex.type === 'suffix' && ex.options) {
        const hit = ex.options.some((o) => (ex.answers || []).includes(o));
        assert.ok(hit, `${where}: no suffix option matches an accepted answer`);
      }
      if (ex.type === 'match') {
        assert.ok(ex.pairs.length >= 3);
        for (const p of ex.pairs) assert.equal(p.length, 2);
      }
      if (ex.type === 'listen') {
        assert.ok(ex.text, `${where}: a listen item with nothing to say`);
      }
    }
  });
}

/* ------------------------------------------------------- across the set -- */

test('a word is introduced in exactly one lesson', () => {
  const firstSeen = new Map();
  for (const { data } of lessons) {
    for (const v of data.vocab || []) {
      assert.ok(!firstSeen.has(v.tr), `"${v.tr}" is introduced on day ${firstSeen.get(v.tr)} and again on day ${data.day}`);
      firstSeen.set(v.tr, data.day);
    }
  }
});

test('the written word count is in the range CURRICULUM.md plans', () => {
  const total = lessons.reduce((n, { data }) => n + (data.vocab ? data.vocab.length : 0), 0);
  // CURRICULUM.md plans 49 + 52 + 50 = 151 words for Units 1-3, test days
  // excluded. Widen this when a unit is added, and say what it is planned at.
  assert.ok(total >= 140 && total <= 162, `${total} words across days 1-21`);
});

test('every lesson points at the Maarif unit it follows', () => {
  // The books are followed for theme and grammar order only — the pointer is
  // so the book can be opened on the same topic (CLAUDE.md §5).
  for (const { data } of lessons) {
    assert.ok(data.maarif, `day ${data.day} has no Maarif pointer`);
    assert.match(data.maarif, /Maarif/);
  }
});

test('audio paths are consistent and inside /audio', () => {
  for (const { data } of lessons) {
    for (const v of data.vocab || []) {
      assert.match(v.audio, /^audio\/[a-z0-9]+\/[a-z0-9-]+\.mp3$/, `${v.tr}: ${v.audio}`);
    }
    for (const q of data.test || []) {
      if (q.audio) assert.match(q.audio, /^audio\/[a-z0-9]+\/[a-z0-9-]+\.mp3$/, q.audio);
    }
  }
});

test('frequency ranks were filled in from the real list', () => {
  let ranked = 0;
  let total = 0;
  for (const { data } of lessons) {
    for (const v of data.vocab || []) {
      total += 1;
      assert.ok('freqRank' in v, `${v.tr} has no freqRank field`);
      if (typeof v.freqRank === 'number') ranked += 1;
    }
  }
  assert.ok(ranked / total > 0.95, `only ${ranked}/${total} words are in the top 50k`);
});

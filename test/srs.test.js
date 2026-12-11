import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newCard, review, isDue, overdueRatio, selectDue, registerFailure,
  seedKnownCard, isMastered, GRADE, MIN_EF, DEFAULT_EF,
} from '../js/srs.js';

const TODAY = '2026-03-01';

test('a new card is due the day it is made', () => {
  const c = newCard('v:kitap', { kind: 'vocab', ref: 'kitap', on: TODAY });
  assert.equal(c.reps, 0);
  assert.equal(c.lapses, 0);
  assert.equal(c.ef, DEFAULT_EF);
  assert.equal(isDue(c, TODAY), true);
});

test('SM-2 interval ladder is 1, 6, then interval * EF', () => {
  let c = newCard('x', { on: TODAY });
  c = review(c, GRADE.GOOD, TODAY);
  assert.equal(c.interval, 1);
  assert.equal(c.due, '2026-03-02');

  c = review(c, GRADE.GOOD, c.due);
  assert.equal(c.interval, 6);
  assert.equal(c.due, '2026-03-08');

  const efAfterTwo = c.ef;
  c = review(c, GRADE.GOOD, c.due);
  assert.equal(c.interval, Math.round(6 * efAfterTwo));
});

test('a wrong answer resets reps and interval but keeps the card', () => {
  let c = newCard('x', { on: TODAY });
  c = review(c, GRADE.GOOD, TODAY);
  c = review(c, GRADE.GOOD, c.due);
  assert.equal(c.interval, 6);

  c = review(c, GRADE.WRONG, c.due);
  assert.equal(c.reps, 0);
  assert.equal(c.interval, 1);
  assert.equal(c.lapses, 1);
  assert.ok(c.ef < DEFAULT_EF);
});

test('ease factor never falls below 1.3', () => {
  let c = newCard('x', { on: TODAY });
  for (let i = 0; i < 25; i++) c = review(c, GRADE.AGAIN, TODAY);
  assert.equal(c.ef, MIN_EF);
});

test('EASY raises the ease factor, HARD lowers it', () => {
  const base = newCard('x', { on: TODAY });
  assert.ok(review(base, GRADE.EASY, TODAY).ef > DEFAULT_EF);
  assert.ok(review(base, GRADE.HARD, TODAY).ef < DEFAULT_EF);
});

test('review writes history and never mutates the input card', () => {
  const c = newCard('x', { on: TODAY });
  const copy = JSON.parse(JSON.stringify(c));
  const next = review(c, GRADE.GOOD, TODAY);
  assert.deepEqual(c, copy);
  assert.equal(next.history.length, 1);
  assert.equal(next.history[0].grade, GRADE.GOOD);
});

test('overdue ratio ranks lateness against the interval', () => {
  // A 1-day card two days late is more urgent than a 60-day card ten days late.
  const small = { ...newCard('a', { on: TODAY }), interval: 1, due: '2026-03-01' };
  const big = { ...newCard('b', { on: TODAY }), interval: 60, due: '2026-02-21' };
  assert.ok(overdueRatio(small, '2026-03-03') > overdueRatio(big, '2026-03-03'));
});

test('selectDue caps the queue and defers the rest, most overdue first', () => {
  const cards = {};
  for (let i = 0; i < 50; i++) {
    cards[`c${i}`] = { ...newCard(`c${i}`, { on: TODAY }), interval: 1, due: `2026-02-${String(10 + (i % 15)).padStart(2, '0')}` };
  }
  const { queue, deferred, dueTotal } = selectDue(cards, TODAY, 40);
  assert.equal(dueTotal, 50);
  assert.equal(queue.length, 40);
  assert.equal(deferred.length, 10);
  for (let i = 1; i < queue.length; i++) {
    assert.ok(overdueRatio(queue[i - 1], TODAY) >= overdueRatio(queue[i], TODAY));
  }
});

test('selectDue leaves future cards alone', () => {
  const cards = {
    soon: { ...newCard('soon', { on: TODAY }), due: '2026-03-05' },
    now: { ...newCard('now', { on: TODAY }), due: '2026-03-01' },
  };
  const { queue, dueTotal } = selectDue(cards, TODAY, 40);
  assert.equal(dueTotal, 1);
  assert.equal(queue[0].id, 'now');
});

test('a wrong quiz answer creates a card, due in the next warm-up', () => {
  // Not due again today: the quiz has just covered it. Interval 1 puts it in
  // the next session's review block, which is where re-learning belongs.
  const cards = registerFailure({}, 'v:kitap', TODAY, { kind: 'vocab', ref: 'kitap' });
  assert.ok(cards['v:kitap']);
  assert.equal(cards['v:kitap'].interval, 1);
  assert.equal(cards['v:kitap'].due, '2026-03-02');
  assert.equal(cards['v:kitap'].ref, 'kitap');
});

test('a wrong quiz answer resets a card that already exists', () => {
  let cards = { 'v:ev': { ...newCard('v:ev', { ref: 'ev', on: TODAY }), interval: 30, reps: 5, due: '2026-04-01' } };
  cards = registerFailure(cards, 'v:ev', TODAY, { kind: 'vocab', ref: 'ev' });
  assert.equal(cards['v:ev'].interval, 1);
  assert.equal(cards['v:ev'].reps, 0);
  assert.equal(cards['v:ev'].lapses, 1);
  assert.equal(cards['v:ev'].due, '2026-03-02');
});

test('seeded cards from the old notebook start part-learned, not new', () => {
  const c = seedKnownCard('v:merhaba', TODAY, { ref: 'merhaba', dueInDays: 1 });
  assert.ok(c.reps > 0);
  assert.ok(c.ef < DEFAULT_EF);
  assert.equal(c.due, '2026-03-02');
});

test('mastery needs both a long interval and several reps', () => {
  assert.equal(isMastered({ interval: 21, reps: 4 }), true);
  assert.equal(isMastered({ interval: 21, reps: 3 }), false);
  assert.equal(isMastered({ interval: 20, reps: 9 }), false);
});

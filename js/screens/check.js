/**
 * Runs a generated quiz — the comeback checks of CLAUDE.md §7, the pop quiz,
 * the placement check — and applies the band rule to the result.
 *
 * Same auto-save guarantee as a lesson: every answer is persisted as it is
 * given, under lessonInProgress with a synthetic id, so closing the app
 * mid-check resumes on the same question.
 */

import { el, clear, button, scrollTop, pct } from '../ui.js';
import { renderExercise } from '../exercise.js';
import { registerFailure } from '../srs.js';
import { applyRevisionCheck, applyCheckpoint, applyReplacement } from '../gaps.js';
import { completeNonLesson, firstDayOfUnit, unitOfDay } from '../progress.js';
import { vocabCardId } from '../blocks/items.js';
import { T } from '../strings.js';
import { dayKey } from '../clock.js';

export function runCheck(opts) {
  const {
    mount, session, player, questions, kind, plan,
    title, passMark = null, onFinish, todayKey = dayKey(),
  } = opts;

  const id = `${kind}:${todayKey}`;
  let index = 0;
  const results = [];
  let cards = { ...session.state.srsCards };

  const root = el('div', { class: 'player check' });
  const head = el('header', { class: 'player-head' });
  const stage = el('main', { class: 'stage' });
  root.appendChild(head);
  root.appendChild(stage);
  clear(mount).appendChild(root);

  // Resume: replay the stored answers into the tally, then continue.
  const lip = session.state.lessonInProgress;
  if (lip && lip.id === id) {
    for (const a of lip.answers) {
      const q = questions[a.itemIndex];
      results.push({ correct: a.correct, tag: a.itemId, unit: q ? q.unit : null, day: q ? q.day : null });
    }
    index = Math.min(lip.answers.length, questions.length);
  }

  function drawHead() {
    clear(head);
    head.appendChild(
      el('div', { class: 'head-row' },
        el('button', { type: 'button', class: 'btn ghost small', onclick: () => onFinish?.({ left: true }) }, T.common.back),
        el('span', { class: 'head-count' }, `${Math.min(index + 1, questions.length)}/${questions.length}`)),
    );
    head.appendChild(el('h1', { class: 'lesson-title' }, title));
  }

  function draw() {
    drawHead();
    clear(stage);
    if (index >= questions.length) {
      finish();
      return;
    }
    const q = questions[index];
    const at = index;
    stage.appendChild(
      renderExercise(q, {
        player,
        showArabic: session.state.settings.showArabic,
        onAnswer: async (result) => {
          results.push({ correct: result.correct, tag: q.tag || q.ref || null, unit: q.unit || null, day: q.day || null });
          await session.recordAnswer({
            blockIndex: 0, itemIndex: at, itemId: q.tag || q.ref || null,
            given: result.given ?? null, correct: Boolean(result.correct),
            almost: Boolean(result.almost), graded: true,
          });
          if (!result.correct && q.ref) {
            cards = registerFailure(cards, vocabCardId(q.ref), todayKey, { kind: 'vocab', ref: q.ref });
            await session.setSrsCards(cards);
          }
        },
        onNext: () => { index += 1; draw(); },
      }),
    );
    scrollTop();
  }

  /** The shape gaps.js expects: counts, not ratios. */
  function tally() {
    const correct = results.filter((r) => r.correct).length;
    const perUnit = {};
    const perDay = {};
    for (const r of results) {
      if (r.unit) {
        perUnit[r.unit] = perUnit[r.unit] || { correct: 0, total: 0 };
        perUnit[r.unit].total += 1;
        if (r.correct) perUnit[r.unit].correct += 1;
      }
      if (r.day) {
        perDay[r.day] = perDay[r.day] || { correct: 0, total: 0 };
        perDay[r.day].total += 1;
        if (r.correct) perDay[r.day].correct += 1;
      }
    }
    return {
      correct,
      total: results.length,
      ratio: results.length ? correct / results.length : 0,
      perUnit,
      perDay,
      failedTags: Array.from(new Set(results.filter((r) => !r.correct).map((r) => r.tag).filter(Boolean))),
    };
  }

  async function finish() {
    const result = tally();
    let outcome = { action: 'none' };

    await session.update((s) => {
      let next = { ...s, lessonInProgress: null };
      next = completeNonLesson(next, todayKey, kind, { score: result.ratio });

      if (kind === 'revision-check' && plan?.check) {
        const applied = applyRevisionCheck(next, plan, result, todayKey);
        outcome = applied.outcome;
        next = applied.state;
      } else if (kind === 'checkpoint' && plan?.checkpoint) {
        const applied = applyCheckpoint(next, plan, result, todayKey);
        outcome = applied.outcome;
        next = applied.state;
      } else if (kind === 'replacement' && plan?.replacement) {
        const applied = applyReplacement(next, plan, result, todayKey);
        outcome = applied.outcome;
        next = applied.state;
      } else if (kind === 'placement') {
        outcome = placementOutcome(result, next);
        next = {
          ...next,
          testResults: [...(next.testResults || []), {
            on: todayKey, kind: 'placement', correct: result.correct, total: result.total, ratio: result.ratio,
          }],
        };
      } else {
        // Pop quiz and anything else: record the score, reset the counter.
        next = {
          ...next,
          popQuizCounter: kind === 'pop-quiz' ? 0 : next.popQuizCounter,
          popQuizAt: kind === 'pop-quiz' ? null : next.popQuizAt,
          testResults: [...(next.testResults || []), {
            on: todayKey, kind, correct: result.correct, total: result.total,
            ratio: result.ratio, tags: result.failedTags,
          }],
        };
      }
      return next;
    });
    await session.flush();

    clear(head);
    clear(stage);
    stage.appendChild(renderOutcome({ kind, result, passMark, outcome, session, todayKey, onFinish }));
    scrollTop();
  }

  /**
   * Placement: propose the first day whose questions went badly; if everything
   * held up, propose the day after the last one tested. Nothing is applied
   * until he confirms (decision Q1 in docs/RESEARCH.md §5).
   */
  function placementOutcome(result, state) {
    const days = Object.entries(result.perDay)
      .map(([d, v]) => ({ day: Number(d), ratio: v.total ? v.correct / v.total : 0 }))
      .sort((a, b) => a.day - b.day);
    const shaky = days.find((d) => d.ratio < 0.6);
    const tested = days.length ? days[days.length - 1].day : 0;
    const proposedDay = shaky ? shaky.day : Math.max(tested + 1, 1);
    return {
      action: 'propose-resume',
      needsConfirmation: true,
      resumeDay: proposedDay,
      reason: shaky
        ? `Day ${shaky.day} scored ${pct(shaky.ratio)}, so that is the earliest thing worth doing properly.`
        : `Everything written so far held up, so you can start at Day ${proposedDay}.`,
      scores: days,
    };
  }

  session.startLesson(id, null).then(draw);
  return { destroy: () => clear(mount) };
}

function renderOutcome({ kind, result, passMark, outcome, session, todayKey, onFinish }) {
  const root = el('div', { class: 'card done' });
  root.appendChild(el('h2', null, T.check.result));
  root.appendChild(el('p', { class: 'score' }, `${result.correct}/${result.total} · ${pct(result.ratio)}`));

  if (passMark !== null) {
    root.appendChild(
      el('p', { class: result.ratio >= passMark ? 'right' : 'wrong' },
        result.ratio >= passMark
          ? T.check.passed(pct(passMark))
          : T.check.needed(pct(passMark))),
    );
  }
  if (outcome.message) root.appendChild(el('p', { class: 'outcome' }, outcome.message));

  // Pass or fail, finishing a revision day opens the next lesson (§7, as
  // amended 2026-12-26). A low score still queues a replay and says so.
  if (outcome.canUnlockNow) {
    root.appendChild(
      button(T.check.unlockToday, {
        class: 'btn',
        onclick: async () => {
          await session.update((s) => ({ ...s, unlockNewLessonFrom: todayKey }));
          onFinish?.({ unlockedNow: true });
        },
      }),
    );
  }

  // §7: a rollback or a resume day is PROPOSED with the scores, never applied
  // silently. "Never silently erase progress" — only currentDay moves.
  if (outcome.needsConfirmation) {
    const box = el('div', { class: 'confirm' });
    if (outcome.scores && outcome.scores.length) {
      box.appendChild(
        el('ul', { class: 'scores' },
          outcome.scores.map((s) =>
            el('li', null, s.unit != null ? T.check.unitScore(s.unit) : T.check.dayScore(s.day), pct(s.ratio ?? 0))),
        ),
      );
    }
    const targetDay = outcome.resumeDay ?? firstDayOfUnit(outcome.proposedUnit);
    const label = outcome.proposedUnit != null
      ? T.check.rollbackTo(outcome.proposedUnit, targetDay)
      : T.check.resumeAt(targetDay);
    box.appendChild(
      el('div', { class: 'row' },
        button(label, {
          class: 'btn primary',
          onclick: async () => {
            await session.update((s) => ({
              ...s,
              currentDay: targetDay,
              placementDone: true,
              rollbacks: targetDay < s.currentDay
                ? [...s.rollbacks, { on: todayKey, toDay: targetDay, from: s.currentDay, reason: kind }]
                : s.rollbacks,
            }));
            onFinish?.({ movedTo: targetDay });
          },
        }),
        button(T.check.keepGoing, {
          class: 'btn ghost',
          onclick: async () => {
            if (kind === 'placement') await session.update((s) => ({ ...s, placementDone: true }));
            onFinish?.({ declined: true });
          },
        })),
    );
    root.appendChild(box);
    return root;
  }

  root.appendChild(button(T.common.home, { class: 'btn primary', onclick: () => onFinish?.({ completed: true }) }));
  return root;
}

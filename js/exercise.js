/**
 * One exercise item, any type, rendered and graded.
 *
 * Every exercise type in the content JSON lands here: choice, type, suffix,
 * build, match, listen, write. The renderer reports the answer the moment it
 * is given (so §2's auto-save fires per answer, not per block) and then shows
 * feedback with a single Devam button.
 *
 *   renderExercise(ex, {
 *     player,                // js/audio.js Player
 *     onAnswer(result),      // called once, immediately on answering
 *     onNext(),              // called when the learner taps Devam
 *     showArabic,            // settings.showArabic
 *   })
 */

import { el, clear, answerField, button, shuffled } from './ui.js';
import { checkAnyAnswer, trLower } from './turkish.js';
import { T } from './strings.js';

export const EXERCISE_TYPES = ['choice', 'type', 'suffix', 'build', 'match', 'listen', 'write'];

export function renderExercise(ex, ctx) {
  const root = el('div', { class: 'ex', dataset: { type: ex.type } });
  const prompt = el('p', { class: 'ex-prompt' }, ex.prompt);
  root.appendChild(prompt);
  const body = el('div', { class: 'ex-body' });
  root.appendChild(body);
  const feedback = el('div', { class: 'ex-feedback', 'aria-live': 'polite' });
  root.appendChild(feedback);

  let answered = false;

  /** Grade once, show feedback, offer Devam. */
  function settle(result) {
    if (answered) return;
    answered = true;
    body.querySelectorAll('button, input').forEach((n) => {
      n.disabled = true;
    });
    ctx.onAnswer?.(result);
    renderFeedback(feedback, result, ex, ctx);
  }

  const builders = {
    choice: buildChoice,
    type: buildType,
    suffix: buildSuffix,
    build: buildBuild,
    match: buildMatch,
    listen: buildListen,
    write: buildWrite,
  };
  const builder = builders[ex.type];
  if (!builder) {
    body.appendChild(el('p', { class: 'warn' }, `Unsupported exercise type: ${ex.type}`));
    settle({ correct: true, almost: false, given: '', skipped: true });
  } else {
    builder(body, ex, ctx, settle);
  }
  return root;
}

function renderFeedback(node, result, ex, ctx) {
  clear(node);
  const cls = result.correct ? (result.almost ? 'almost' : 'right') : 'wrong';
  const headline = result.selfAssessed
    ? T.exercise.saved
    : result.correct
      ? result.almost
        ? T.exercise.almostSpelling
        : T.exercise.rightBang
      : T.exercise.wrong;
  node.className = `ex-feedback ${cls}`;
  node.appendChild(el('p', { class: 'fb-head' }, headline));
  if (result.almost && result.expected) {
    node.appendChild(el('p', { class: 'fb-expected' }, T.exercise.youWrote, el('b', null, result.given), T.exercise.youWroteItIs, el('b', null, result.expected)));
  } else if (!result.correct && result.expected) {
    node.appendChild(el('p', { class: 'fb-expected' }, T.exercise.theAnswerWas, el('b', null, result.expected)));
  }
  if (ex.explain) node.appendChild(el('p', { class: 'fb-explain' }, ex.explain));
  node.appendChild(button(T.common.continue, { class: 'btn primary', onclick: () => ctx.onNext?.() }));
}

/* ---------------------------------------------------------------- choice -- */

function buildChoice(body, ex, ctx, settle) {
  const options = ex.options.map((label, index) => ({ label, index }));
  const order = ex.keepOrder ? options : shuffled(options);
  for (const opt of order) {
    body.appendChild(
      button(opt.label, {
        class: 'btn option',
        onclick: () =>
          settle({
            correct: opt.index === ex.answer,
            almost: false,
            given: opt.label,
            expected: ex.options[ex.answer],
          }),
      }),
    );
  }
}

/* ------------------------------------------------------------------ type -- */

function buildType(body, ex, ctx, settle) {
  const field = answerField({ placeholder: T.exercise.typeHere, onEnter: check });
  body.appendChild(field);
  if (ex.hint) body.appendChild(el('p', { class: 'hint' }, ex.hint));
  const go = button(T.exercise.check, { class: 'btn primary', onclick: check });
  body.appendChild(go);

  function check() {
    const given = field.input.value.trim();
    if (!given) return;
    const verdict = checkAnyAnswer(given, ex.answers);
    settle({
      correct: verdict.ok,
      almost: Boolean(verdict.almost),
      given,
      expected: verdict.expected || ex.answers[0],
    });
  }
}

/* ---------------------------------------------------------------- suffix -- */

/**
 * A fill-the-suffix item. The options are the competing harmony forms, so the
 * learner picks rather than types — this is a pattern drill, not a spelling
 * one. Falls back to a text field when no options are given.
 */
function buildSuffix(body, ex, ctx, settle) {
  if (!ex.options || !ex.options.length) return buildType(body, ex, ctx, settle);
  const accepted = ex.answers.map((a) => trLower(a));
  for (const opt of ex.options) {
    body.appendChild(
      button(`-${opt}`, {
        class: 'btn option suffix',
        onclick: () =>
          settle({
            correct: accepted.includes(trLower(opt)),
            almost: false,
            given: opt,
            expected: ex.answers[0],
          }),
      }),
    );
  }
}

/* ----------------------------------------------------------------- build -- */

/** Tap words in order to build a sentence. */
function buildBuild(body, ex, ctx, settle) {
  const line = el('div', { class: 'build-line', 'aria-live': 'polite' });
  const bank = el('div', { class: 'build-bank' });
  const picked = [];
  body.appendChild(line);
  body.appendChild(bank);

  for (const token of shuffled(ex.tokens)) {
    const chip = button(token, {
      class: 'btn chip',
      onclick: () => {
        picked.push(token);
        chip.disabled = true;
        chip.classList.add('used');
        draw();
      },
    });
    bank.appendChild(chip);
  }

  const undo = button(T.exercise.undo, { class: 'btn ghost', onclick: () => {
    const last = picked.pop();
    if (!last) return;
    const chip = Array.from(bank.children).find((c) => c.textContent === last && c.disabled);
    if (chip) {
      chip.disabled = false;
      chip.classList.remove('used');
    }
    draw();
  } });
  const go = button(T.exercise.check, { class: 'btn primary', onclick: check });
  body.appendChild(el('div', { class: 'row' }, undo, go));

  function draw() {
    clear(line);
    line.appendChild(el('span', null, picked.join(' ') || '…'));
  }
  draw();

  function check() {
    const given = picked.join(' ');
    if (!given) return;
    const verdict = checkAnyAnswer(given, [ex.answer]);
    settle({
      correct: verdict.ok,
      almost: Boolean(verdict.almost),
      given,
      expected: ex.answer,
    });
  }
}

/* ----------------------------------------------------------------- match -- */

/** Tap a left item, then its partner on the right. */
function buildMatch(body, ex, ctx, settle) {
  const left = el('div', { class: 'match-col' });
  const right = el('div', { class: 'match-col' });
  body.appendChild(el('div', { class: 'match' }, left, right));

  const pairs = ex.pairs;
  let selected = null;
  let solved = 0;
  let mistakes = 0;

  const leftButtons = new Map();
  pairs.forEach(([a], i) => {
    const b = button(a, {
      class: 'btn option',
      onclick: () => {
        if (selected) selected.el.classList.remove('picked');
        selected = { index: i, el: b };
        b.classList.add('picked');
      },
    });
    leftButtons.set(i, b);
    left.appendChild(b);
  });

  shuffled(pairs.map(([, b], i) => ({ label: b, index: i }))).forEach((item) => {
    const b = button(item.label, {
      class: 'btn option',
      onclick: () => {
        if (!selected) return;
        if (selected.index === item.index) {
          solved += 1;
          b.disabled = true;
          b.classList.add('solved');
          const partner = leftButtons.get(item.index);
          partner.disabled = true;
          partner.classList.remove('picked');
          partner.classList.add('solved');
          selected = null;
          if (solved === pairs.length) {
            settle({
              correct: mistakes === 0,
              almost: mistakes > 0 && mistakes <= 1,
              given: `${pairs.length} matched, ${mistakes} wrong`,
              expected: null,
              mistakes,
            });
          }
        } else {
          mistakes += 1;
          b.classList.add('shake');
          setTimeout(() => b.classList.remove('shake'), 400);
          selected.el.classList.remove('picked');
          selected = null;
        }
      },
    });
    right.appendChild(b);
  });
}

/* ---------------------------------------------------------------- listen -- */

/** Hear it, type it. No text shown until the answer is in. */
function buildListen(body, ex, ctx, settle) {
  let plays = 0;
  const play = button(T.common.listen, {
    class: 'btn primary big',
    onclick: async () => {
      plays += 1;
      await ctx.player?.play(ex.audio, ex.text);
    },
  });
  body.appendChild(play);
  const field = answerField({ placeholder: T.exercise.typeWhatYouHear, onEnter: check });
  body.appendChild(field);
  body.appendChild(button(T.exercise.check, { class: 'btn', onclick: check }));

  function check() {
    const given = field.input.value.trim();
    if (!given) return;
    const verdict = checkAnyAnswer(given, ex.answers && ex.answers.length ? ex.answers : [ex.text]);
    settle({
      correct: verdict.ok,
      almost: Boolean(verdict.almost),
      given,
      expected: ex.text,
      plays,
    });
  }
}

/* ----------------------------------------------------------------- write -- */

/**
 * A short typed sentence. If the item lists acceptable answers we grade it;
 * if it is marked selfAssessed we show a rubric and let the learner judge,
 * which is the honest option for open writing (CLAUDE.md §8 unit tests include
 * "one short typed sentence").
 */
function buildWrite(body, ex, ctx, settle) {
  const field = answerField({ placeholder: T.exercise.writeASentence });
  field.input.setAttribute('enterkeyhint', 'enter');
  body.appendChild(field);

  if (ex.selfAssessed || !ex.answers || !ex.answers.length) {
    body.appendChild(
      button(T.exercise.submit, {
        class: 'btn primary',
        onclick: () => {
          const given = field.input.value.trim();
          if (!given) return;
          clear(body);
          body.appendChild(el('p', { class: 'given' }, T.exercise.youWrote, el('b', null, given)));
          if (ex.sample) body.appendChild(el('p', { class: 'sample' }, T.exercise.example, el('b', null, ex.sample)));
          if (ex.rubric) {
            body.appendChild(
              el('ul', { class: 'rubric' }, ex.rubric.map((r) => el('li', null, r))),
            );
          }
          body.appendChild(el('p', { class: 'hint' }, T.exercise.rateYourself));
          const row = el('div', { class: 'row' });
          const rate = (score, label) =>
            button(label, {
              class: 'btn option',
              onclick: () =>
                settle({
                  correct: score >= 0.5,
                  almost: score === 0.5,
                  given,
                  expected: ex.sample || null,
                  selfAssessed: true,
                  score,
                }),
            });
          row.appendChild(rate(1, T.common.correct));
          row.appendChild(rate(0.5, T.common.almost));
          row.appendChild(rate(0, T.common.wrong));
          body.appendChild(row);
        },
      }),
    );
    return;
  }

  body.appendChild(
    button(T.exercise.check, {
      class: 'btn primary',
      onclick: () => {
        const given = field.input.value.trim();
        if (!given) return;
        const verdict = checkAnyAnswer(given, ex.answers);
        settle({
          correct: verdict.ok,
          almost: Boolean(verdict.almost),
          given,
          expected: ex.sample || ex.answers[0],
        });
      },
    }),
  );
}

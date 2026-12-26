/**
 * Progress (CLAUDE.md §9.3): calendar heatmap, per-level %, words learned and
 * mastered, quiz/test history, weakest topics.
 */

import { el, pct } from '../ui.js';
import { renderProgressBars } from './home.js';
import { wordsLearned, accuracy, allScores, weakestUnits, TOTAL_DAYS } from '../progress.js';
import { isMastered } from '../srs.js';
import { dayKey, parseDayKey, addDays } from '../clock.js';
import { T } from '../strings.js';

export function renderProgress({ session, todayKey = dayKey() }) {
  const s = session.state;
  const root = el('div', { class: 'screen progress' });
  root.appendChild(el('h1', null, T.progress.title));

  root.appendChild(renderProgressBars(s));
  root.appendChild(renderHeatmap(s, todayKey));

  const cards = Object.values(s.srsCards || {});
  const scored = allScores(s);
  root.appendChild(
    el('section', { class: 'card stats wide' },
      stat(String(wordsLearned(s.srsCards)), T.progress.wordsSeen),
      stat(String(cards.filter(isMastered).length), T.progress.mastered),
      stat(String(s.completedDays.length), T.progress.lessonsDone),
      stat(scored.length ? pct(accuracy(scored)) : '—', T.progress.accuracy),
      stat(String(s.streak || 0), T.progress.streak),
      stat(`${Math.round((s.completedDays.length / TOTAL_DAYS) * 100)}%`, T.progress.journey)),
  );

  const weak = weakestUnits(scored, 3);
  if (weak.length) {
    root.appendChild(
      el('section', { class: 'card' },
        el('h2', null, T.progress.weakest),
        el('ul', { class: 'weak' },
          weak.map((w) => el('li', null, T.progress.unitLabel(w.unit), el('b', null, pct(w.ratio ?? 0)))))),
    );
  }

  const tests = (s.testResults || []).slice().reverse();
  if (tests.length) {
    root.appendChild(
      el('section', { class: 'card' },
        el('h2', null, T.progress.testHistory),
        el('table', { class: 'history' },
          el('tbody', null,
            tests.slice(0, 30).map((t) =>
              el('tr', null,
                el('td', null, t.on),
                el('td', null, label(t)),
                el('td', { class: scoreClass(t) }, scoreText(t)))))))
    );
  } else {
    root.appendChild(el('p', { class: 'hint' }, T.progress.noTests));
  }

  return root;
}

function label(t) {
  const names = {
    'unit-test': T.progress.kindUnitTest,
    'revision-check': T.progress.kindRevision,
    checkpoint: T.progress.kindCheckpoint,
    replacement: T.progress.kindReplacement,
    placement: T.progress.kindPlacement,
    'pop-quiz': T.progress.kindPopQuiz,
    'level-exam': T.progress.kindLevelExam,
  };
  const base = names[t.kind] || t.kind;
  return t.unit ? T.progress.withUnit(base, t.unit) : base;
}

function ratioOf(t) {
  if (typeof t.ratio === 'number') return t.ratio;
  if (typeof t.score === 'number') return t.score;
  if (t.total) return t.correct / t.total;
  return null;
}

function scoreText(t) {
  const r = ratioOf(t);
  if (r === null) return '—';
  return t.total ? `${t.correct}/${t.total} · ${pct(r)}` : pct(r);
}

function scoreClass(t) {
  const r = ratioOf(t);
  if (r === null) return '';
  return r >= 0.75 ? 'right' : r >= 0.6 ? 'almost' : 'wrong';
}

function stat(value, label) {
  return el('div', { class: 'stat' }, el('span', { class: 'v' }, value), el('span', { class: 'l' }, label));
}

/**
 * A 12-week heatmap ending today. Counts sessions, not lessons, so a revision
 * day still shows up — the point is "did I turn up".
 */
function renderHeatmap(s, todayKey) {
  const WEEKS = 12;
  const counts = new Map();
  for (const e of s.sessionLog || []) {
    counts.set(e.on, (counts.get(e.on) || 0) + 1);
  }
  // Walk back to the Monday that starts the window.
  const today = parseDayKey(todayKey);
  const weekday = (today.getDay() + 6) % 7; // Monday = 0
  let cursor = addDays(todayKey, -(weekday + (WEEKS - 1) * 7));

  const grid = el('div', { class: 'heat' });
  for (let w = 0; w < WEEKS; w++) {
    const col = el('div', { class: 'heat-col' });
    for (let d = 0; d < 7; d++) {
      const key = cursor;
      const n = counts.get(key) || 0;
      const future = key > todayKey;
      col.appendChild(
        el('span', {
          class: `cell ${future ? 'future' : `n${Math.min(n, 3)}`}`,
          title: `${key}${n ? ` · ${n}` : ''}`,
        }),
      );
      cursor = addDays(cursor, 1);
    }
    grid.appendChild(col);
  }
  return el('section', { class: 'card' },
    el('h2', null, T.progress.last12Weeks),
    grid,
    el('p', { class: 'hint' }, T.progress.heatmapHint));
}

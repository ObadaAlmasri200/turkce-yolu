/**
 * The hidden debug panel (CLAUDE.md §11 step 3): tap the version number five
 * times to open it. Its main job is the fake clock, so missed-day behaviour
 * can be tested on the phone without waiting days.
 */

import { el, clear, button, answerField } from './ui.js';
import { setFakeNow, clearFakeNow, isFake, dayKey, addDays, now } from './clock.js';
import { planSession } from './gaps.js';
import { exportBackup } from './state.js';
import { forgetMissing } from './audio.js';
import { T } from './strings.js';

const TAPS_NEEDED = 5;
const TAP_WINDOW = 2500;

/** Wire a version button to the panel. Returns the tap handler. */
export function versionTapper(open) {
  let taps = [];
  return () => {
    const ts = Date.now();
    taps = taps.filter((t) => ts - t < TAP_WINDOW);
    taps.push(ts);
    if (taps.length >= TAPS_NEEDED) {
      taps = [];
      open();
    }
  };
}

export function renderDebug({ session, onClose, onReload }) {
  const root = el('div', { class: 'screen debug' });
  root.appendChild(
    el('div', { class: 'head-row' },
      el('h1', null, 'Debug'),
      button(T.settings.closeDebug, { class: 'btn ghost small', onclick: () => onClose?.() })),
  );

  const s = session.state;
  const today = dayKey();

  /* ----------------------------------------------------------- fake clock -- */
  const clockBox = el('section', { class: 'card' });
  clockBox.appendChild(el('h2', null, 'Fake clock'));
  clockBox.appendChild(
    el('p', { class: isFake() ? 'warn' : 'hint' },
      isFake() ? `Fake "today" is ${today}.` : `Real today is ${today}.`),
  );
  const field = answerField({ placeholder: 'YYYY-MM-DD' });
  field.input.value = today;
  clockBox.appendChild(field);
  clockBox.appendChild(
    el('div', { class: 'row' },
      button('Set', {
        class: 'btn primary',
        onclick: () => {
          const value = field.input.value.trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
          // Noon, so a timezone shift cannot roll the day over.
          setFakeNow(`${value}T12:00:00`);
          onReload?.();
        },
      }),
      button(T.debug.backToRealClock, {
        class: 'btn',
        onclick: () => { clearFakeNow(); onReload?.(); },
      })),
  );
  const jumps = el('div', { class: 'row' });
  for (const n of [1, 2, 3, 4, 7, 8, 21, 22, 30]) {
    jumps.appendChild(
      button(`+${n}g`, {
        class: 'btn chip',
        onclick: () => {
          setFakeNow(`${addDays(today, n)}T12:00:00`);
          onReload?.();
        },
      }),
    );
  }
  clockBox.appendChild(el('p', { class: 'hint' }, T.debug.jumpHint));
  clockBox.appendChild(jumps);
  root.appendChild(clockBox);

  /* ----------------------------------------------------------------- plan -- */
  const plan = planSession(s, today);
  root.appendChild(
    el('section', { class: 'card' },
      el('h2', null, 'planSession(today)'),
      el('pre', { class: 'dump' }, JSON.stringify({
        gap: plan.gap,
        band: plan.band,
        newLesson: plan.newLesson,
        trimLesson: plan.trimLesson,
        reviewCap: plan.reviewCap,
        reviewMinutes: plan.reviewMinutes,
        due: plan.review.queue.length,
        deferred: plan.review.deferred.length,
        headline: plan.headline,
      }, null, 2))),
  );

  /* ---------------------------------------------------------------- state -- */
  const stateBox = el('section', { class: 'card' });
  stateBox.appendChild(el('h2', null, 'State'));
  stateBox.appendChild(
    el('pre', { class: 'dump' }, JSON.stringify({
      currentDay: s.currentDay,
      completedDays: s.completedDays,
      streak: s.streak,
      lastSessionDate: s.lastSessionDate,
      placementDone: s.placementDone,
      unlockNewLessonFrom: s.unlockNewLessonFrom,
      replayDay: s.replayDay,
      remedial: s.remedial,
      popQuiz: [s.popQuizCounter, s.popQuizAt],
      cards: Object.keys(s.srsCards).length,
      inProgress: s.lessonInProgress
        ? { id: s.lessonInProgress.id, block: s.lessonInProgress.blockIndex, item: s.lessonInProgress.itemIndex, answers: s.lessonInProgress.answers.length }
        : null,
      saves: session.saveCount,
      lastSaveError: session.lastSaveError ? String(session.lastSaveError) : null,
    }, null, 2)),
  );
  root.appendChild(stateBox);

  /* ----------------------------------------------------------- jump a day -- */
  const jumpBox = el('section', { class: 'card' });
  jumpBox.appendChild(el('h2', null, 'Set day'));
  const dayField = answerField({ placeholder: '1–294' });
  dayField.input.value = String(s.currentDay);
  jumpBox.appendChild(dayField);
  jumpBox.appendChild(
    el('div', { class: 'row' },
      button('currentDay = …', {
        class: 'btn',
        onclick: async () => {
          const n = Number(dayField.input.value);
          if (!Number.isFinite(n) || n < 1) return;
          await session.update((st) => ({ ...st, currentDay: Math.floor(n) }));
          onReload?.();
        },
      }),
      button('Mark 1..N done', {
        class: 'btn',
        onclick: async () => {
          const n = Math.floor(Number(dayField.input.value));
          if (!Number.isFinite(n) || n < 1) return;
          const days = [];
          for (let d = 1; d <= n; d++) days.push(d);
          await session.update((st) => ({
            ...st,
            completedDays: days,
            currentDay: n + 1,
            placementDone: true,
            lastSessionDate: today,
            sessionDates: [...new Set([...(st.sessionDates || []), today])].sort(),
            sessionLog: [...(st.sessionLog || []), ...days.map((d) => ({ on: today, kind: 'lesson', day: d, score: 0.9 }))],
          }));
          onReload?.();
        },
      })),
  );
  root.appendChild(jumpBox);

  /* ---------------------------------------------------------------- tools -- */
  root.appendChild(
    el('section', { class: 'card' },
      el('h2', null, 'Tools'),
      el('div', { class: 'row' },
        button('placementDone = true', {
          class: 'btn',
          onclick: async () => { await session.update((st) => ({ ...st, placementDone: true })); onReload?.(); },
        }),
        button('placementDone = false', {
          class: 'btn',
          onclick: async () => { await session.update((st) => ({ ...st, placementDone: false })); onReload?.(); },
        }),
        button('Clear in-progress', {
          class: 'btn',
          onclick: async () => { await session.update((st) => ({ ...st, lessonInProgress: null })); onReload?.(); },
        }),
        button('Make all cards due', {
          class: 'btn',
          onclick: async () => {
            const cards = Object.fromEntries(
              Object.entries(session.state.srsCards).map(([k, c]) => [k, { ...c, due: today }]),
            );
            await session.setSrsCards(cards);
            onReload?.();
          },
        }),
        button('Forget missing audio', { class: 'btn', onclick: () => forgetMissing() }),
        button('Log full state', {
          class: 'btn',
          onclick: () => {
            // eslint-disable-next-line no-console
            console.log(exportBackup(session.state));
          },
        }))),
  );

  root.appendChild(el('p', { class: 'hint' }, `now() = ${new Date(now()).toISOString()}`));
  return root;
}

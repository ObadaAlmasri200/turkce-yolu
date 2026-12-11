/**
 * Home (CLAUDE.md §9.1): one big button, today's estimate, streak, the three
 * level bars and the overall journey percentage — plus whatever the comeback
 * band says about today.
 */

import { el, button, pct } from '../ui.js';
import { LEVELS, TOTAL_DAYS, levelProgress, unitOfDay, canStartNewLesson, isUnitTestDay } from '../progress.js';
import { wordsLearned, accuracy, allScores } from '../progress.js';
import { isMastered } from '../srs.js';
import { APP_VERSION } from '../state.js';
import { isFake } from '../clock.js';

const BAND_ACTION = {
  normal: 'lesson',
  light: 'lesson',
  recap: 'lesson',
  revision: 'revision',
  checkpoint: 'checkpoint',
  replacement: 'replacement',
  placement: 'placement',
};

export function renderHome({ session, plan, go, todayKey, onVersionTap, contentAvailable }) {
  const s = session.state;
  const root = el('div', { class: 'screen home' });

  if (isFake()) {
    root.appendChild(el('div', { class: 'banner debug-banner' }, `Debug clock: ${todayKey}`));
  }

  root.appendChild(
    el('header', { class: 'home-head' },
      el('h1', null, 'Türkçe Yolu'),
      el('div', { class: 'streak' },
        el('span', { class: 'flame' }, '🔥'),
        el('span', { class: 'n' }, String(s.streak || 0)),
        el('span', { class: 'unit' }, s.streak === 1 ? 'gün' : 'gün'))),
  );

  const lip = s.lessonInProgress;
  const resuming = lip && lip.day === plan.newLesson;
  const gate = canStartNewLesson(s, todayKey);
  const action = BAND_ACTION[plan.band] || 'lesson';

  const card = el('section', { class: 'card today' });
  card.appendChild(el('p', { class: 'kicker' }, plan.headline));
  card.appendChild(el('p', { class: 'detail' }, plan.detail));

  if (action === 'lesson' && plan.newLesson) {
    const day = plan.newLesson;
    const written = contentAvailable && day <= contentAvailable.lastDay;
    if (!written) {
      card.appendChild(
        el('p', { class: 'warn' },
          `Day ${day} is not written yet — content currently runs to Day ${contentAvailable ? contentAvailable.lastDay : 0}. ` +
          'Review is still available.'),
      );
      card.appendChild(button('Tekrar yap · Review', { class: 'btn primary big', onclick: () => go('review') }));
    } else if (!gate.ok && !resuming) {
      card.appendChild(el('p', { class: 'warn' }, gateMessage(gate)));
      card.appendChild(button('Tekrar yap · Review', { class: 'btn primary big', onclick: () => go('review') }));
    } else {
      const label = resuming
        ? `Gün ${day} devam — ${progressOfLesson(lip)}`
        : `Gün ${day}'e başla`;
      card.appendChild(button(label, { class: 'btn primary big', onclick: () => go('lesson', { day }) }));
      const mins = estimateMinutes(plan, day);
      card.appendChild(el('p', { class: 'est' }, `≈ ${mins} dakika · ${isUnitTestDay(day) ? 'ünite testi' : 'ders'}`));
    }
  } else if (action === 'revision') {
    card.appendChild(button('Tekrar gününe başla', { class: 'btn primary big', onclick: () => go('revision') }));
    card.appendChild(el('p', { class: 'est' }, '≈ 15 dakika · 10 soruluk kontrol'));
  } else if (action === 'checkpoint') {
    card.appendChild(button('Kontrol testine başla', { class: 'btn primary big', onclick: () => go('checkpoint') }));
    card.appendChild(el('p', { class: 'est' }, '≈ 18 dakika · 20 soru'));
  } else if (action === 'replacement') {
    card.appendChild(button('Yeniden yerleştirme testi', { class: 'btn primary big', onclick: () => go('replacement') }));
  } else if (action === 'placement') {
    card.appendChild(button('Yerleştirme testine başla', { class: 'btn primary big', onclick: () => go('placement') }));
    card.appendChild(el('p', { class: 'est' }, '≈ 10 dakika · nothing is saved as "done" by this'));
  }

  if (plan.review && plan.review.dueTotal > 0) {
    card.appendChild(
      el('p', { class: 'due' },
        `${plan.review.queue.length} kart bugün hazır`,
        plan.review.deferred.length ? ` (+${plan.review.deferred.length} sonraya bırakıldı)` : ''),
    );
  }
  root.appendChild(card);

  if (s.remedial) {
    root.appendChild(
      el('section', { class: 'card remedial' },
        el('p', { class: 'kicker' }, 'Telafi · remedial'),
        el('p', null, `Unit ${s.remedial.unit}'s test came in below 75%. Weakest topics: ${s.remedial.tags.join(', ') || '—'}.`),
        button('Telafi tekrarı yap', { class: 'btn', onclick: () => go('remedial') })),
    );
  }

  if (s.replayDay) {
    root.appendChild(
      el('section', { class: 'card remedial' },
        el('p', { class: 'kicker' }, 'Tekrar · replay'),
        el('p', null, `Day ${s.replayDay} scored weakest, so it is queued before anything new.`),
        button(`Gün ${s.replayDay}'i tekrar et`, { class: 'btn', onclick: () => go('lesson', { day: s.replayDay, replay: true }) })),
    );
  }

  root.appendChild(renderProgressBars(s));

  const cards = Object.values(s.srsCards || {});
  const scored = allScores(s);
  root.appendChild(
    el('section', { class: 'card stats' },
      stat(String(wordsLearned(s.srsCards)), 'kelime'),
      stat(String(cards.filter(isMastered).length), 'pekişti'),
      stat(scored.length ? pct(accuracy(scored)) : '—', 'doğruluk'),
      stat(String(s.completedDays.length), 'ders')),
  );

  root.appendChild(
    el('footer', { class: 'home-foot' },
      el('button', {
        type: 'button', class: 'version', onclick: () => onVersionTap?.(),
      }, `v${APP_VERSION}`)),
  );
  return root;
}

function stat(value, label) {
  return el('div', { class: 'stat' }, el('span', { class: 'v' }, value), el('span', { class: 'l' }, label));
}

function gateMessage(gate) {
  if (gate.reason === 'daily-limit') {
    return `Today's lesson is done (${gate.doneToday}/${gate.allowance}). Extra review is always open; Settings can unlock one more lesson a day.`;
  }
  if (gate.reason === 'locked-until') return `New lessons unlock on ${gate.until}.`;
  if (gate.reason === 'course-complete') return 'Every written day is finished.';
  return 'No new lesson right now.';
}

function progressOfLesson(lip) {
  if (typeof lip.progress === 'number' && lip.progress > 0) {
    return `%${Math.round(lip.progress * 100)} bitti`;
  }
  const answered = (lip.answers || []).length;
  return answered ? `${answered} cevap verildi` : 'başlandı';
}

function estimateMinutes(plan, day) {
  const base = isUnitTestDay(day) ? 18 : 17;
  const reviewExtra = Math.round(((plan.reviewMinutes || 5) - 5) / 2);
  const trim = plan.trimLesson ? -3 : 0;
  return Math.max(10, base + reviewExtra + trim);
}

export function renderProgressBars(s) {
  const levels = levelProgress(s.completedDays);
  const overall = s.completedDays.filter((d) => d <= TOTAL_DAYS).length / TOTAL_DAYS;
  const box = el('section', { class: 'card levels' });
  for (const level of LEVELS) {
    const p = levels[level.id] || 0;
    box.appendChild(
      el('div', { class: 'levelrow' },
        el('span', { class: 'lvl' }, level.label),
        el('div', { class: 'track' }, el('div', { class: `fill ${level.id}`, style: `width:${pct(p)}` })),
        el('span', { class: 'val' }, pct(p))),
    );
  }
  box.appendChild(
    el('div', { class: 'levelrow overall' },
      el('span', { class: 'lvl' }, 'Yol'),
      el('div', { class: 'track' }, el('div', { class: 'fill all', style: `width:${pct(overall)}` })),
      el('span', { class: 'val' }, pct(overall))),
  );
  box.appendChild(el('p', { class: 'hint' }, `Gün ${Math.min(s.currentDay, TOTAL_DAYS)} / ${TOTAL_DAYS} · Ünite ${unitOfDay(Math.min(s.currentDay, TOTAL_DAYS))} / 42`));
  return box;
}

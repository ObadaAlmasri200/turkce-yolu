/**
 * Review (CLAUDE.md §9.4): free spaced-repetition review, plus a searchable
 * word list with an Arabic-origin filter.
 */

import { el, clear, button, answerField, pct } from '../ui.js';
import { selectDue, review as reviewCard, isDue, isMastered, GRADE } from '../srs.js';
import { vocabThrough } from '../content.js';
import { trLower } from '../turkish.js';
import { dayKey } from '../clock.js';
import { lineAudio } from '../audiokey.js';
import { T } from '../strings.js';

export function renderReview({ session, player, todayKey = dayKey(), go }) {
  const root = el('div', { class: 'screen review' });
  root.appendChild(el('h1', null, T.review.title));

  const s = session.state;
  const cards = s.srsCards || {};
  const { queue, dueTotal, deferred } = selectDue(cards, todayKey, 40);

  const panel = el('section', { class: 'card' });
  panel.appendChild(el('p', { class: 'kicker' }, T.review.freeReview));
  panel.appendChild(
    el('p', null,
      dueTotal
        ? T.review.cardsReady(dueTotal, deferred.length)
        : T.review.noneToday),
  );
  panel.appendChild(
    button(dueTotal ? T.review.startReview : T.review.shuffleAll, {
      class: 'btn primary big',
      onclick: () => startDrill(root, { session, player, todayKey, onlyDue: dueTotal > 0 }),
    }),
  );
  root.appendChild(panel);

  root.appendChild(renderWordList({ session, player, todayKey }));
  return root;
}

/** The drill itself, rendered over the whole screen. */
async function startDrill(mount, { session, player, todayKey, onlyDue }) {
  let cards = { ...session.state.srsCards };
  const ids = Object.keys(cards).filter((id) => (onlyDue ? isDue(cards[id], todayKey) : true));
  const pool = await vocabThrough(1e9);
  const byTr = new Map(pool.map((v) => [v.tr, v]));

  if (!ids.length) {
    clear(mount).appendChild(el('p', { class: 'hint' }, T.review.noCards));
    mount.appendChild(button(T.review.back, { class: 'btn', onclick: () => window.location.reload() }));
    return;
  }

  const order = ids.sort((a, b) => (cards[a].due < cards[b].due ? -1 : 1));
  let i = 0;
  const root = el('div', { class: 'screen drill' });
  clear(mount).appendChild(root);

  function draw() {
    clear(root);
    if (i >= order.length) {
      root.appendChild(el('h2', null, T.review.doneHead));
      root.appendChild(el('p', null, T.review.doneCount(order.length)));
      root.appendChild(button(T.common.home, { class: 'btn primary', onclick: () => window.location.reload() }));
      return;
    }
    const id = order[i];
    const card = cards[id];
    const v = byTr.get(card.ref) || null;
    root.appendChild(el('p', { class: 'head-count' }, `${i + 1}/${order.length}`));
    const box = el('div', { class: 'card srs' });
    const front = v ? v.tr : card.ref || id;
    box.appendChild(el('p', { class: 'big-tr' }, front));
    box.appendChild(button('🔊', { class: 'btn audio', onclick: () => player?.play(v && v.audio, front) }));
    const back = el('div', { class: 'srs-back hidden' });
    if (v) {
      back.appendChild(el('p', { class: 'gloss' }, v.en));
      if (session.state.settings.showArabic && v.ar) back.appendChild(el('p', { class: 'ar', dir: 'rtl', lang: 'ar' }, v.ar));
      if (v.example) {
        back.appendChild(
          el('p', { class: 'example' }, v.example.tr, ' ',
            button('🔊', { class: 'btn audio', onclick: () => player?.play(lineAudio(v.example.tr), v.example.tr) })),
        );
      }
    } else {
      back.appendChild(el('p', { class: 'gloss' }, card.kind === 'grammar' ? T.review.grammarPoint : card.ref || ''));
    }
    back.appendChild(el('p', { class: 'hint' }, T.review.interval(card.interval, card.ef.toFixed(2))));
    box.appendChild(back);

    const grades = el('div', { class: 'row grades hidden' });
    const g = (label, grade, cls) =>
      button(label, {
        class: `btn grade ${cls}`,
        onclick: async () => {
          cards = { ...cards, [id]: reviewCard(card, grade, todayKey) };
          await session.setSrsCards(cards);
          i += 1;
          draw();
        },
      });
    grades.appendChild(g(T.lesson.gradeAgain, GRADE.AGAIN, 'again'));
    grades.appendChild(g(T.lesson.gradeHard, GRADE.HARD, 'hard'));
    grades.appendChild(g(T.lesson.gradeGood, GRADE.GOOD, 'good'));
    grades.appendChild(g(T.lesson.gradeEasy, GRADE.EASY, 'easy'));
    box.appendChild(grades);

    const reveal = button(T.common.show, {
      class: 'btn primary',
      onclick: () => { back.classList.remove('hidden'); grades.classList.remove('hidden'); reveal.remove(); },
    });
    box.appendChild(reveal);
    root.appendChild(box);
  }
  draw();
}

/** The searchable word list, with the Arabic-origin filter of §9.4. */
function renderWordList({ session, player, todayKey }) {
  const section = el('section', { class: 'card wordlist' });
  section.appendChild(el('h2', null, T.review.wordList));
  const search = answerField({ placeholder: T.review.searchPlaceholder });
  section.appendChild(search);

  let filter = 'all';
  const chips = el('div', { class: 'row chips' });
  const setFilter = (next, node) => {
    filter = next;
    chips.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
    node.classList.add('on');
    draw();
  };
  const chip = (label, key) => {
    const b = button(label, { class: 'btn chip' });
    b.addEventListener('click', () => setFilter(key, b));
    if (key === 'all') b.classList.add('on');
    return b;
  };
  chips.appendChild(chip(T.review.all, 'all'));
  chips.appendChild(chip(T.review.arabicOrigin, 'arabic'));
  chips.appendChild(chip(T.review.falseFriend, 'ff'));
  chips.appendChild(chip(T.review.mastered, 'mastered'));
  section.appendChild(chips);

  const list = el('div', { class: 'words' });
  section.appendChild(list);

  let all = [];
  vocabThrough(1e9).then((items) => { all = items; draw(); });
  search.input.addEventListener('input', draw);

  function draw() {
    const q = trLower(search.input.value.trim());
    const cards = session.state.srsCards || {};
    const rows = all.filter((v) => {
      if (filter === 'arabic' && !v.arabicOrigin) return false;
      if (filter === 'ff' && !v.falseFriend) return false;
      if (filter === 'mastered') {
        const c = cards[`v:${v.tr}`];
        if (!c || !isMastered(c)) return false;
      }
      if (!q) return true;
      return trLower(v.tr).includes(q) || (v.en || '').toLowerCase().includes(q) || (v.ar || '').includes(search.input.value.trim());
    });
    clear(list);
    list.appendChild(el('p', { class: 'hint' }, T.review.wordCount(rows.length)));
    for (const v of rows.slice(0, 300)) {
      const card = cards[`v:${v.tr}`];
      list.appendChild(
        el('div', { class: 'word' },
          el('button', { type: 'button', class: 'btn audio', onclick: () => player?.play(v.audio, v.tr) }, '🔊'),
          el('div', { class: 'w-main' },
            el('p', { class: 'w-tr' },
              v.tr,
              v.arabicOrigin ? el('span', { class: 'badge ar-badge' }, 'ع') : null,
              v.falseFriend ? el('span', { class: 'badge ff-badge' }, '!') : null),
            el('p', { class: 'w-en' }, v.en),
            session.state.settings.showArabic && v.ar
              ? el('p', { class: 'w-ar', dir: 'rtl', lang: 'ar' }, v.ar)
              : null),
          el('span', { class: 'w-day' }, `G${v.day}`),
          card ? el('span', { class: 'w-int' }, `${card.interval}g`) : null),
      );
    }
  }
  return section;
}

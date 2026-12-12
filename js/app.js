/**
 * Bootstrap and router. No framework: one mount point, one render function per
 * screen, and the session object as the single source of truth.
 */

import { el, clear, button } from './ui.js';
import { Store, requestPersistence } from './store.js';
import { Session, APP_VERSION } from './state.js';
import { Player } from './audio.js';
import { planSession, spreadDeferred } from './gaps.js';
import { loadIndex, loadDay, vocabThrough } from './content.js';
import { createLessonPlayer } from './lesson.js';
import { runCheck } from './screens/check.js';
import { renderHome } from './screens/home.js';
import { renderProgress } from './screens/progress.js';
import { renderReview } from './screens/review.js';
import { renderSettings } from './screens/settings.js';
import { renderDebug, versionTapper } from './debug.js';
import { buildCheck, buildPopQuiz, buildPlacement, daysOfUnit } from './quizgen.js';
import { dayKey, dayDiff } from './clock.js';
import { unitOfDay } from './progress.js';
import { startOffline, warmAhead } from './offline.js';

const TABS = [
  { route: 'home', label: 'Ana sayfa', icon: '🏠' },
  { route: 'progress', label: 'İlerleme', icon: '📈' },
  { route: 'review', label: 'Tekrar', icon: '🔁' },
  { route: 'settings', label: 'Ayarlar', icon: '⚙️' },
];

let session;
let player;
let mount;
let index;
let route = 'home';
let params = {};
let applyPendingUpdate = null;

export async function boot(rootNode) {
  mount = rootNode;
  mount.appendChild(el('p', { class: 'hint loading' }, 'Yükleniyor…'));

  const store = Store.fromEnvironment(globalThis);
  session = await Session.open(store);
  player = new Player({ speed: session.state.settings.audioSpeed || 1 });

  // First launch: ask iOS not to evict the database.
  if (!session.state.sessionDates.length) {
    requestPersistence().catch(() => {});
  }

  try {
    index = await loadIndex();
  } catch (err) {
    clear(mount).appendChild(
      el('div', { class: 'screen' },
        el('h1', null, 'İçerik yüklenemedi'),
        el('p', { class: 'warn' }, String(err.message || err)),
        el('p', { class: 'hint' }, 'Sayfayı yenileyin. Çevrimdışıysanız servis çalışanı henüz kurulmamış olabilir.')),
    );
    return;
  }

  // §4: offline, with an "update available, tap to reload" banner. Registered
  // after the content loads so a broken worker can never stop the app opening.
  startOffline({
    onUpdateReady: (apply) => {
      applyPendingUpdate = apply;
      if (route === 'home') go('home');     // redraw so the banner appears
    },
  }).then(() => warmAhead(session.state.currentDay)).catch(() => {});

  window.addEventListener('pagehide', () => { session.flush().catch(() => {}); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') session.flush().catch(() => {});
  });

  go('home');
}

export function go(next, nextParams = {}) {
  route = next;
  params = nextParams;
  render().catch((err) => {
    clear(mount).appendChild(
      el('div', { class: 'screen' },
        el('h1', null, 'Hata'),
        el('pre', { class: 'dump' }, String(err && err.stack ? err.stack : err)),
        button('Ana sayfa', { class: 'btn primary', onclick: () => go('home') })),
    );
  });
}

/** Resolve the due cards into the {card, vocab} pairs the player needs. */
async function reviewQueueFor(plan) {
  if (!plan.review || !plan.review.queue.length) return [];
  const pool = await vocabThrough(1e9);
  const byTr = new Map(pool.map((v) => [v.tr, v]));
  return plan.review.queue.map((card) => ({ card, vocab: byTr.get(card.ref) || null }));
}

async function render() {
  const todayKey = dayKey();
  const plan = planSession(session.state, todayKey);
  plan.reviewQueue = await reviewQueueFor(plan);

  // §7: never let a long gap build a 200-card session — the overflow is
  // spread over the next days instead of being dropped.
  if (plan.review && plan.review.deferred.length) {
    const spread = spreadDeferred(session.state.srsCards, plan.review.deferred, todayKey);
    if (spread && Object.keys(spread).length) await session.setSrsCards(spread);
  }

  const openDebug = () => go('debug');
  const tapper = versionTapper(openDebug);

  const shell = el('div', { class: 'shell' });
  const body = el('div', { class: 'body' });
  shell.appendChild(body);

  const inPlayer = ['lesson', 'revision', 'checkpoint', 'replacement', 'placement', 'remedial', 'popquiz'].includes(route);

  switch (route) {
    case 'home':
      body.appendChild(updateBannerIfPending());
      body.appendChild(installBannerIfNeeded());
      body.appendChild(backupPromptIfDue(todayKey));
      body.appendChild(await maybePopQuizBanner());
      body.appendChild(renderHome({
        session, plan, go, todayKey,
        onVersionTap: tapper,
        contentAvailable: index.available,
      }));
      break;
    case 'progress':
      body.appendChild(renderProgress({ session, todayKey }));
      break;
    case 'review':
      body.appendChild(renderReview({ session, player, todayKey, go }));
      break;
    case 'settings':
      body.appendChild(renderSettings({ session, player, go, onVersionTap: tapper, todayKey }));
      break;
    case 'debug':
      body.appendChild(renderDebug({
        session,
        onClose: () => go('home'),
        onReload: () => go('debug'),
      }));
      break;
    default:
      break;
  }

  if (!inPlayer) shell.appendChild(tabBar());
  clear(mount).appendChild(shell);

  if (inPlayer) await startPlayer(body, plan, todayKey);
}

async function startPlayer(body, plan, todayKey) {
  const back = () => go('home');

  if (route === 'lesson') {
    const day = params.day || plan.newLesson || session.state.currentDay;
    const lesson = await loadDay(day);
    await session.startLesson(lesson.id, day);
    const pool = await vocabThrough(day);
    createLessonPlayer({
      mount: body, session, lesson, plan, player, vocabPool: pool, todayKey,
      onFinish: () => {
        if (session.state.replayDay === day) {
          session.update((s) => ({ ...s, replayDay: null })).then(back);
        } else back();
      },
    });
    return;
  }

  if (route === 'revision') {
    const questions = await buildCheck({
      days: plan.check.days.length ? plan.check.days : daysOfUnit(plan.check.unit),
      count: plan.check.questions,
      weakTags: weakTagsFrom(session.state),
    });
    runCheck({
      mount: body, session, player, questions, plan, todayKey,
      kind: 'revision-check', title: `Ünite ${plan.check.unit} kontrolü`,
      passMark: plan.check.passMark, onFinish: back,
    });
    return;
  }

  if (route === 'checkpoint') {
    const questions = await buildCheck({
      days: plan.checkpoint.days,
      count: plan.checkpoint.questions,
      weakTags: weakTagsFrom(session.state),
    });
    runCheck({
      mount: body, session, player, questions, plan, todayKey,
      kind: 'checkpoint', title: `Kontrol testi — Ünite ${plan.checkpoint.units.join(', ')}`,
      passMark: plan.checkpoint.passMark, onFinish: back,
    });
    return;
  }

  if (route === 'replacement') {
    const questions = await buildCheck({
      days: session.state.completedDays.length ? session.state.completedDays : [1],
      count: plan.replacement.questions,
    });
    runCheck({
      mount: body, session, player, questions, plan, todayKey,
      kind: 'replacement', title: 'Yeniden yerleştirme testi', onFinish: back,
    });
    return;
  }

  if (route === 'placement') {
    const questions = await buildPlacement();
    runCheck({
      mount: body, session, player, questions, plan, todayKey,
      kind: 'placement', title: 'Yerleştirme testi', onFinish: back,
    });
    return;
  }

  if (route === 'remedial') {
    const rem = session.state.remedial;
    const questions = await buildCheck({
      days: daysOfUnit(rem.unit),
      count: 10,
      weakTags: rem.tags || [],
    });
    runCheck({
      mount: body, session, player, questions, plan, todayKey,
      kind: 'remedial', title: `Telafi — Ünite ${rem.unit}`, passMark: 0.75,
      onFinish: async () => {
        await session.update((s) => ({ ...s, remedial: null }));
        back();
      },
    });
    return;
  }

  if (route === 'popquiz') {
    const questions = await buildPopQuiz(session.state.completedDays);
    runCheck({
      mount: body, session, player, questions, plan, todayKey,
      kind: 'pop-quiz', title: 'Sürpriz sınav', onFinish: back,
    });
  }
}

function weakTagsFrom(state) {
  const tags = [];
  for (const t of (state.testResults || []).slice(-6)) {
    for (const tag of t.tags || []) tags.push(tag);
  }
  return Array.from(new Set(tags));
}

function tabBar() {
  const nav = el('nav', { class: 'tabs' });
  for (const tab of TABS) {
    nav.appendChild(
      el('button', {
        type: 'button',
        class: `tab ${route === tab.route ? 'on' : ''}`,
        onclick: () => go(tab.route),
      }, el('span', { class: 'ico' }, tab.icon), el('span', { class: 'lab' }, tab.label)),
    );
  }
  return nav;
}

/**
 * §4: "show an 'Update available, tap to reload' banner when a new version is
 * deployed". Tapping hands over to the waiting worker; the reload follows from
 * the controllerchange event, so the page and its assets always come from one
 * build.
 */
function updateBannerIfPending() {
  if (!applyPendingUpdate) return el('span');
  return el('div', { class: 'banner update' },
    el('p', null, el('b', null, 'Güncelleme hazır.'), ' Yenilemek için dokunun.'),
    button('Yenile', {
      class: 'btn small primary',
      onclick: () => {
        const apply = applyPendingUpdate;
        applyPendingUpdate = null;
        apply();
      },
    }));
}

/**
 * §4: a Home Screen web app has its own storage, separate from the Safari tab.
 * Say so, with the Add to Home Screen steps, whenever we are not standalone.
 */
function installBannerIfNeeded() {
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) return el('span');
  return el('div', { class: 'banner install' },
    el('p', null, el('b', null, 'Ana ekrana ekleyin.'), ' Paylaş → Ana Ekrana Ekle.'),
    el('p', { class: 'hint' },
      'Ana ekrandaki uygulamanın deposu Safari sekmesinden ayrıdır: ilerleme ana ekran uygulamasında tutulur. ' +
      'Çevrimdışı çalışması için de kurulum gerekir.'));
}

/** §9: prompt a backup once a week. */
function backupPromptIfDue(todayKey) {
  const last = session.state.settings.lastBackupPrompt;
  const due = !last || dayDiff(last, todayKey) >= 7;
  if (!due || !session.state.completedDays.length) return el('span');
  return el('div', { class: 'banner backup' },
    el('p', null, 'Haftalık yedek zamanı.'),
    el('div', { class: 'row' },
      button('Ayarlardan yedek al', { class: 'btn small', onclick: () => go('settings') }),
      button('Sonra', {
        class: 'btn ghost small',
        onclick: async () => {
          await session.setSettings({ lastBackupPrompt: todayKey });
          go('home');
        },
      })));
}

/** §8: a surprise quiz every 8–12 lessons. Offered, not forced mid-lesson. */
async function maybePopQuizBanner() {
  const s = session.state;
  if (!s.popQuizAt || (s.popQuizCounter || 0) < s.popQuizAt) return el('span');
  return el('div', { class: 'banner pop' },
    el('p', null, el('b', null, 'Sürpriz sınav.'), ' 3 dakika, her şeyden.'),
    button('Başla', { class: 'btn small', onclick: () => go('popquiz') }));
}

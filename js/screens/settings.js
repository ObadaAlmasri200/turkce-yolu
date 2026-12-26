/**
 * Settings (CLAUDE.md §9.5): extra lessons per day, audio speed, show/hide
 * Arabic, export and import a backup, reset behind a double confirm, and the
 * credits screen the licences require.
 */

import { el, clear, button } from '../ui.js';
import { exportBackup, parseBackup, blankState, APP_VERSION, SCHEMA_VERSION } from '../state.js';
import { storageEstimate, requestPersistence } from '../store.js';
import { fallbackStatus } from '../audio.js';
import { cacheStatus, downloadDays, megabytes, checkForUpdate, onSlowConnection } from '../offline.js';
import { problems, clearProblems, problemReportText } from '../errors.js';
import { lineAudio } from '../audiokey.js';
import { T } from '../strings.js';
import { dayKey } from '../clock.js';

export function renderSettings({ session, player, go, onVersionTap, todayKey = dayKey() }) {
  const s = session.state;
  const root = el('div', { class: 'screen settings' });
  root.appendChild(el('h1', null, T.settings.title));

  /* ------------------------------------------------------------- lessons -- */
  root.appendChild(
    el('section', { class: 'card' },
      el('h2', null, T.settings.dailyLesson),
      el('p', { class: 'hint' }, T.settings.dailyLessonHint),
      toggleRow(T.settings.extraLesson, s.settings.extraLessonsPerDay > 0, async (on) => {
        await session.setSettings({ extraLessonsPerDay: on ? 1 : 0 });
      })),
  );

  /* --------------------------------------------------------------- audio -- */
  const speedRow = el('div', { class: 'row' });
  for (const speed of [0.75, 1]) {
    const b = button(`${speed}×`, {
      class: `btn option ${s.settings.audioSpeed === speed ? 'on' : ''}`,
      onclick: async () => {
        await session.setSettings({ audioSpeed: speed });
        player?.setSpeed(speed);
        speedRow.querySelectorAll('.btn').forEach((n) => n.classList.remove('on'));
        b.classList.add('on');
      },
    });
    speedRow.appendChild(b);
  }
  const audioBox = el('section', { class: 'card' });
  audioBox.appendChild(el('h2', null, T.settings.audio));
  audioBox.appendChild(speedRow);
  audioBox.appendChild(
    el('p', { class: 'hint' },
      T.settings.speedHint),
  );
  const audioReport = el('p', { class: 'hint' });
  audioBox.appendChild(audioReport);
  const sample = 'Merhaba, nasılsınız?';
  audioBox.appendChild(
    button(T.settings.audioTest(sample), {
      class: 'btn',
      onclick: async () => {
        const how = await player?.play(lineAudio(sample), sample);
        const says = {
          'mp3': T.settings.playedNormal,
          'slow-mp3': T.settings.playedSlow,
          'tts': T.settings.playedFallback,
          'no-turkish-voice': T.settings.playedSilent,
          'none': T.settings.playFailed,
        };
        audioReport.textContent = says[how] || String(how);
        audioReport.className = how === 'mp3' || how === 'slow-mp3' ? 'hint right' : 'hint warn';
      },
    }),
  );
  const fb = fallbackStatus();
  audioBox.appendChild(
    el('p', { class: 'hint' },
      T.settings.fallbackIs(fb.label),
      fb.ok ? '' : T.settings.fallbackNoneWarning),
  );
  root.appendChild(audioBox);

  /* -------------------------------------------------------------- arabic -- */
  root.appendChild(
    el('section', { class: 'card' },
      el('h2', null, T.settings.arabicBridge),
      toggleRow(T.settings.showArabic, s.settings.showArabic, async (on) => {
        await session.setSettings({ showArabic: on });
      }),
      el('p', { class: 'hint' }, T.settings.arabicHint)),
  );

  /* -------------------------------------------------------------- backup -- */
  const backupBox = el('section', { class: 'card' });
  backupBox.appendChild(el('h2', null, T.settings.backup));
  backupBox.appendChild(
    el('p', { class: 'hint' },
      T.settings.backupHint),
  );
  backupBox.appendChild(
    el('div', { class: 'row' },
      button(T.settings.shareBackup, { class: 'btn primary', onclick: () => doExport(session, backupBox) }),
      button(T.settings.loadBackup, { class: 'btn', onclick: () => doImport(session, backupBox) })),
  );
  const lastDone = (s.sessionDates || []).slice(-1)[0] || '—';
  backupBox.appendChild(el('p', { class: 'hint' }, T.settings.lastStudied(lastDone, s.settings.lastBackupPrompt || '—')));
  root.appendChild(backupBox);

  /* ------------------------------------------------------------- offline -- */
  root.appendChild(renderOfflineCard());

  root.appendChild(renderProblemCard(session));

  /* ------------------------------------------------------------- storage -- */
  const storageBox = el('section', { class: 'card' });
  storageBox.appendChild(el('h2', null, T.settings.storage));
  const info = el('p', { class: 'hint' }, T.settings.calculating);
  storageBox.appendChild(info);
  storageBox.appendChild(
    button(T.settings.askPersistence, {
      class: 'btn',
      onclick: async () => {
        const r = await requestPersistence();
        info.textContent = r.persisted
          ? T.settings.persistent
          : T.settings.notPersistent;
      },
    }),
  );
  storageEstimate().then((e) => {
    if (!e || !e.quota) { info.textContent = T.settings.noEstimate; return; }
    info.textContent = T.settings.usage(Math.round((e.usage || 0) / 1024), Math.round(e.quota / 1048576));
  });
  root.appendChild(storageBox);

  /* --------------------------------------------------------------- reset -- */
  const resetBox = el('section', { class: 'card danger' });
  resetBox.appendChild(el('h2', null, T.settings.resetHead));
  resetBox.appendChild(el('p', { class: 'hint' }, T.settings.resetHint));
  let armed = false;
  const resetBtn = button(T.settings.resetHead, {
    class: 'btn danger',
    onclick: async () => {
      if (!armed) {
        armed = true;
        resetBtn.textContent = T.settings.resetConfirm;
        setTimeout(() => {
          armed = false;
          resetBtn.textContent = T.settings.resetHead;
        }, 5000);
        return;
      }
      await session.update(() => blankState(todayKey));
      await session.flush();
      window.location.reload();
    },
  });
  resetBox.appendChild(resetBtn);
  root.appendChild(resetBox);

  root.appendChild(renderCredits());

  root.appendChild(
    el('footer', { class: 'home-foot' },
      el('button', { type: 'button', class: 'version', onclick: () => onVersionTap?.() },
        `v${APP_VERSION} · schema ${SCHEMA_VERSION}`)),
  );
  return root;
}

function toggleRow(label, value, onChange) {
  const input = el('input', { type: 'checkbox', class: 'switch' });
  if (value) input.setAttribute('checked', '');
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { class: 'toggle' }, el('span', null, label), input);
}

/* ------------------------------------------------------- problem report -- */

/**
 * What the app noticed going wrong, on this phone only.
 *
 * There is no backend and no analytics, so without this a fault on the phone
 * leaves no trace at all. Nothing here is sent anywhere: the share button
 * hands the text to the iOS share sheet and Obada decides where it goes.
 */
function renderProblemCard(session) {
  const box = el('section', { class: 'card' });
  box.appendChild(el('h2', null, T.settings.problemsHead));

  const list = el('div', { class: 'problems' });
  const draw = () => {
    clear(list);
    const found = problems();
    if (!found.length) {
      list.appendChild(el('p', { class: 'hint' }, T.settings.problemsNone));
      return;
    }
    for (const p of found.slice(0, 20)) {
      list.appendChild(
        el('div', { class: 'problem' },
          el('p', { class: 'problem-head' },
            el('span', { class: `tag tag-${p.kind}` }, p.kind),
            ' ',
            p.first.slice(0, 16).replace('T', ' '),
            p.count > 1 ? el('span', { class: 'problem-count' }, ` ×${p.count}`) : null),
          el('p', { class: 'problem-msg' }, p.message),
          p.detail ? el('p', { class: 'problem-detail' }, p.detail) : null),
      );
    }
  };
  draw();
  box.appendChild(el('p', { class: 'hint' }, T.settings.problemsHint));
  box.appendChild(list);
  box.appendChild(
    el('div', { class: 'row' },
      button(T.settings.problemsShare, {
        class: 'btn', onclick: () => shareProblems(session),
      }),
      button(T.settings.problemsClear, {
        class: 'btn ghost', onclick: async () => { await clearProblems(); draw(); },
      })),
  );
  return box;
}

async function shareProblems(session) {
  const text = problemReportText(session.state);
  const name = `turkce-yolu-problems-${dayKey()}.txt`;
  try {
    if (navigator.canShare && typeof File !== 'undefined') {
      const file = new File([text], name, { type: 'text/plain' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: T.settings.problemsShareTitle });
        return;
      }
    }
  } catch {
    // Fall through to a download.
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = el('a', { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function doExport(session, box) {
  const text = exportBackup(session.state);
  const name = `turkce-yolu-${dayKey()}.json`;
  await session.setSettings({ lastBackupPrompt: dayKey() });
  // iOS: a File share sheet is the only way to get it into Files/iCloud.
  try {
    if (navigator.canShare && typeof File !== 'undefined') {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: T.settings.backupShareTitle });
        return;
      }
    }
  } catch {
    // Fall through to a download.
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = el('a', { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function doImport(session, box) {
  const input = el('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
  document.body.appendChild(input);
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.remove();
    if (!file) return;
    let state;
    try {
      state = parseBackup(await file.text());
    } catch (err) {
      box.appendChild(el('p', { class: 'warn' }, err.message));
      return;
    }
    const confirmBox = el('div', { class: 'confirm' });
    confirmBox.appendChild(
      el('p', { class: 'warn' },
        T.settings.backupDescribes(state.currentDay, state.completedDays.length,
          Object.keys(state.srsCards || {}).length)),
    );
    confirmBox.appendChild(
      el('div', { class: 'row' },
        button(T.common.load, {
          class: 'btn danger',
          onclick: async () => {
            await session.update(() => state);
            await session.flush();
            window.location.reload();
          },
        }),
        button(T.common.cancel, { class: 'btn ghost', onclick: () => confirmBox.remove() })),
    );
    box.appendChild(confirmBox);
  });
  input.click();
}

/**
 * Credits. Required, not optional: Tatoeba is CC BY 2.0 FR and Wiktionary and
 * Lingua Libre are CC BY-SA, all of which require attribution.
 */
/** Named once so the voice change of 2026-12-26 is recorded in one place. */
const AUDIO_CREDIT_TITLE = () => T.settings.creditAudioTitle;

export function renderCredits() {
  // The source titles are proper names and stay as they are; the descriptions
  // are interface text and follow the UI language (§6).
  const rows = [
    ['Türkçe içerik', T.settings.creditOwnContent],
    ['Maarif Türkçe A1–A2–B1', T.settings.creditMaarif],
    ['TDK Güncel Türkçe Sözlük', T.settings.creditTdk],
    ['Wiktionary / kaikki.org', T.settings.creditWiktionary],
    [AUDIO_CREDIT_TITLE(), T.settings.creditAudio],
    ['Lingua Libre', T.settings.creditLinguaLibre],
    ['Tatoeba', T.settings.creditTatoeba],
    ['hermitdave/FrequencyWords', T.settings.creditFrequency],
    ['Her Şey Bir Merhaba ile Başlar', T.settings.creditOer],
    ['FSI Turkish Basic Course (1966)', T.settings.creditFsi],
  ];
  const audio = el('div', { class: 'audio-credits' });
  fillAudioCredits(audio);
  return el('section', { class: 'card credits' },
    el('h2', null, T.settings.credits),
    el('dl', null,
      rows.flatMap(([k, v]) => [el('dt', null, k), el('dd', null, v)])),
    audio,
    el('p', { class: 'hint' }, T.settings.fullList));
}

/**
 * Offline downloads.
 *
 * §2.1 wants the app to work fully offline, and §4 wants the total size kept
 * reasonable with each level loading lazily. The service worker resolves that
 * by caching the shell and Day 1 up front and each lesson as it is studied;
 * this card is the deliberate "pull the lot down now" for the evening before a
 * trip, with the size stated so the decision is his.
 */
function renderOfflineCard() {
  const box = el('section', { class: 'card offline' });
  box.appendChild(el('h2', null, T.settings.offline));
  const line = el('p', { class: 'hint' }, T.settings.checking);
  box.appendChild(line);

  const bar = el('div', { class: 'bar' }, el('i', { style: 'width:0%' }));
  const barWrap = el('div', { class: 'barwrap hidden' }, bar);
  box.appendChild(barWrap);

  const row = el('div', { class: 'row' });
  box.appendChild(row);

  if (!navigator.serviceWorker) {
    line.textContent = T.settings.offlineUnsupported;
    return box;
  }

  const describe = (status) => {
    const held = status.days.filter((d) => d.held === d.total).length;
    const partial = status.days.filter((d) => d.held > 0 && d.held < d.total).length;
    const total = status.days.length;
    line.textContent =
      T.settings.downloaded(held, total) +
      (partial ? T.settings.partial(partial) : '') +
      T.settings.totalSize(megabytes(status.bytes.total), status.version, status.build);
    line.className = held === total ? 'hint right' : 'hint';
  };

  const refresh = () => cacheStatus().then(describe).catch(() => {
    line.textContent = T.settings.workerNotReady;
  });

  const download = button(T.settings.downloadAll, {
    class: 'btn primary',
    onclick: async () => {
      download.disabled = true;
      barWrap.classList.remove('hidden');
      const slow = onSlowConnection();
      line.textContent = slow
        ? T.settings.slowConnection
        : T.settings.downloading;
      try {
        await downloadDays(null, ({ done, total }) => {
          if (!total) return;
          bar.firstChild.setAttribute('style', `width:${Math.round((done / total) * 100)}%`);
          line.textContent = T.settings.downloadingN(done, total);
        });
        await refresh();
      } catch (err) {
        line.textContent = T.settings.downloadFailed(err.message);
        line.className = 'hint warn';
      } finally {
        download.disabled = false;
        barWrap.classList.add('hidden');
      }
    },
  });
  row.appendChild(download);

  row.appendChild(button(T.settings.checkUpdate, {
    class: 'btn ghost',
    onclick: async () => {
      const waiting = await checkForUpdate();
      line.textContent = waiting
        ? T.settings.updateWaiting
        : T.settings.upToDate;
    },
  }));

  refresh();
  return box;
}

/**
 * Per-file attribution for the native-speaker recordings.
 *
 * CC BY and CC BY-SA both require naming the author, the work and the licence,
 * linking to the source, and saying what was changed. A blanket "audio from
 * Lingua Libre" line does not do that, so every file is listed with its own
 * speaker, licence and Commons page. Written by tools/get_native_audio.py.
 */
async function fillAudioCredits(mount) {
  let data;
  try {
    const url = new URL('../../audio/credits.json', import.meta.url).href;
    const r = await fetch(url);
    if (!r.ok) return;                       // no native audio installed
    data = await r.json();
  } catch {
    return;
  }
  const files = Object.entries(data.files || {});
  if (!files.length) return;

  const bySpeaker = new Map();
  const byLicence = new Map();
  for (const [, f] of files) {
    bySpeaker.set(f.speaker, (bySpeaker.get(f.speaker) || 0) + 1);
    byLicence.set(f.license, (byLicence.get(f.license) || 0) + 1);
  }
  const speakers = [...bySpeaker.entries()].sort((a, b) => b[1] - a[1]);

  mount.appendChild(el('h3', null, T.settings.nativeRecordings(files.length)));
  mount.appendChild(el('p', null,
    T.settings.voicesLabel,
    speakers.map(([name, n]) => `${name} (${n})`).join(', '),
    T.settings.sourceLabel,
    el('a', { href: 'https://lingualibre.org/', target: '_blank', rel: 'noreferrer' }, 'Lingua Libre'),
    ' / Wikimedia Commons.'));
  mount.appendChild(el('p', { class: 'hint' },
    T.settings.licencesLabel,
    [...byLicence.entries()].map(([lic, n]) => `${lic} × ${n}`).join(', '),
    T.settings.changesLabel, data.changes || '',
    T.settings.shareAlike));

  const list = el('ul', { class: 'credit-list' });
  for (const [, f] of files.sort((a, b) => a[1].word.localeCompare(b[1].word, 'tr'))) {
    list.appendChild(el('li', null,
      el('b', null, f.word), ' — ', f.speaker, ', ',
      f.page
        ? el('a', { href: f.page, target: '_blank', rel: 'noreferrer' }, f.license)
        : f.license));
  }
  const details = el('details', null, el('summary', null, `Dosya listesi (${files.length})`), list);
  mount.appendChild(details);
}

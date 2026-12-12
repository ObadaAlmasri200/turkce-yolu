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
import { lineAudio } from '../audiokey.js';
import { dayKey } from '../clock.js';

export function renderSettings({ session, player, go, onVersionTap, todayKey = dayKey() }) {
  const s = session.state;
  const root = el('div', { class: 'screen settings' });
  root.appendChild(el('h1', null, 'Ayarlar'));

  /* ------------------------------------------------------------- lessons -- */
  root.appendChild(
    el('section', { class: 'card' },
      el('h2', null, 'Günlük ders'),
      el('p', { class: 'hint' }, 'Varsayılan: günde bir yeni ders. Fazladan bir ders açabilirsiniz; tekrar her zaman açık.'),
      toggleRow('Günde bir ekstra ders', s.settings.extraLessonsPerDay > 0, async (on) => {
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
  audioBox.appendChild(el('h2', null, 'Ses'));
  audioBox.appendChild(speedRow);
  audioBox.appendChild(
    el('p', { class: 'hint' },
      '0.75× ayrı kaydedilmiş yavaş dosyaları çalar — aynı dosyanın yavaşlatılmışını değil.'),
  );
  const audioReport = el('p', { class: 'hint' });
  audioBox.appendChild(audioReport);
  const sample = 'Merhaba, nasılsınız?';
  audioBox.appendChild(
    button(`🔊 Test: ${sample}`, {
      class: 'btn',
      onclick: async () => {
        const how = await player?.play(lineAudio(sample), sample);
        const says = {
          'mp3': 'Kayıtlı Türkçe ses (Emel) çalındı.',
          'slow-mp3': 'Yavaş kayıt çalındı.',
          'tts': 'Kayıt bulunamadı; cihazın Türkçe sesi kullanıldı.',
          'no-turkish-voice': 'Kayıt yok ve cihazda Türkçe ses yok — bu satır sessiz kaldı.',
          'none': 'Ses çalınamadı.',
        };
        audioReport.textContent = says[how] || String(how);
        audioReport.className = how === 'mp3' || how === 'slow-mp3' ? 'hint right' : 'hint warn';
      },
    }),
  );
  const fb = fallbackStatus();
  audioBox.appendChild(
    el('p', { class: 'hint' },
      `Kayıt yoksa yedek: ${fb.label}.`,
      fb.ok ? '' : ' Kayıtlı dosyalar olmadan o satırlar sessiz kalır — yanlış telaffuz öğretmemek için.'),
  );
  root.appendChild(audioBox);

  /* -------------------------------------------------------------- arabic -- */
  root.appendChild(
    el('section', { class: 'card' },
      el('h2', null, 'Arapça köprü'),
      toggleRow('Arapça anlamları göster', s.settings.showArabic, async (on) => {
        await session.setSettings({ showArabic: on });
      }),
      el('p', { class: 'hint' }, 'Kapatınca kelime kartlarında Arapça karşılıklar gizlenir; köken etiketleri kalır.')),
  );

  /* -------------------------------------------------------------- backup -- */
  const backupBox = el('section', { class: 'card' });
  backupBox.appendChild(el('h2', null, 'Yedek'));
  backupBox.appendChild(
    el('p', { class: 'hint' },
      'Home Screen uygulamasının deposu Safari sekmesinden ayrıdır. Haftada bir yedek alın.'),
  );
  backupBox.appendChild(
    el('div', { class: 'row' },
      button('Yedeği paylaş / indir', { class: 'btn primary', onclick: () => doExport(session, backupBox) }),
      button('Yedeği yükle', { class: 'btn', onclick: () => doImport(session, backupBox) })),
  );
  const lastDone = (s.sessionDates || []).slice(-1)[0] || '—';
  backupBox.appendChild(el('p', { class: 'hint' }, `Son çalışma: ${lastDone} · son yedek hatırlatması: ${s.settings.lastBackupPrompt || '—'}`));
  root.appendChild(backupBox);

  /* ------------------------------------------------------------- offline -- */
  root.appendChild(renderOfflineCard());

  /* ------------------------------------------------------------- storage -- */
  const storageBox = el('section', { class: 'card' });
  storageBox.appendChild(el('h2', null, 'Depolama'));
  const info = el('p', { class: 'hint' }, 'Hesaplanıyor…');
  storageBox.appendChild(info);
  storageBox.appendChild(
    button('Kalıcı depolama izni iste', {
      class: 'btn',
      onclick: async () => {
        const r = await requestPersistence();
        info.textContent = r.persisted
          ? 'Kalıcı: iOS bu veriyi kendi başına silmeyecek.'
          : 'İzin verilmedi; veri yine de yerelde duruyor.';
      },
    }),
  );
  storageEstimate().then((e) => {
    if (!e || !e.quota) { info.textContent = 'Tarayıcı bir tahmin vermiyor.'; return; }
    info.textContent = `${Math.round((e.usage || 0) / 1024)} KB kullanıldı / ${Math.round(e.quota / 1048576)} MB`;
  });
  root.appendChild(storageBox);

  /* --------------------------------------------------------------- reset -- */
  const resetBox = el('section', { class: 'card danger' });
  resetBox.appendChild(el('h2', null, 'Sıfırla'));
  resetBox.appendChild(el('p', { class: 'hint' }, 'Tüm ilerlemeyi siler. Önce yedek alın.'));
  let armed = false;
  const resetBtn = button('Sıfırla', {
    class: 'btn danger',
    onclick: async () => {
      if (!armed) {
        armed = true;
        resetBtn.textContent = 'Emin misiniz? Tekrar dokunun';
        setTimeout(() => {
          armed = false;
          resetBtn.textContent = 'Sıfırla';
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

async function doExport(session, box) {
  const text = exportBackup(session.state);
  const name = `turkce-yolu-${dayKey()}.json`;
  await session.setSettings({ lastBackupPrompt: dayKey() });
  // iOS: a File share sheet is the only way to get it into Files/iCloud.
  try {
    if (navigator.canShare && typeof File !== 'undefined') {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Türkçe Yolu yedek' });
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
        `Bu yedek: Gün ${state.currentDay}, ${state.completedDays.length} ders, ` +
        `${Object.keys(state.srsCards || {}).length} kart. Mevcut ilerlemenin yerine geçecek.`),
    );
    confirmBox.appendChild(
      el('div', { class: 'row' },
        button('Yükle', {
          class: 'btn danger',
          onclick: async () => {
            await session.update(() => state);
            await session.flush();
            window.location.reload();
          },
        }),
        button('İptal', { class: 'btn ghost', onclick: () => confirmBox.remove() })),
    );
    box.appendChild(confirmBox);
  });
  input.click();
}

/**
 * Credits. Required, not optional: Tatoeba is CC BY 2.0 FR and Wiktionary and
 * Lingua Libre are CC BY-SA, all of which require attribution.
 */
export function renderCredits() {
  const rows = [
    ['Türkçe içerik', 'Bu uygulamadaki tüm Türkçe ders metinleri bu proje için yazıldı.'],
    ['Maarif Türkçe A1–A2–B1', 'Yalnızca tema ve dil bilgisi sırası izlendi. Metin, diyalog veya görsel kopyalanmadı. © Türkiye Maarif Vakfı.'],
    ['TDK Güncel Türkçe Sözlük', 'Yazım, anlam ve köken etiketlerinin doğrulanması için kullanıldı (sozluk.gov.tr).'],
    ['Wiktionary / kaikki.org', 'Anlam, IPA ve köken verisi. CC BY-SA 4.0.'],
    ['Sesler', 'Tüm sesler Microsoft nöral Türkçe seslerle üretildi: tr-TR-EmelNeural ve tr-TR-AhmetNeural. Diyaloglarda her konuşmacı ayrı bir ses.'],
    ['Lingua Libre', 'Ana dili konuşurlarının kayıtları incelendi, kullanılmadı. (Uygulamada Lingua Libre sesi yok.)'],
    ['Tatoeba', 'Örnek cümlelerin doğrulanması. CC BY 2.0 FR — cümle kimlikleri korunur.'],
    ['hermitdave/FrequencyWords', 'OpenSubtitles tabanlı sıklık listesi. MIT.'],
    ['Her Şey Bir Merhaba ile Başlar', 'UT Austin, CC BY-SA 4.0 — B1 aşamasında kullanılacak.'],
    ['FSI Turkish Basic Course (1966)', 'Kamu malı. Bu sürümde kullanılmıyor.'],
  ];
  const audio = el('div', { class: 'audio-credits' });
  fillAudioCredits(audio);
  return el('section', { class: 'card credits' },
    el('h2', null, 'Kaynaklar ve lisanslar'),
    el('dl', null,
      rows.flatMap(([k, v]) => [el('dt', null, k), el('dd', null, v)])),
    audio,
    el('p', { class: 'hint' }, 'Tam liste: docs/RESEARCH.md'));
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
  box.appendChild(el('h2', null, 'Çevrimdışı kullanım'));
  const line = el('p', { class: 'hint' }, 'Kontrol ediliyor…');
  box.appendChild(line);

  const bar = el('div', { class: 'bar' }, el('i', { style: 'width:0%' }));
  const barWrap = el('div', { class: 'barwrap hidden' }, bar);
  box.appendChild(barWrap);

  const row = el('div', { class: 'row' });
  box.appendChild(row);

  if (!navigator.serviceWorker) {
    line.textContent = 'Bu tarayıcı çevrimdışı çalışmayı desteklemiyor.';
    return box;
  }

  const describe = (status) => {
    const held = status.days.filter((d) => d.held === d.total).length;
    const partial = status.days.filter((d) => d.held > 0 && d.held < d.total).length;
    const total = status.days.length;
    line.textContent =
      `${held}/${total} gün tamamen indirildi` +
      (partial ? `, ${partial} gün kısmen` : '') +
      ` — toplam ${megabytes(status.bytes.total)}. Sürüm ${status.version} (${status.build}).`;
    line.className = held === total ? 'hint right' : 'hint';
  };

  const refresh = () => cacheStatus().then(describe).catch(() => {
    line.textContent = 'Servis çalışanı henüz devralmadı. Sayfayı bir kez yenileyin.';
  });

  const download = button('Tüm dersleri indir', {
    class: 'btn primary',
    onclick: async () => {
      download.disabled = true;
      barWrap.classList.remove('hidden');
      const slow = onSlowConnection();
      line.textContent = slow
        ? 'Bağlantı yavaş görünüyor; indirme uzun sürebilir.'
        : 'İndiriliyor…';
      try {
        await downloadDays(null, ({ done, total }) => {
          if (!total) return;
          bar.firstChild.setAttribute('style', `width:${Math.round((done / total) * 100)}%`);
          line.textContent = `İndiriliyor… ${done}/${total} dosya`;
        });
        await refresh();
      } catch (err) {
        line.textContent = `İndirme tamamlanamadı: ${err.message}`;
        line.className = 'hint warn';
      } finally {
        download.disabled = false;
        barWrap.classList.add('hidden');
      }
    },
  });
  row.appendChild(download);

  row.appendChild(button('Güncelleme ara', {
    class: 'btn ghost',
    onclick: async () => {
      const waiting = await checkForUpdate();
      line.textContent = waiting
        ? 'Güncelleme hazır — ana sayfadaki bandı kullanın.'
        : 'Zaten en son sürümdesiniz.';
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

  mount.appendChild(el('h3', null, `Ana dili konuşurları — ${files.length} kelime kaydı`));
  mount.appendChild(el('p', null,
    'Seslendirenler: ',
    speakers.map(([name, n]) => `${name} (${n})`).join(', '),
    '. Kaynak: ',
    el('a', { href: 'https://lingualibre.org/', target: '_blank', rel: 'noreferrer' }, 'Lingua Libre'),
    ' / Wikimedia Commons.'));
  mount.appendChild(el('p', { class: 'hint' },
    'Lisanslar: ',
    [...byLicence.entries()].map(([lic, n]) => `${lic} × ${n}`).join(', '),
    '. Değişiklikler: ', data.changes || '',
    ' Uyarlamalar aynı lisansla sunulur.'));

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

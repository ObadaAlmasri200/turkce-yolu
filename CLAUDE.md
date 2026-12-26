# CLAUDE.md — "Türkçe Yolu": Personal Turkish Learning App

Read this whole file before doing anything. It is the single source of truth for this project. If something here conflicts with what you think is best, raise it with me before changing course.

Then read **`PROGRESS.md`** — this file says what to build; that one says how far it got, what is already decided, and what is next.

---

## 1. Who the learner is (me)

- Obada, 24, native Arabic speaker (Syrian, living in Cairo), fluent English, engineer (pumps/wastewater now, moving into solar PV/electrical).
- Turkish level: true beginner. My study materials are the free books and audio in `/source` (listed in §3). I may enroll at Yunus Emre Institute Cairo.
- Goal: **travel in Turkey first, then live and work there** (engineering job, Turkish manufacturer contacts). Speaking and listening with real people matter more than literary Turkish.
- Time: **one 15–20 minute lesson per day**, on my **iPhone**.
- I am the only user. No accounts, no login, no backend, no analytics.

## 2. Non-negotiable requirements

1. **Runs on iPhone** as an installable web app (PWA) added to the Home Screen from Safari. Works fully **offline** after the first load.
2. **Auto-saves after every single answer**, so closing the app mid-lesson resumes at the exact exercise. Finishing Day 1 makes the next session Day 2, and so on. I never press "save".
3. **Daily lesson of 15–20 minutes** with a mix of review, new material, listening, speaking practice and a short quiz.
4. **Tests from time to time:** end-of-lesson quiz, weekly unit test, surprise pop quizzes, and a level exam at the end of each CEFR level.
5. **Progress tracker:** current day number, % complete for each level (A1, A2, B1), overall journey %, streak, words learned, accuracy.
6. **Missed-day recovery:** when I come back after missing days, the app builds a revision session sized to how long I was away (rules in §7).
7. **Arabic bridge:** use my Arabic to speed up learning (shared Arabic-origin words, plus warnings for false friends).

## 3. Phase 0 — do this first, before writing app code

1. **Inventory the folder.** List everything in `/source`, summarize what's usable and how it maps to the curriculum. Treat `/source` as read-only. Expected contents (anything missing, tell me):

| Folder | Material | License | How you may use it |
|---|---|---|---|
| `/source/maarif/` | Maarif Türkçe A1, A2, B1 Ders Kitabı + A1 Çalışma Kitabı (Türkiye Maarif Vakfı, CEFR-based, 10 units per level) | © all rights reserved, free PDF from the publisher | **Backbone for the curriculum's themes and grammar order only.** Do not copy its text, dialogues or images into the app |
| `/source/fsi/` | FSI Turkish Basic Course Vol. 1–2 (1966) + 56 MP3s | Public domain | May reuse text, drills and audio, but modernize outdated vocabulary/phrasing |
| `/source/oer/` | *Her Şey Bir Merhaba ile Başlar* (UT Austin, intermediate→advanced) | CC BY-SA 4.0 | B1 phase only; reuse with attribution + share-alike |
2. **Research** (use WebSearch/WebFetch) and write `/docs/RESEARCH.md` with what you found, the license of each source, and how you'll use it. Start with:
   - **Wiktionary via kaikki.org** (Turkish JSONL dump): meanings, IPA, inflected forms, **etymology** (filter entries derived from Arabic), and links to native-speaker audio recordings. Licensing: CC BY-SA.
   - **TDK Güncel Türkçe Sözlük** (sozluk.gov.tr): official spelling and meaning, plus the word-origin label. Use it to confirm Arabic origin.
   - **Nişanyan Sözlük**: etymology cross-check for Arabic-origin words.
   - **Tatoeba** Turkish–English and Turkish–Arabic sentence pairs: real example sentences, CC BY 2.0 FR. **Attribution is required**, so keep sentence IDs/authors and add a Credits screen. The corpus has errors, so verify every sentence you use.
   - **Frequency lists** (e.g. OpenSubtitles-based Turkish lists such as hermitdave/FrequencyWords): prioritize spoken, high-frequency words.
   - **CEFR curricula for Turkish:** Yunus Emre Institute (Yedi İklim A1–A2) and university TÖMER programs (Gazi, Ankara, İstanbul). Extract the **themes, functions ("can-do" goals) and grammar order** for A1, A2 and B1.
   - **Tureng**: technical and workplace terms.
3. **Write `/docs/CURRICULUM.md`** with the full day-by-day plan (§5), then **stop and show me a summary** before building.

**Copyright rule:** do not copy text, dialogues, images or audio from the Maarif Türkçe books (or any all-rights-reserved book) into the app. You may follow their **theme and grammar order** and write original content in the same style. Everything else must be original or properly licensed and credited.

## 4. Tech stack and iPhone constraints

- **Plain HTML + CSS + JavaScript (ES modules), no framework, no build step.** It must deploy as static files to GitHub Pages.
- **Storage:** IndexedDB (small wrapper written in-house) as the main store, mirrored to localStorage on every write. On first launch call `navigator.storage.persist()`.
- **Service worker** that caches the app shell and all content/audio, so it works offline. Version the cache, and show an "Update available, tap to reload" banner when a new version is deployed.
  - **Two caches, decided 2026-12-12.** The shell is versioned on a content hash of every file and replaced on each build; the lessons and audio live in one *unversioned* cache that a new build migrates, refetching only files whose hash changed. Versioning both would make a one-line code fix discard the whole 17.6 MB download. Measured: an update costs 330 KB instead of 17.6 MB.
  - Install precaches the shell plus Day 1 (~1.3 MB) only; later days are cached as they are studied, the next day is fetched quietly in the background, and Settings has an explicit "download everything" with the size shown. This is how §4's "cache all content/audio" and "keep total size reasonable" are reconciled.
- **Manifest:** `display: standalone`, Turkish-flag-inspired theme color, plus a 180×180 `apple-touch-icon`. Respect iPhone safe areas (notch / home bar).
- **Home Screen vs Safari:** an iPhone Home Screen web app has its **own storage, separate from the Safari tab**. Show an install guide (Share → Add to Home Screen) when the app is opened in Safari instead of standalone, and warn that progress lives in the Home Screen app.
- **Turkish characters:** above every text input, show tap buttons for `ç ğ ı İ ö ş ü`. Compare answers with `toLocaleLowerCase('tr-TR')` (the I/ı and İ/i pairs break with normal lowercasing). Accept small typos (Levenshtein ≤ 1 on words of 5+ letters) and mark them "almost — check spelling". Use 16px+ font on inputs so iOS doesn't zoom.
- **Audio, in priority order:**
  1. Pre-generated MP3s built on my laptop with `edge-tts`, by `/tools/make_audio.py`, for every word, sentence and dialogue. Two voices for dialogues.
     - **Voices, as of 2026-12-26:** `tr-TR-EmelNeural` (woman), **`en-US-AndrewMultilingualNeural`** (man), `tr-TR-AhmetNeural` pitched down −14 Hz (second male character).
     - **My decision, knowingly against the rule below.** Ahmet read the male half of the dialogues like a machine. I heard eight candidates read the same three lines and picked Andrew. Andrew is an **English-locale multilingual** voice, not a Turkish one, so the warning in this section about English voices teaching the wrong sounds applies to it — Claude put that to me and I chose Andrew anyway. If a Turkish speaker ever tells me his accent is off, the way back is `tools/make_audio.py --voice m --force` with `tr-TR-AhmetNeural` restored in `VOICES`; the filenames use the voice *slot*, not the voice id, so nothing else changes.
     - Only two true Turkish neural voices exist in `edge-tts` (Emel and Ahmet) — verified by listing them, not assumed.
  2. ~~Native recordings from Wiktionary/Lingua Libre where available for single words (credit them).~~ **Dropped 2026-12-12, my decision after listening to a sample:** the Lingua Libre recordings sounded distant and room-recorded next to the neural voices, and 87 of the 92 available words came from one speaker. Use the neural TTS for the whole app instead. `tools/get_native_audio.py` still exists and works if we ever change our minds, but it is not part of the build.
  3. Fallback: `speechSynthesis` with `lang = 'tr-TR'`, triggered only by a tap. Do not depend on `getVoices()` listing a Turkish voice; on iOS it can be incomplete. **If the device has voices but no Turkish one, stay silent and say so** — reading Turkish with an English voice teaches the wrong sounds.
  - Add a playback speed toggle (0.75× / 1×). The 0.75× files are generated separately at a slower rate, not slowed down with `playbackRate`, which smears the consonants.
- **Prosody — the audio must sound like a Turkish speaker, not a reader.** The TTS endpoint accepts no SSML (tags get read aloud), so phrasing comes from the text and the voice choice:
  - **One line, two speakers → two voices.** A written exchange (`— Hoş geldiniz! — Hoş bulduk.`) is synthesised as separate turns, each in its own voice, joined by a 0.40 s gap (0.65 s slow). Which voice speaks first is declared in the content as `voices: ["f","m"]`, because that is a meaning decision. Never let one voice read both halves.
  - **Never splice inside a sentence.** Synthesising clauses separately gives each its own falling contour and the result sounds like a list. One sentence, one synthesis; commas and full stops carry the pauses (measured: a comma ≈ 0.17 s, a full stop ≈ 1.2 s).
  - **Punctuation is prosody.** Vocatives take a comma (`Merhaba, Ayşe.`) — correct per TDK and it is also where a speaker pauses.
  - **A word alone is said more deliberately** than the same word in a sentence: isolated vocabulary and recap cards are generated at −8%, sentences at the voice's own pace.
  - **Letter names, not letter noises.** A lone consonant is read as its Turkish name (`ğ` → "yumuşak ge"); vowels are left as themselves.
  - **Syllable hyphens are visual.** `Şu-ra-da` is spoken "Şurada"; a hyphen between two capitalised words becomes a pause instead (`Türk-Arap` → "Türk Arap").
  - Every file is levelled to **−16 LUFS**, so the volume never jumps mid-lesson.
- **No push notifications** (on iOS they need a server). I'll set a daily iOS Reminder myself.
- Keep total size reasonable: lazy-load each level's content and audio.

## 5. Curriculum structure

- **Unit = 7 days:** Days 1–6 are new lessons; Day 7 is a **Unit Review + Unit Test**.
- **Plan (estimate — adjust it after your Phase 0 research and tell me why):**

| Level | Units | Days | New words (approx.) | Focus |
|---|---|---|---|---|
| A1 | 12 | 84 | ~550 | Survival: greetings, numbers/prices, café/restaurant, transport, hotel, directions, shopping, time, family, daily routine |
| A2 | 14 | 98 | ~850 | Life in Turkey: renting (kira, depozito), bank, doctor, phone line, official offices, past and future tense, describing experiences, workplace basics |
| B1 | 16 | 112 | ~1,100 | Work: job interview, CV, emails, meetings, phone calls, opinions; engineering/technical Turkish (pompa, debi, basınç, verim, atık su, arıtma tesisi, güneş enerjisi santrali, teklif, şartname) |

- Grammar must follow standard TÖMER/Yunus Emre order, e.g. A1: vowel harmony, personal suffixes, locative/dative/ablative, plural, possessive, -yor present, var/yok, question particle mi, accusative, imperative. Verify against the curricula you researched.
- **Maarif Türkçe alignment:** order each level's themes to follow the matching Maarif Türkçe book's units, so I can open the book for extra reading on the same topic as the day's lesson.
- Each lesson object (JSON in `/content/<level>/unit-XX/day-YY.json`) must include: `id, level, unit, day, title, canDo` (one CEFR can-do sentence), `vocab[]`, `grammar`, `dialogue`, `exercises[]`, `quiz[]`, `estMinutes`.
- Each vocab item: `tr, en, ar, ipa, audio, example {tr, en}, source, arabicOrigin (bool), arabicCognate, falseFriend (bool), note`.
- Any line written as a two-party exchange (`— Hoş geldiniz! — Hoş bulduk.`) also carries `voices: ["f","m"]`, naming who speaks first; see the prosody rules in §4.

## 6. The daily lesson (target 15–20 min)

| Block | Time | Content |
|---|---|---|
| 1. Warm-up review | 4–5 min | Spaced-repetition cards that are due (cap 40; most-overdue first) |
| 2. New words | 4 min | 8–10 items: audio → meaning → Arabic bridge note → mini recall |
| 3. Grammar bite | 3 min | ONE point, 3 examples, 1 "spot the pattern" question |
| 4. Listening | 3 min | Short realistic dialogue (2 voices) set in Turkey; play, answer 2–3 questions, then show the transcript |
| 5. Practice | 3 min | Mix: sentence builder (drag words), suffix fill-in, translate EN/AR→TR, listen-and-type |
| 6. Speak | 1–2 min | Shadowing: play line → I repeat aloud → self-rate (good / okay / again) |
| 7. Exit quiz | 2 min | 5 questions from today's lesson; the score is stored |

- Track actual time spent. If lessons consistently run over 20 min, shorten the review cap and the practice set automatically.
- Spaced repetition: **SM-2** (or FSRS if you can implement it cleanly) per card. Wrong answers in quizzes create or reset cards.
- **Arabic bridge rules:** tag Arabic-origin words with a badge and show the Arabic word (e.g. kitap ← كتاب, saat ← ساعة, hesap ← حساب, lazım ← لازم, ders ← درس). Explain sound changes (e.g. ق/ع/ح not pronounced as in Arabic; final consonant mutations like kitap → kitabı). Show **false friends** with a red warning, e.g. *fakat* = "but" (not فقط "only"), *misafir* = "guest" (not مسافر "traveler"), *hala* = father's sister (Arabic خالة is the mother's sister; in Turkish that's *teyze*), *kaza* = "accident". Verify every claim against TDK/Wiktionary etymology before including it.
- **UI language:** English during A1. From A2, gradually switch button labels and instructions to Turkish (immersion), with a long-press translation.

## 7. Progress, auto-save and missed-day logic

**"Day" means the lesson number, not the calendar date.** Day N is the first lesson not yet completed.

- Save state after every answer: `{currentDay, lessonInProgress {id, blockIndex, itemIndex, answers}, completedDays[], srsCards{}, testResults[], lastSessionDate, streak, settings}`.
- Finishing a lesson → mark the day complete → `currentDay + 1` → show "Day N done ✓ — see you tomorrow for Day N+1".
- Default is **one new lesson per calendar day**; I can unlock one extra per day in Settings. Extra review is always available.
- Dates use the device's local timezone. Compute `gap` = full calendar days since the last completed session.

**Comeback rules (when I open the app after a gap):**

| Days missed | What the app does |
|---|---|
| 0 | Normal lesson |
| 1 | Normal lesson; warm-up review extended to ~6 min |
| 2–3 | "Geri dönüş" recap (5 min after 2 days, 6 after 3): grammar + key words of the last 2 lessons as a block in front of today's lesson, which is trimmed to keep the total ≤ 20 min |
| 4–7 | Revision day (15 min): ~9 min actually revising the last days of the unit he has studied (grammar + his shakiest words, weakest SM-2 ease first), then a 10-question check. **Changed 2026-12-26:** a new lesson is offered straight afterwards whatever the score. <70% also queues the weakest day as a suggested replay and says so, but never blocks |
| 8–21 | Revision day + checkpoint test on the last 2 units. <60% → move me back to the start of the weakest unit (ask me first, showing scores) |
| 22+ | Re-placement test across everything completed so far; the app proposes a resume day based on results, explains why, and I confirm |

- Cap the review backlog so a long gap never creates a 200-card session: prioritize by overdue ratio and spread the rest over the next days.
- Never silently erase progress. Rolling back only moves `currentDay`; history stays.

## 8. Tests

- **Exit quiz:** every lesson (5 questions).
- **Unit test:** every Day 7 (20 questions: vocab, grammar, listening, one short typed sentence). Pass mark 75%; below that, the app schedules a remedial mini-lesson on the weakest items before continuing.
- **Pop quiz:** random 3-minute quiz inserted every 8–12 lessons, drawing from all earlier material (surprise, not on a fixed day).
- **Level exam:** after the last unit of A1/A2/B1 (40 questions incl. listening and a dialogue-completion task). Pass 80% to "complete" the level; otherwise targeted review days, then a retake.
- Store all scores; show trends.

## 9. Screens

1. **Home:** big "Start Day N" button (or "Continue Day N — 60% done"), today's estimated time, streak, level progress bars (A1 x%, A2 y%, B1 z%), overall journey %.
2. **Lesson player:** progress bar across the 7 blocks, minimal UI, large tap targets, works one-handed.
3. **Progress:** calendar heatmap, per-level %, words learned/mastered, quiz/test history, weakest topics.
4. **Review:** free spaced-repetition review and a searchable word list with Arabic-origin filter.
5. **Settings:** extra lessons per day, audio speed, show/hide Arabic, **Export backup** (JSON via the iOS share sheet) and **Import backup**, reset (double-confirm), Credits/licenses.
- Prompt me to export a backup once a week.

## 10. Content quality rules

- Modern, everyday Istanbul Turkish. Natural, polite (siz) forms for strangers/work, sen forms for friends, with a note on which is which.
- Every Turkish sentence must be grammatically checked (vowel harmony, consonant mutation, suffix order). When unsure, check it against Tatoeba/Wiktionary examples and mark `"verified": true` only after checking.
- Use realistic Turkey contexts: İstanbulkart, metrobüs, simit, çay ocağı, kira, e-Devlet, SGK, ikamet.
- No made-up etymologies. If the Arabic origin can't be confirmed, set `arabicOrigin: false`.

## 11. Build order

1. Phase 0 (inventory, research, curriculum) → **stop for my review.**
2. App engine + storage + auto-save + lesson player + Home/Progress, using **A1 Unit 1–2 content only.**
3. Tests: unit tests (Node's built-in test runner) for the SM-2 scheduler, day advancement, and every gap rule, using a fake clock. Add a hidden debug panel (tap the version number 5×) to set a fake "today" so I can test missed-day behavior on the phone.
4. Audio script + offline service worker + install guide.
5. Deploy to GitHub Pages; I install it on my iPhone and test for a few days.
6. Fill the rest of A1, then the A1 level exam. Then A2, then B1, one unit at a time, with me checking each batch.

## 12. Working rules for you (Claude Code)

- Small commits with clear messages; commit after each working step.
- Before deleting, renaming or overwriting any of my original files, show me what will change and wait for my OK.
- Keep a `/docs/CHANGELOG.md` and keep this file updated if we change a decision.
- When you finish a phase, tell me in under 10 lines: what's done, what to test on the iPhone, and what's next.
- **After any content change, run `.venv/Scripts/python tools/release.py`** and push only if it prints `=== ready ===`. It rebuilds `content/index.json`, the audio and `sw-manifest.js`, then runs the tests, in that order. Decided 2026-12-26: adding a unit must be writing JSON, not writing code, so the index is generated from the day files plus the `### Unit N — Title · Days A–B` headings in CURRICULUM.md, never edited by hand. `npm test` fails and names the day if it was not re-run.
- `make_audio.py` exits 0 even when recordings failed — the speech service drops connections under load. Never trust its exit code; read its `made N, skipped N, failed N` line. `release.py` does this and retries.

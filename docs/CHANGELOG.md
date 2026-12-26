# CHANGELOG.md — Türkçe Yolu

## 2026-12-26 (ninth pass) - Readable grammar, and one command to ship

**Grammar tables keep their columns on a phone.** An explanation mixes prose,
which must wrap, with small space-aligned tables, which must not — wrapping
destroys the columns that carry the meaning. They shared one `<pre>` in a
proportional font, so at 375px nothing lined up and rows broke mid-phrase:
"just there, where you are / pointing". `explainParts()` in `ui.js` now splits
an explanation and the grammar block renders each run in its own element.

A table is recognised by its **columns**, not its indent. Day 1 indents two
long sentences about the i / dotless-i pair; boxing those would mean scrolling
109 characters to finish a sentence, so they stay prose. A row wrapped by hand
onto a deeper indent still belongs to its table, which is how Day 10's sen/siz
block survives. This repaired the fourteen days already written without
touching their content. Measured at 375px: 44 characters fit, the widest table
scrolls inside its own box, and the page itself does not scroll sideways.

**Adding a unit is now content, not code.** `content/index.json` is how the app
finds its lessons, and it was edited by hand — the step easiest to forget, and
the one that makes a finished unit invisible. `tools/make_index.py` generates
it from the day files plus the `### Unit N — Title · Days A–B` headings in
CURRICULUM.md. It reproduces the hand-made file exactly: all 21 day rows
identical, with Units 1-2 gaining the fuller Maarif reference.

`tools/release.py` runs the four steps that must all happen and must happen in
order — index, audio, manifest, tests — and prints `=== ready ===` only if
every one passed. `--check` reports staleness without changing anything.

It also works around a bug that has cost this project twice: **make_audio.py
exits 0 even when recordings failed**, because the speech service drops
connections at random under load. release.py reads the printed summary instead
of the exit code and retries the gaps rather than leaving silent lines.

Six tests in `test/index.test.js` fail if the index was not regenerated, and
name the day the app cannot see. Verified not to be vacuous: adding an
unregistered day-22 file failed two of them and `make_index.py --check` named
day 22. 503 tests pass.

`docs/DEPLOY.md` now documents adding a unit end to end, and CLAUDE.md §12
records both decisions.

## 2026-12-26 (eighth pass) - Unit 3: the classroom

Build order step 6 begins. Days 15-21 are written, so the app now holds three
units of the twelve A1 needs.

**What Unit 3 teaches.** Day 15 bu/su/o with ne and kim; Day 16 everyday
objects and `bir` doing duty as "a"; Day 17 the mI question particle; Day 18
var and yok; Day 19 the plural -lAr; Day 20 classroom language. Day 21 is the
review and its 20-question test.

**Fifty new words, each one checked before it was written in.** Origin came
from TDK's `gts` endpoint (RESEARCH.md 2.2 - queried on the laptop at build
time, nothing from TDK ships) and frequency from `tools/tr_50k.txt`. Twelve
are Arabic-origin, 24% of the unit, a little above the 18-20% CURRICULUM.md
plans for A1 but these are the words the frequency list actually puts first.

Three claims were checked rather than assumed, and all three came back against
what the spelling suggests: **tahta** is Persian, **para** is Persian, and
**sandalye** is Arabic but not the word Obada would use (he says كرسي). Each
note says so instead of claiming a bridge that is not there.

**hayir is a false friend, and now says so.** It is خير, "good", but everyday
Turkish uses it for "no". The badge is red and the note explains that the
Arabic sense survives only in `hayirli olsun`.

**var and yok are taught through Syrian Arabic.** They do the work of فيه and
ما فيه, which makes this the cheapest grammar in the unit for this learner.
Day 18 says that outright.

**Two fixes the checks caught.** Day 17 had two vocabulary examples written as
two-party exchanges with no `voices`, which CLAUDE.md section 5 requires -
without it one voice reads both halves. Day 21 had 21 questions, not 20, and
the extra one asked whether something "across the room" was su or o, which is
genuinely ambiguous; dropping it fixed the count and the question.

**`su` collides with `su`.** The demonstrative folds to the same filename as
"water", already recorded in Unit 1. It is written to `audio/a1/shu.mp3`.

`content/index.json` now lists Unit 3 and days 15-21. The word-count test was
widened from 101 to 151 words and says what the next unit should do to it.

## 2026-12-26 (seventh pass) - English interface, a real comeback, a problem log

Four of the five things Obada asked for in this update.

**The interface is English.** `js/strings.js` holds every word the interface
says, in English and Turkish, and the fourteen files that used to hardcode
Turkish read from it. §6 always planned for English through A1 and Turkish from
A2; the app did neither, so this was a rewrite waiting to happen twice.
`test/strings.test.js` reads the source and fails if a key the code uses is
missing from either table. The Turkish being learned is untouched.

Found while converting: the streak read `s.streak === 1 ? 'gun' : 'gun'`, both
branches the same; `.levelrow .lvl` was a fixed 32px sized for "Yol", so
"Journey" ran through its progress bar; and `<html lang="tr">` made the browser
uppercase English with Turkish rules, rendering "Revision day" as "REVISION
DAY" with a dotted I.

**A comeback day revises before it tests.** §7 described a 5-minute recap after
2-3 days and "15 min: review of the current unit, then a 10-question check"
after 4-7. `planSession` filled in `plan.recap` and nothing read it; the
revision band went straight to the check. Both are built now, from the lessons
he was away from: grammar, then his shakiest words by SM-2 ease, then recall.

Also fixed: a revision day landing on a unit boundary quizzed material never
opened, because `currentDay` is the *next* lesson and the current unit had no
completed days. `unitToRevise()` walks back.

**Decision changed (Obada, 2026-12-26):** finishing a revision day opens the
next lesson whatever the score. Under 70% still queues the weakest day and says
so, but no longer claims to block anything - it never did. CLAUDE.md §7 updated.

**The app records its own problems.** No backend and no analytics (§1) meant a
fault on the phone left no trace. `js/errors.js` keeps the last 50 distinct
problems on the device; Settings -> Problem report shows them and shares the
text through the iOS share sheet. Nothing is sent anywhere. The one that
mattered: `Session.update` caught save failures into a field only the hidden
debug panel read.

**Four review findings fixed.** The real one: the warm-up skipped review cards,
because block 0 is rebuilt from the due set on every open while the saved
cursor is a number. Also: a Day 7 unit test did not count towards the
once-a-day gate. Two more (an answer filed against the wrong item, a double tap
completing a lesson twice) are changed but *not reproduced* - the tests pass
with and without the fix, so they are hardening, not demonstrated repairs.

**The male voice is Andrew.** `en-US-AndrewMultilingualNeural` replaces
`tr-TR-AhmetNeural` for the "m" slot; 78 files regenerated. `m2` stays Ahmet
pitched down, so two men in a dialogue are now two different voices rather than
one voice pitched twice. Obada chose this after hearing eight candidates, and
knowing §4's warning that an English-locale voice teaches the wrong sounds -
the reasoning and the way back are recorded in §4 itself.

`make_audio.py --voice m` is new: rebuild one voice without touching the other
300-odd files.

Levelling fixed in the process. `normalise()` capped its gain at the available
headroom, so a peaky file never reached the target. Andrew has a wider crest
factor than Ahmet and the first run left the male lines at -16.4 to -19.8 LUFS,
a 3.4 dB jump between lines. It now applies the full gain and limits the true
peak instead. Measured over all 78: -16.1 to -17.2, spread 1.1 dB, mean -16.6.
The untouched female files are -16.4 to -18.2, so the speakers are within
0.6 dB of each other.

Noted, not changed: short clips carry up to ~1.2 s of trailing silence (a
one-word file is 1.872 s whatever the word). Pre-existing - the female files
built weeks ago have the same floor - and harmless; the speech is complete.

405 tests pass.

## 2026-12-12 (sixth pass) - live on GitHub Pages

Build order step 5 is done: the app is deployed and verified on the real URL.

**https://ObadaAlmasri200.github.io/turkce-yolu/**

- Repository `ObadaAlmasri200/turkce-yolu`, public (Pages is free only for public
  repositories). 838 files, 23 MB. No source PDF has ever been committed - verified,
  `git ls-files` lists none, which is what the first line of `.gitignore` is for.
- Pages serves `main` at `/ (root)`. No workflow: there is no build step, and
  `.nojekyll` stops Jekyll dropping anything beginning with an underscore.

**Verified against the live site, not assumed**

- Every deployed file's SHA-256 matches the hash the manifest recorded locally -
  checked across HTML, JS, CSS, JSON, PNG and MP3. This is what the CRLF normalisation
  of the fifth pass was for: had the bytes differed, the worker would have treated the
  whole 17.6 MB as changed on first install.
- The service worker registers at scope `/turkce-yolu/`, activates and takes control.
  Shell cache `turkce-yolu-shell-208b3b072899` holds 33/33; `turkce-yolu-media` holds
  Day 1 at 53/53, plus Day 2 pulled in quietly by the warm-ahead.
- `start_url` and `scope` are relative, so they resolve to `/turkce-yolu/` rather than
  the domain root - the specific thing that breaks Add to Home Screen on a project site.
  All three manifest icons and the 180x180 apple-touch-icon return 200.
- Cached audio was read back out of the cache and checked for real MP3 frame bytes.

**A false alarm worth recording.** The in-app browser pane refused to register the
worker ("An unknown error occurred when fetching the script") while `sw.js` and
`sw-manifest.js` both fetched fine at 200 with the right MIME type. That was the pane's
own sandbox: the same URL in ordinary Chrome registers and caches correctly. Nothing
was changed in response to it.

**Privacy.** The six commits now carry only `305440490+ObadaAlmasri200@users.noreply.github.com`.
The rewrite left the tree hash byte-identical, so not one file changed. The pre-rewrite
history survives only locally at `refs/original/refs/heads/main`; `git push` sends only
`refs/heads/*`, so it was never published.

**Next** - CLAUDE.md §11 step 6: the rest of A1, then the A1 level exam, then A2, then B1.

## 2026-12-12 (fifth pass) - ready to deploy

Step 5 prepared, up to the point where it needs a GitHub repository to exist.

- **`docs/DEPLOY.md`**, with the subpath case verified rather than assumed. A
  Pages project site serves from a subdirectory, which is where relative paths
  and service-worker scopes usually break; the app was served under
  `/turkce-yolu/` and the worker scoped correctly, the cached URLs came back
  correctly prefixed, and with that server killed it still opened and played
  Day 1's audio.
- **History rewritten to the `@users.noreply.github.com` address.** Pages is
  free only for public repositories, and GitHub shows commit author emails on
  public ones, so the six commits would have published a personal address
  permanently. Tested on a throwaway clone first; the real run left the tree
  hash byte-identical, so not one file changed. The original history is kept
  locally at `refs/original` and is not pushed.
- **Caught my own leak:** the first draft of DEPLOY.md quoted the personal
  address in its own warning about publishing it, in a tracked file. Removed,
  and the commit amended so it never existed in history.
- Confirmed what a public repository would and would not contain: 838 files,
  23.4 MB, of which 19 MB is audio. The Maarif books are all-rights-reserved
  and `.gitignore` keeps every PDF out of git; `git ls-files` lists none.

## 2026-12-12 (fourth pass) — v0.4.0: offline

Step 4 of the build order, minus the audio script which landed earlier.

- **`sw.js`** caches the app shell and Day 1 on install (~1.3 MB), every lesson
  as it is studied, and the next day quietly in the background. §4 asks for all
  content and audio to be cached *and* for the total to stay reasonable with
  lazy loading; at ~17.6 MB those pull against each other, so the resolution is
  a small install, caching as he goes, and an explicit **"Tüm dersleri indir"**
  in Settings with the size shown, for the evening before a trip.
- **`tools/make_cache_manifest.py`** writes `sw-manifest.js`: the file list,
  grouped by lesson day, and a **build id that is a SHA-256 of every file's
  bytes**. A service worker only reinstalls when its script — or a script it
  imports — changes byte for byte, so hashing the content is what makes a new
  version actually reach the phone. A hand-bumped number would eventually be
  forgotten, leaving a stale app with no banner and no way to tell.
- **Update banner**, as §4 requires. Verified end to end in Chrome: a new build
  installs and waits while the old one keeps serving, the banner appears by
  itself, tapping it hands over, the page reloads, and the old build's cache is
  deleted — one cache left, 147 entries, no waiting worker.
- **Offline verified by killing the server**, not by trusting the code: with
  `http.server` stopped, the app opened, Day 1's JSON loaded, and the word, its
  slow twin, the example sentence and a dialogue line all played from cache. A
  day that was never cached returns a clean 504 instead of hanging.
- `addAll` caches one file at a time rather than `cache.addAll`, which rejects
  the whole batch if any single request fails — 50 audio files on a flaky
  connection would otherwise cache nothing at all.
- **Two caches, not one.** The shell is versioned and replaced on every build;
  the lessons are not. A single versioned cache would have meant that shipping
  a one-line code fix threw away the whole 17.6 MB download and left him
  without his offline lessons until he noticed and tapped again — on Cairo
  mobile data that is a real cost. So the media cache is unversioned, and a new
  build migrates it, refetching only the files whose hash actually changed.
  Measured against the dev server's own request log: an update that touches one
  line of JavaScript now costs **330 KB over 35 requests, with zero audio
  refetched**, where before it cost all 17.6 MB.

Two things found along the way:

- **41 text files were CRLF in the working tree** — my own edits had been
  writing Windows line endings all session. `.gitattributes` stores LF, so the
  bytes I was hashing locally were not the bytes GitHub Pages would serve, and
  the build id would not have matched the deploy. All normalised to LF.
- The built-in browser pane refuses to register a service worker at all (even
  an empty one), so this had to be verified in real Chrome. Worth remembering
  next time offline behaviour needs checking.

366 tests. The new ones check the manifest against the same path helpers the
app uses, so a file the app plays can never be missing from the cache, and
recompute the build hash so a stale manifest fails the suite.

## 2026-12-12 (third pass) — v0.3.0: audio that sounds like a speaker

Obada compared the native Lingua Libre recordings against the neural voice and
chose the neural voice: the human recordings "sound very far", being room
recordings at inconsistent distances, and 87 of the 92 available words came
from one speaker. **Decision: neural TTS for the whole app.** The fetcher is
kept and works, but is not part of the build. CLAUDE.md §4 records this.

He also asked for the audio to be phrased the way a Turkish speaker phrases it.
The endpoint accepts **no SSML** — verified by measurement: a `<break>` tag is
read aloud, and a longer number inside it makes the file longer. So phrasing
comes from the text and the voice choice, and these are now the rules:

- **One line, two speakers → two voices.** A written exchange such as
  `— Hoş geldiniz! — Hoş bulduk.` is synthesised as separate turns, each in its
  own voice, joined by a 0.40 s gap (0.65 s on the slow file). Who speaks first
  is declared in the content (`voices: ["f","m"]`) because it is a meaning
  decision: Obada is the one arriving in *hoş bulduk* and the one leaving in
  *hoşça kalın*, and alternating blindly would have put him in a woman's voice
  half the time. A test fails any new exchange that does not say who speaks.
- **Never splice inside a sentence.** Separate clauses get separate falling
  contours and the result sounds like a list read aloud. One sentence, one
  synthesis. Pauses come from punctuation — measured at ≈0.17 s for a comma and
  ≈1.2 s for a full stop.
- **Punctuation is prosody.** Vocatives now take their comma — `Merhaba, Ayşe.`,
  `Günaydın, Fatma Hanım.` — which is both correct per TDK and exactly where a
  speaker breathes.
- **A word alone is said more deliberately** than the same word inside a
  sentence, so isolated vocabulary and recap cards are generated at −8%.
- **Letter names, not letter noises.** The alphabet lesson's bare `ğ` is spoken
  "yumuşak ge", as a teacher says it. Vowels are left as themselves, since a
  vowel's name is its sound.
- **Syllable hyphens are visual only.** `Şu-ra-da` is spoken "Şurada"; a hyphen
  between two capitalised words becomes a pause instead, so `Türk-Arap` does not
  turn into one invented word.
- **Everything levelled to −16 LUFS.** The synthetic files ranged from −18.8 to
  −16.3, so the volume jumped between a word and its example sentence.

Two bugs of mine, both found by measuring rather than assuming:

- The silence trim ran at −45 dB, which is *above* the level of a quiet Turkish
  fricative. It cut "harf" from 0.80 s to 0.30 s, removing the /h/ and the /f/ —
  a file that sounds fine until you realise it is teaching the wrong word. Now
  −60 dB keeping 0.12 s, with a guard that re-converts untrimmed if a trim would
  remove more than 30% of a word, and a test that fails anything under 0.3 s.
- `ffmpeg` cannot infer a container from a `.part` extension, so the four
  spliced exchanges failed silently into the log. The concat step now passes
  `-f mp3`.

And one piece of etiquette I got wrong: the first fetch fired 92 requests at
Wikimedia with no delay and earned an HTTP 429 with a ten-minute `Retry-After`.
Worse, a `Retry-After: 1` sent it straight back into the limit every second.
The fetcher now spaces requests, floors any retry at 15 s, widens the gap for
the rest of the run after any 429, and resumes where it stopped.

## 2026-12-12 (later) — v0.2.1: real Turkish audio

The `speechSynthesis` fallback was reading Turkish with whatever voice the
device had. On a machine with no Turkish voice installed — which is most of
them, and this one — that means English phonetics applied to Turkish spelling:
no Turkish pronunciation at all, and robotic with it. Fixed by doing step 4's
audio work now.

- **`tools/make_audio.py`** generates every spoken line with Microsoft's two
  Turkish neural voices via edge-tts, as §4 asks. 782 files, 12.7 MB, covering
  every word, example sentence, grammar example, dialogue line, shadowing line
  and recap card in days 1–14. `--day`, `--force`, `--list` and `--prune`.
- **Two speakers, two voices.** Three dialogues had two men both voiced by
  Ahmet, so a conversation sounded like one person answering himself. Added a
  third voice key, `m2`: Ahmet at −14 Hz and −5%, which reads as an older,
  heavier man. The content keeps its male baker and male bus neighbour rather
  than being rewritten around a TTS limitation. The content validator now
  fails a dialogue whose speakers share a voice.
- **0.75× is a real recording**, not `playbackRate`. Every line has a `.slow.mp3`
  twin generated at −22%. Slowing an MP3 down smears the consonants exactly
  where a learner is listening hardest; genuinely slower speech does not.
- **`js/audiokey.js`** derives the file name for any line from its text, and
  `tools/make_audio.py` mirrors it. A test walks the real content and asserts
  every path the app will ask for exists on disk, which is what catches the two
  halves drifting apart.
- **Notation is never spoken.** `speechText()` refuses lines like the alphabet
  table's `c = ج`, and turns `ev → evde` into "ev, evde" so the progression is
  audible. Lines with nothing to say draw no speaker button at all.
- **The fallback refuses to mislead.** With no recording and no Turkish voice
  on the device, the app stays silent and says so, rather than teaching the
  wrong sounds. An empty `getVoices()` is still treated as "worth trying",
  since §4 warns iOS populates it late.
- Settings now reports what actually happened on the test button: recorded
  voice, slow recording, device voice, or silent.

19 new tests, 324 in total, all green.

## 2026-12-12 — v0.2.0: app engine, lesson player, tests

**Build order steps 2 and 3 (CLAUDE.md §11): app engine, lesson player, Home/Progress, and the test suite.**

### App engine
- `js/clock.js` — the single source of "now", injectable, so every date rule is testable and the debug panel can fake a day. Local time throughout, never `toISOString()`.
- `js/store.js` — in-house IndexedDB wrapper mirrored to localStorage on every write, with a serialised write queue so two fast answers cannot interleave, and newest-wins reconciliation when the two backends disagree. One dead backend does not lose an answer.
- `js/state.js` — the state shape of §7, forward-compatible `migrate`, and the `Session` auto-save hub: one write per answer, never a "save" button. Backup export/import validated before it is applied.
- `js/srs.js` — SM-2, pure. Cards are created by new words and created-or-reset by wrong answers; `selectDue` caps the queue and ranks by overdue ratio, so a 1-day card two days late outranks a 60-day card ten days late.
- `js/progress.js` — the 294-day, 42-unit map, day advancement, the daily-lesson gate, streaks and the progress maths.
- `js/gaps.js` — the six comeback bands of §7, as data, with the apply-the-result functions for the revision check, the checkpoint and the re-placement test.
- `js/turkish.js` — `tr-TR` comparison with explicit İ→i / I→ı handling, and typo tolerance (Levenshtein ≤ 1 on words of 5+ letters) reported as "almost — check spelling".

### Lesson player and screens
- `js/blocks/items.js` flattens the seven blocks of §6 into one addressable sequence, so the saved cursor resumes at the exact exercise. Trimming (the 2–3 day band) halves practice and shortens shadowing, never the new words or the exit quiz.
- `js/exercise.js` renders and grades all seven exercise types: choice, type, suffix, build, match, listen, write.
- `js/lesson.js` drives the blocks, banks real time spent, updates the deck and closes the lesson out.
- `js/screens/check.js` runs the generated quizzes — revision check, checkpoint, re-placement, placement, pop quiz, remedial — and applies the band rule. A rollback or a resume day is always proposed with the scores and confirmed, never applied silently.
- `js/quizgen.js` builds those quizzes from questions already written and verified in the content, rather than inventing them at runtime.
- Home, Progress, Review (free drill + searchable word list with the Arabic-origin filter) and Settings (extra lesson, audio speed, Arabic toggle, backup export/import via the iOS share sheet, double-confirm reset, credits).
- `js/debug.js` — the hidden panel, opened by tapping the version number five times: fake clock, day jumps sized to each gap band, a `planSession` dump and state tools.
- `index.html`, `css/app.css`, `manifest.webmanifest` and the generated icons. Safe areas, 48px tap targets, 17px inputs so iOS does not zoom, dark mode, and the install guide that explains the separate Home Screen storage.

### Content
- A1 Units 1–2, days 1–14: 100 words, all TDK-checked for origin before any Arabic-bridge claim was written. Two unit tests of 20 questions at a 75% pass mark.
- `content/index.json` as the manifest; `tools/add_freq_rank.py` injects real OpenSubtitles frequency ranks (99 of 100 words are inside the top 50,000).

### Tests — 305, all green
`node --test test/`, no dependencies. Covers SM-2 (ladder, lapses, EF floor, capping), day advancement (including that a rollback moves only `currentDay` and replaying a unit steps forward one day at a time), **every gap band at both of its boundaries**, the auto-save and resume guarantee, backup round-trips, the block/cursor model, all seven exercise types through a DOM stub, and a validator that checks every content file against §5's schema and §10's rules.

### Decisions and fixes worth recording
- `rollbackToUnit` no longer deletes completed days — §7 says history stays — and `completeLesson` advances `day + 1` rather than deriving the next day from `completedDays`, which would have jumped a rolled-back learner straight back to where they were.
- `weakestDayIn` was reading `score` as `{correct, total}` when it is stored as a ratio; it now handles both shapes, and an unmeasured day ranks worst, since that is the one worth re-doing.
- `accuracy` counts exit quizzes as well as tests, so the Progress screen does not read "—" until day 7.
- Still deferred to step 4: the service worker, and `tools/make_audio.py`. Until the MP3s exist the app falls back to `speechSynthesis` with `lang='tr-TR'`, triggered only by a tap.

## 2026-12-11 (later) — Phase 0 decisions applied, CURRICULUM.md v2

**Decided by Obada** (recorded in RESEARCH.md §5): placement check on first launch · **Maarif
themes for A1 and A2, adult themes for B1** · hybrid audio · FSI dropped in favour of mining his
own lesson recordings. `git init` still not decided.

**Changed — `docs/CURRICULUM.md` rewritten as v2**

- **A1 rewritten** to follow Maarif Türkçe A1 unit for unit: a pre-unit from its `MERHABA` opener,
  then its Units 1–10 in order. Its Units 2 and 3 are split along their own A/B seam (Unit 3 alone
  carries the whole basic case system plus possessives and genitive); Units 9 and 10 merge, as both
  are future tense. 10 → 12 units with no invented themes.
- **A2 rewritten** to follow Maarif Türkçe A2 unit for unit, with its Units 1, 4, 8 and 10 split at
  their A/B seam. 10 → 14 units.
- **B1 unchanged in substance** — adult and work themes as planned, Maarif B1 grammar order kept.
  One fix: Day 207 now teaches relaying speech as an *introduction* only, with the full
  indirect-speech system left at Unit 42 (Maarif B1 Unit 9), where it belongs.
- **Added `Pratik Hayat`**: 8 optional standalone lessons (renting, bills, bank, phone line, doctor
  via MHRS, e-Devlet/ikamet, apartment life, emergencies), unlockable from the Review screen from
  Day 85, outside the day count, each using only grammar already covered. This exists because
  Maarif A1/A2 never cover any of it, so following their themes would otherwise push practical
  living material past Day 183.
- **Weak-spot day map renumbered** for the new A1 ordering: `saat kaçta` → Day 44,
  `ne kadar`/`bu kadar` → Day 57, `mı/mi` → Day 17, `Kadıköy'e` → Day 33, `-um` after `o` → Days 30
  and 82, tens 70–90 → Day 58, `ı`→`e` → Days 1 and 47.
- **Expected placement revised** from Day 30–40 to **Day 25–35**, because the Maarif order
  front-loads material the current track skipped entirely (everyday objects, plural `-lAr`,
  ordinals, demonstratives, kinship, rooms and furniture).
- **Note on UI language** added at A2: labels move gradually into Turkish from Day 85, ~20% at
  Unit 13 rising to ~80% by Unit 26, long-press to translate (CLAUDE.md §6).
- Unit and word totals unchanged: 42 units, 294 days, ~2,670 words (A1 verified at 615).

**Retained deviation, flagged for override**

- Accusative `-(y)I` + consonant mutation stays at **Unit 9, Day 59** rather than Maarif's Unit 2B,
  following İstanbul Üniversitesi's ordering. Themes still follow Maarif exactly; this is a grammar
  placement only.

**Still no app code.** Phase 0 only.

## 2026-12-11 — Phase 0: inventory, research, curriculum

**Added**

- `docs/RESEARCH.md` — folder inventory, 11 external sources verified with real licences, three
  CEFR curricula extracted, iPhone storage findings, copyright rules, five open questions.
- `docs/CURRICULUM.md` — full day-by-day plan: 42 units, 294 days, ~2,670 words across A1/A2/B1.
- `docs/CHANGELOG.md` — this file.

**No app code written.** Phase 0 only, per CLAUDE.md §3 and §11.

**Verified, not assumed**

- TDK `sozluk.gov.tr/gts` queried live for 15 words; all 9 Arabic-origin and all 3 false-friend
  claims in CLAUDE.md §6 confirmed, including `hala` ← خالة with the meaning flipped to "father's
  sister". `masa` (Greek) and `pencere` (Persian) confirmed **not** Arabic.
- kaikki.org Turkish extract: 441 MB JSONL, HTTP 200; parsed sample records to confirm
  `etymology_text`, `sounds[].ipa`, `senses[].glosses` and `forms[]` with accusative tags.
- Tatoeba exports downloaded and counted: 750,505 Turkish sentences, 719,393 TR–EN pairs,
  **2,479** TR–AR pairs, **1,152** Turkish clips with audio (829 of them unlicensed).
- hermitdave/FrequencyWords: MIT licence text fetched; `tr_50k.txt` retrieved.
- Commons API: 7,571 Lingua Libre Turkish recordings, 313 in `Category:Turkish pronunciation`.
- Piper `voices.json`: exactly **one** Turkish voice (`tr_TR-dfki-medium`, CC BY-NC-SA 4.0);
  `fahrettin` and `fettah` return 404 on `main` at all three qualities.
- Nişanyan terms of use read: personal non-commercial only, scraping prohibited.

**Findings that conflict with CLAUDE.md — raised for decision, nothing changed yet**

1. **`/source` does not exist.** Four unnamed PDFs in the project root are the Maarif A1 Ders +
   A1 Çalışma + A2 Ders + B1 Ders books, but as 10–19 page front-matter extracts. Their tables of
   contents are complete, which is all CLAUDE.md §3 permits us to use, so the curriculum is not
   blocked. **No FSI material and no UT Austin OER are present.**
2. **"True beginner" is out of date.** `Claude Workspace/Learning/Turkish/progress.md` ends at
   **Day 17, A1 ≈ 28%**, with 15 saved lessons, 183 vocabulary rows and a specific weak-spot list.
3. **Maarif's themes are written for 15-year-olds** in Maarif's own high schools (classrooms,
   school newspapers, "is grandpa's job right for me?"). CLAUDE.md §5 asks for theme alignment;
   I propose grammar-order alignment instead, keeping a per-unit pointer to the book.
4. **`edge-tts` is no longer dependable** — Microsoft 403s on the synthesis handshake, reportedly
   region-dependent. Piper has only one Turkish voice, so two-voice dialogues need a decision.
5. **The Arabic column cannot come from Tatoeba** (2,479 pairs). Arabic glosses will be authored
   and verified by Obada as a native speaker.

**Adjustments proposed to the CLAUDE.md §5 estimate** (with reasons, per that section's request)

- Unit counts unchanged at 12 / 14 / 16, now justified as Maarif's 10 per level plus 2 / 4 / 6
  adult-life and work units the school books have no equivalent for.
- New-word targets raised: A1 550 → **620**, A2 850 → **900**, B1 1,100 → **1,150**. At 8–10 words
  on each of 6 new-lesson days a unit yields 48–60 words, so the old A1 figure was below what the
  structure produces, and under the usual CEFR A1 range.
- Accusative `-(y)I` + consonant mutation moved from Maarif's A1 Unit 2 to **Unit 9**, following
  İstanbul Üniversitesi's ordering, because it is heavy and adjacent to Obada's logged weak spots.

**Next** — awaiting approval of the five questions in RESEARCH.md §5, then Phase 1
(app engine, storage, auto-save, lesson player, Home/Progress, A1 Units 1–2 content only).

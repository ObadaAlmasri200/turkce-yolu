# PROGRESS.md — Türkçe Yolu

**Read this first.** `CLAUDE.md` says what to build; this says how far it got,
what was decided along the way, and what is next. `docs/CHANGELOG.md` has the
blow-by-blow — this file stays short on purpose.

Last updated: 2026-12-26

---

## Where it is

**Live and installable:** <https://ObadaAlmasri200.github.io/turkce-yolu/>
(repo `ObadaAlmasri200/turkce-yolu`, Pages serves `main` from the root, so a
push is a release). App version 0.4.0.

| | |
|---|---|
| Lessons written | **21 of 294** — A1 Units 1–3 |
| Vocabulary | 151 words, 34 Arabic-origin (23%) |
| Audio | 1,198 files, 25.6 MB, all levelled to −16 LUFS |
| Tests | 504, all passing (`npm test`) |

Build order (CLAUDE.md §11): steps 1–5 are **done**. Step 6 — "fill the rest of
A1" — is **in progress**, 3 units of 12.

Obada is testing it on the iPhone. Nothing is blocked on code.

---

## Decisions that are already settled

Do not re-open these without asking him. Each cost real time to reach.

- **Two caches, not one.** A versioned shell plus an *unversioned* media cache
  that each build migrates. Versioning both would make a one-line fix discard
  the whole audio download. Measured: an update costs ~330 KB, not 25 MB.
- **Install precaches the shell plus Day 1 only** (~1.3 MB). Later days are
  cached as studied; Settings has an explicit "download everything".
- **Andrew speaks Obada's half of the dialogues.** `en-US-AndrewMultilingual`
  is an English-locale voice reading Turkish — §4's warning applies and he
  chose it anyway after hearing eight candidates, because Ahmet sounded like a
  machine. Revert path is in CLAUDE.md §4. Filenames use the voice *slot*, so a
  swap costs only a regeneration.
- **Lingua Libre native recordings were dropped** after listening: room-recorded
  and 87 of 92 words from one speaker. `tools/get_native_audio.py` still works
  but is not part of the build.
- **The whole interface is English**, from `js/strings.js`. Only the Turkish
  being learned is Turkish. The A2 immersion switch (§6) is still planned.
- **A comeback day revises before it tests**, and a new lesson is offered
  afterwards whatever the score (CLAUDE.md §7, 4–7 day band).
- **Git history carries the noreply address**, never his personal email. Keep it
  that way: check `git log` authorship before any push.
- **`/source` is not in the repo** and is not on this machine. It is not needed
  — `docs/CURRICULUM.md` already captured the Maarif theme and grammar order,
  and copying their text is forbidden anyway (§3).

---

## How to add the next unit

Adding a unit is **content, not code**. Nothing in `/js` changes to teach new
material.

1. Write `content/a1/unit-04/day-22.json` … `day-28.json`, following an
   existing day's shape and the plan in `docs/CURRICULUM.md`.
2. Run the one command:
   `.venv/Scripts/python tools/release.py`
   — index, audio, manifest, tests, in that order. It prints `=== ready ===`
   only if all four passed.
3. Commit and push.

Verify every word before writing it in (§10): origin from TDK
(`https://sozluk.gov.tr/gts?ara=<word>`, build time only, nothing ships) and
frequency from `tools/tr_50k.txt`. No made-up etymologies.

### Three traps that have already cost time

- **`make_audio.py` exits 0 when recordings failed.** The speech service drops
  connections under load. Never trust the exit code; read its
  `made N, skipped N, failed N` line. `release.py` does this and retries.
- **Filename collisions.** Vocabulary audio is named after the word with
  Turkish letters folded away, so `şu` and `su` collide. `şu` is at `shu.mp3`.
  Give any new collision its own `audio` path in the content.
- **Line endings.** The repo is LF; Windows checks out CRLF. The manifest hashes
  the *served* (LF) form — do not "simplify" that away, or it will describe
  bytes nobody can download.

---

## What comes next

1. **A1 Units 4–12** (Days 22–84), one unit at a time with his review between
   batches, as §11 step 6 asks. Unit 4 is `Burası Neresi?` — locative `-DA`,
   places, ordinals, the imperative.
2. **The A1 level exam** after Unit 12 (§8: 40 questions, pass 80%).
3. Then A2, then B1.

### Known problems, listed and not fixed

Raised with him; none is blocking. Fix only if he asks.

- §6 says shorten lessons that run over 20 minutes, but `completeLesson` never
  records `minutes`, so that never fires.
- A failed audio fetch latches a line silent for the rest of the session
  (module-level `missing` set in `audio.js`). Clears on reload.
- Free review applies full SM-2 to cards that are not due.
- `serveShell()` is network-first.
- A damaged backup can make the app unbootable on import.
- `rollbackToUnit()` is dead code; `check.js` duplicates it inline.
- Day 6 introduces 7 words where §6 asks for 8–10.
- Single-word recordings have ~1.2 s of trailing silence (a floor of 1.87 s).

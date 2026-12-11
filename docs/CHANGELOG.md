# CHANGELOG.md — Türkçe Yolu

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

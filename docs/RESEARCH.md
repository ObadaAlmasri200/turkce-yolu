# RESEARCH.md — Phase 0 findings

**Date:** 11 December 2026
**Status:** Phase 0 complete. Four of the five decisions in §5 settled 11 Dec 2026; no app code written yet.

This document records (1) what is actually in the project folder, (2) every external source
I checked, with its real licence and how we may use it, (3) the CEFR curricula I extracted the
theme and grammar order from, and (4) the decisions taken.

Everything below was verified by fetching the source, not from memory. Where a check failed,
it says so.

---

## 1. Inventory — what is actually here

### 1.1 There is no `/source` folder

CLAUDE.md §3 expects `/source/maarif/`, `/source/fsi/` and `/source/oer/`. None of them exist.
The project folder contains only four unnamed PDFs and CLAUDE.md:

| File in project root | What it actually is | Pages | Usable? |
|---|---|---|---|
| `164f97c4a2c599.pdf` | **Maarif Türkçe A1 Ders Kitabı**, 3rd ed. July 2023, ISBN 978-605-80438-3-1 | 16 | Front matter + **full table of contents** + first 3 pages of Unit 1 |
| `164f97cb078043.pdf` | **Maarif Türkçe A1 Çalışma Kitabı**, 3rd ed. July 2023 | 10 | Front matter + **full table of contents** |
| `164f97cda64f19.pdf` | **Maarif Türkçe A2 Ders Kitabı**, 3rd ed. July 2023 | 18 | Front matter + **full table of contents** + first 4 pages of Unit 1 |
| `164f97d2b3bc99.pdf` | **Maarif Türkçe B1 Ders Kitabı**, 1st ed. July 2023 | 19 | Front matter + **full table of contents** + first 4 pages of Unit 1 |

All four are © 2023 Türkiye Maarif Vakfı, "Bütün hakları saklıdır" (all rights reserved).

**What this means:** these are extracts, not the complete books. The good news is that the
part we are allowed to use — the **theme and grammar order** from the `İÇİNDEKİLER` tables — is
present and complete for all three levels, including the `DİL YAPILARI` (grammar), `SÖZ VARLIĞI`
(vocabulary fields) and `İLETİŞİMSEL İŞLEVLER` (communicative functions) columns. That is exactly
and only what CLAUDE.md §3 permits us to take from them. So **the missing pages do not block the
curriculum.**

**What is missing and does block things:**

- **`/source/fsi/` — not present.** No FSI Turkish Basic Course text, and none of the 56 MP3s.
  This was going to be the public-domain audio and drill backbone. See §2.8 for where to get it.
- **`/source/oer/` — not present.** No *Her Şey Bir Merhaba ile Başlar*. B1-phase material only,
  so this is not urgent, but it is not available.

### 1.2 Material you have that CLAUDE.md does not mention

`D:\Old Data C\Desktop\Other\Turkish\` (outside this project, left untouched):

| File | What it is | Note |
|---|---|---|
| `Turkish Learning Book.pdf` | **İstanbul Yabancılar İçin Türkçe A1 Ders Kitabı**, İstanbul Üniversitesi, 2012 — **complete, 108 pp** | © Kültür Sanat Basımevi, all rights reserved. Theme/grammar order used (§3.2); no text copied |
| `Turkish Learning Notebook.pdf` | İstanbul Yabancılar İçin Türkçe A1 **Çalışma Kitabı**, complete, 56 pp | Same |
| `Turkish_CORE2000.pdf` | TurkishClass101 "2000 Core Words and Phrases", 195 pp | Commercial freebie, all rights reserved. **Do not reuse.** Frequency cross-check only |
| `turkish book words translation.pdf` | A1 glossary prepared for you, 10 Aug 2026, 28 pp | Your own file |
| `lesson 2`–`lesson 10` `.mp4` | 9 recorded lessons, Nov 20 – Dec 8 2025, ~2 GB each (18 GB total) | Your own recordings. Not machine-readable without transcription; see §5 Q4 |

### 1.3 You already have 17 days of progress — this is the biggest finding

`D:\Old Data C\Desktop\Other\Claude Workspace\Learning\Turkish\` holds a live daily-lesson track
run by the `turkish-daily-lesson` skill:

- `progress.md` — the log ends at **`TR-LOG: Day 17 … A1: 28%`**
- `Day-03-*.md` … `Day-17-*.md` — 15 saved lesson files
- `vocab.md` — **183 vocabulary rows** with pronunciation hints, Days 3–17

Covered so far: numbers and prices, politeness, airport and passport, taxi, hotel check-in,
café, restaurant, directions, market and bargaining, time and opening hours, SIM card, small
talk, talking about work.

Your recorded **weak spots**, carried in that log, are specific and still open:

- `kaç saat` vs `saat kaçta` (marked FATAL twice)
- `ne kadar` vs `bu kadar` (marked FATAL)
- dropping the question particle `mı/mi`
- `-e`/`-a` direction ending after `ö`/`ü` words (Kadıköy'e — now fixed)
- `-um` after `o` (rezervasyonum)
- `ı` written and said as `e` in Arabic loanwords (*dahel* for *dahil*)
- tens 70–90 still untested
- unconfirmed since Day 11 — no answers recorded for Days 12–17

**Consequence:** CLAUDE.md §1 says "Turkish level: true beginner". That is no longer accurate.
Starting the new app at Day 1 would re-teach six weeks of work. The app should **import this
state** — see §5 Q1.

---

## 2. External sources — verified licences and how we may use each

### 2.1 Wiktionary via kaikki.org — **primary data source** ✅

| | |
|---|---|
| URL | `https://kaikki.org/dictionary/Turkish/kaikki.org-dictionary-Turkish.jsonl` |
| Verified | HTTP 200, `Content-Length: 462,889,173` (≈ 441 MB uncompressed JSONL) |
| Licence | Wiktionary content: **CC BY-SA 4.0** (plus GFDL dual-licence). The `wiktextract` extractor is a separate tool; the data inherits Wiktionary's terms |
| Attribution | Required: "Wiktionary, CC BY-SA 4.0" + share-alike on derived content |

I range-fetched the first 120 KB and parsed 18 records to confirm the fields we need are really
there. Per entry: `word`, `pos`, `lang_code`, `etymology_text`, `etymology_templates`,
`sounds[].ipa`, `senses[].glosses`, and `forms[]` with inflection tags. A real example:

```
word: pound   sounds: [{"ipa": "/ˈpawnd/"}]
forms: [{"form": "poundu", "tags": ["accusative","definite"]}, {"form": "poundlar", "tags": ["plural"]}]
```

The `forms[]` array with `accusative/definite` tags is what gives us **consonant mutation for
free** (kitap → kitabı), which is one of your recorded weak spots.

**How we will use it:** download once on the laptop, filter to the ~2,700 words the curriculum
needs, and emit a small JSON per level. The 441 MB file never ships to the phone.

### 2.2 TDK Güncel Türkçe Sözlük (sozluk.gov.tr) — **the Arabic-origin authority** ✅

| | |
|---|---|
| Endpoint | `https://sozluk.gov.tr/gts?ara=<word>` — tested live, HTTP 200, JSON |
| Licence | No open licence and no published API terms. TDK is the official state language body |
| Use | **Verification only, on my laptop, at build time.** We query it to confirm a word's origin, then write our own note. We do not ship TDK text, do not bundle its definitions, and the app makes no calls to it |

This is the single most valuable find for the Arabic bridge. The response carries exactly the
fields we need:

- `lisan` — the origin label, e.g. `"Arapça kitāb"`
- `taki` — the accusative suffix, e.g. `"bı"` for *kitap* → proves *kitabı*
- `telaffuz` — stress/length, e.g. `"hesa:bı"`, `"fa'kat"`

**I verified every Arabic-bridge claim in CLAUDE.md §6 against it.** Results:

| Word | TDK `lisan` | Verdict |
|---|---|---|
| kitap | Arapça **kitāb** | ✅ Arabic. `taki: bı` → kitabı |
| saat | Arapça **sāʿat** | ✅ Arabic. `taki: ti` → saati |
| hesap | Arapça **ḥisāb** | ✅ Arabic. `taki: bı` → hesabı |
| lazım | Arapça **lāzim** | ✅ Arabic |
| ders | Arapça **ders** | ✅ Arabic |
| fakat | Arapça **faḳaṭ** | ✅ **False friend confirmed** — from فقط ("only"), but means "but" |
| misafir | Arapça **musāfir** | ✅ **False friend confirmed** — from مسافر ("traveller"), but means "guest" |
| hala | Arapça **ḫāle** | ✅ **False friend confirmed, and it is the best one in the set** — from خالة (mother's sister), but in Turkish it means the *father's* sister (Arabic عمة) |
| teyze | *no origin label* | Native Turkish. Means mother's sister — so the Arabic خالة ↔ Turkish *teyze* mapping is right |
| kaza | Arapça **ḳażāʾ** | ✅ Arabic, means "accident" |
| sabun | Arapça **ṣābūn** | ✅ Arabic |
| kahve | Arapça **ḳahve** | ✅ Arabic |
| masa | **Rumca** (Greek) | ❌ **Not Arabic** — would have been a plausible wrong guess |
| pencere | **Farsça** (Persian) | ❌ **Not Arabic** — Persian, despite being common in Arabic too |

Every claim in CLAUDE.md §6 holds up. `masa` and `pencere` show why the rule "no made-up
etymologies — if it can't be confirmed, set `arabicOrigin: false`" matters: both feel Arabic to
an Arabic speaker and neither is.

### 2.3 Nişanyan Sözlük — **manual spot-checks only, no scraping** ⚠️

Fetched `nisanyansozluk.com` and its `kullanim-sartlari` (terms, last updated 18 Feb 2025):

- Copyright line: "© Sevan Nişanyan 2002-2026". No CC licence.
- Terms §2: content is for "yalnızca kişisel, ticari olmayan kullanımınız" — personal,
  non-commercial use only.
- Terms §3 and §8: **bots, scrapers and automated access are prohibited**, as is systematically
  extracting data to build a database or index.

**How we will use it:** I may open it by hand to cross-check a disputed etymology, and we cite
it in Credits when a note relies on it. **No script will ever touch it.** TDK (§2.2) does the
automated work.

### 2.4 Tatoeba — useful for English examples, **not** for Arabic, **not** for audio ⚠️

All numbers below I computed from the actual exports, downloaded today:

| Dataset | Count | Verdict |
|---|---|---|
| Turkish sentences (`tur_sentences.tsv`) | **750,505** | Large and usable |
| Turkish ↔ English links (`tur-eng_links.tsv`) | **719,393 pairs** | ✅ Plenty |
| Turkish ↔ **Arabic** links (`tur-ara_links.tsv`) | **2,479 pairs** | ❌ **Far too thin** |
| Turkish sentences **with audio** | **1,152** | ❌ Unusable, see below |

Licence: **CC BY 2.0 FR** for sentences — reuse requires crediting the author, so we must keep
each sentence's ID and contributor name and show them on the Credits screen.

Two consequences:

1. **The Arabic column cannot come from Tatoeba.** 2,479 pairs across the whole language will
   not cover a 2,700-word curriculum, and the overlap with our actual words would be near zero.
   **I will author the Arabic glosses myself** and you verify them as a native speaker — you are
   a better authority here than any corpus. Arabic-*origin* claims still get checked against TDK.
2. **Tatoeba audio is out.** Of the 1,152 Turkish clips, 323 are CC BY-NC 4.0 and **829 carry no
   licence statement at all**, so they cannot be redistributed safely.

The corpus also has errors, as CLAUDE.md warns, so any sentence we take gets checked before it
is marked `"verified": true`.

### 2.5 Frequency list — hermitdave/FrequencyWords ✅

| | |
|---|---|
| File | `content/2018/tr/tr_50k.txt` — HTTP 200, 711,935 bytes, 50,000 words |
| Licence | **MIT** (fetched `LICENSE`: "MIT License, Copyright (c) 2016 Hermit Dave") |
| Basis | OpenSubtitles — i.e. **spoken** Turkish, which is what you need |

Top of the list, as a sanity check: `bir, bu, ne, ve, için, mi, de, o, ben, çok, ama, evet, var,
da, mı, değil, şey, hayır, daha, sen…`

Note `mi` at rank 6 and `mı` at rank 15. The question particle you keep dropping is one of the
most frequent words in spoken Turkish — which is why it is worth drilling hard.

**Use:** rank every candidate word, and prefer high-frequency spoken words at every level.

### 2.6 Native word audio — Lingua Libre / Wikimedia Commons ✅

Queried the Commons API:

| Category | Files |
|---|---|
| `Category:Lingua Libre pronunciation-tur` | **7,571** |
| `Category:Turkish pronunciation` | 313 (+6 subcategories) |

Licence: **varies per file.** Lingua Libre's standard is CC BY-SA 4.0, but it is not universal.
Attribution and speaker credit are required either way.

7,571 native recordings is enough to cover most single words in the whole 2,700-word plan with a
real human voice. **This becomes the preferred source for word audio**, ahead of TTS.

#### Measured on 2026-12-12, when the recordings were actually fetched

The Phase 0 figures above came from counting a Commons category. Querying the recordings
themselves gave a different and more useful picture, so the corrections are recorded here rather
than left to contradict the implementation:

| Phase 0 estimate | Measured | Note |
|---|---|---|
| 7,571 files | **5,784 recordings, 5,405 distinct words** | the category count included non-recording files |
| "CC BY-SA 4.0 (Lingua Libre's standard)" | **CC BY-SA 4.0, CC BY 4.0 and CC0 all present** | checked per file against the Commons API; `tools/get_native_audio.py` refuses anything not on an allow-list |
| — | **10 speakers** | ToprakM 4,032, Veravi95 1,153, MustafaCavlak 463, Wreaderick 66, UmutDevrim08 32+5, Basak 27, Kurmanbek 2, Sezgin İbiş 3, Yağız Kart 1 |
| — | **92 of our first 101 words covered** | the 9 misses are mostly multi-word phrases (*hoş geldiniz*, *sağ olun*), which Lingua Libre does not record |

A SPARQL `COUNT(DISTINCT ?speaker)` returns **1**, which is wrong — every recording points at the
same speaker item (`Q2`). The real speaker is in the filename (`LL-Q256 (tur)-ToprakM-kitap.wav`),
which is what `tools/get_native_audio.py` parses.

Endpoint and data model, for next time:

- SPARQL: `https://lingualibre.org/bigdata/namespace/wdq/sparql`, Turkish is `entity:Q297`
  (found via `prop:P13 = "tur"`).
- A recording has `P2` speaker, `P3` the Commons file URL, `P4` language, `P7` the transcription.

**Rate limiting — learned the hard way.** `upload.wikimedia.org` answered HTTP 429 to a burst of
92 downloads and asked for a **600-second** wait in `Retry-After`. Commons is donated
infrastructure; the fetcher now spaces requests 2.5 s apart, waits exactly as long as the server
asks, and resumes where it left off.

### 2.7 Text-to-speech — **this is the one plan that needs changing** ⚠️

CLAUDE.md §4 specifies `edge-tts` with `tr-TR-EmelNeural` / `tr-TR-AhmetNeural`. Research says
that is no longer dependable:

- Microsoft returns **HTTP 403** on the synthesis handshake for many clients. There is an ongoing
  run of version bumps chasing the `Sec-MS-GEC` token (7.2.7 → 7.3.1 → 7.4.2), and reports that
  the refusal is **tied to IP region**, with requests from some locations refused regardless of
  package version. A proposed fix moving to a different Microsoft host is unmerged.
- Practically: it may work from Cairo today and stop next month. It is not a dependency to build
  a 294-day audio pipeline on without a fallback.

I checked the main offline alternative, **Piper** (`rhasspy/piper-voices`):

- Its `voices.json` lists exactly **one** Turkish voice: `tr_TR-dfki-medium`, **1 speaker**,
  22,050 Hz. (`fahrettin` and `fettah` folders exist in the repo tree but are on unmerged PR
  branches and return 404 on `main` — I tested all three qualities for each.)
- Its model card gives the dataset licence as **CC BY-NC-SA 4.0** — non-commercial. Fine for a
  personal app you do not sell, but it must be credited, and it rules out ever selling this.
- Fully offline once downloaded, so it cannot be cut off.

**The problem:** one voice cannot do a two-speaker dialogue, which block 4 of the daily lesson
needs. My recommendation is in §5 Q3.

### 2.8 FSI Turkish Basic Course — obtainable, but not from your folder

The official site `fsi-language-courses.org` timed out on every attempt, from two different
network paths. It is reachable on archive.org instead:

| archive.org identifier | Title | Licence field |
|---|---|---|
| `fsi-turkish-basic-course-volume-1-student-text` | FSI Turkish Basic Course Volume 1 Student Text | none stated |
| `ERIC_ED013451` | TURKISH BASIC COURSE, UNITS 1-30 (official ERIC copy) | none stated |
| `turkishbasic` | Turkish Basic | **Public Domain Mark 1.0** |

As a work of the US federal government the 1966 course is public domain in the US, which matches
CLAUDE.md's assumption. But: **the audio is not in your folder**, and the 1966 vocabulary is
dated (CLAUDE.md already says to modernise it). Given that we now have 7,571 native Lingua Libre
recordings (§2.6) and a working TTS path, **FSI is no longer on the critical path.** I suggest we
skip it for now rather than spend a phase on 60-year-old audio. Your call — §5 Q4.

### 2.9 UT Austin OER — could not verify

`coerll.utexas.edu` refused connections from two network paths (`ECONNREFUSED 146.6.162.200:443`).
I could not confirm that *Her Şey Bir Merhaba ile Başlar* is there, nor its exact licence
(CLAUDE.md says CC BY-SA 4.0). It is B1-only material, roughly two years out at one lesson a day,
so I propose we re-check it when B1 content work actually begins rather than block on it now.

### 2.10 Tureng — reference only

Commercial dictionary site, all rights reserved, no API. Usable by hand for checking a technical
term; nothing automated, nothing copied. For the B1 engineering vocabulary I will draw on your
own domain knowledge (pumps, wastewater, solar PV) and verify terms against TDK and Turkish
manufacturers' own public datasheets, which is better Turkish than a dictionary gloss anyway.

### 2.11 iPhone storage — what the research actually says ⚠️

This matters for requirement #1 and #2 (works offline, never loses progress):

- Since iOS 13.4, WebKit **deletes all script-writable storage** — IndexedDB included — for a site
  after **7 days** of Safari use without interaction with that site.
- **Home Screen web apps are exempt** from that 7-day eviction, and have **storage completely
  separate from the Safari tab**: different IndexedDB, localStorage, Cache Storage and service
  worker registration.
- `navigator.storage.persist()` on iOS is granted **by heuristic, with no prompt**, and being
  installed to the Home Screen strongly biases WebKit toward granting it. But WebKit's own
  tracking-prevention docs list only Home Screen apps as exempt and say nothing about the
  persistent-storage permission, so `persist()` **must not be the only defence**.
- I found no Apple or WebKit release note confirming these rules for iOS 26 specifically. Treat
  the above as well-attested community findings, not vendor-documented.

**Design consequences, all already compatible with CLAUDE.md:**

1. The install guide is not a nicety — in Safari the data is genuinely at risk. CLAUDE.md §4
   already requires the guide and the warning. Keep both, and make the warning blunt.
2. Call `persisted()` then `persist()` on first launch in standalone mode, as specified.
3. **Mirror every write to localStorage** as CLAUDE.md §4 says, and treat the weekly export
   prompt (§9) as the real backup. I would make it harder to ignore than a gentle nudge.

---

## 3. CEFR curricula — theme and grammar order

I triangulated three real Turkish-for-foreigners curricula instead of relying on one.

### 3.1 Maarif Türkçe A1 / A2 / B1 — extracted from the books you have

Taken from the `İÇİNDEKİLER` tables; 10 units per level at every level.

**A1 units → grammar (`DİL YAPILARI`):**

| # | Unit | Grammar introduced |
|---|---|---|
| 0 | *Merhaba* (pre-unit) | alphabet, colours, numbers, days, parts of day, months, weather, seasons, classroom language |
| 1 | Tanışalım | alphabet, personal pronouns, numbers |
| 2 | Sınıftayız / Okulda | demonstrative pronouns, **question particle mI**, var/yok, plural -lAr, accusative, **consonant softening**, simple imperative, ordinals |
| 3 | Ailem ve Evim | personal pronouns, **present -yor**, locative -DA, dative -(y)A, ablative -DAn, possessive suffixes, genitive |
| 4 | Bir Günüm | **simple present -Ar**, frequency adverbs, time adverbs, ile (comitative), -mAyI sev- |
| 5 | Şehir Gezisi | adjectival -ki, +A kadar, +DAn…+A kadar, ile (instrumental), place/direction adverbs |
| 6 | Çarşı Pazar | optative/desire 1st person, -mAk iste-, comparison -DAn … daha, -lI/-sIz, bence/bana göre |
| 7 | Bugün Hava Nasıl? | **past -DI**, past of the copula, comparative/superlative -DAn daha/en, adjective and noun compounds, niçin…çünkü |
| 8 | Geçmiş Olsun | vowel drop, -DAn beri / -DIr, -mAk için, -mAdAn önce / -DIktAn sonra |
| 9 | Davetlisiniz | **future -AcAk**, indefinite pronouns, conjunctions ama/fakat, ile |
| 10 | Tatil Planım | all four tenses contrasted, -DAn hoşlan-, -mAyI sev- |

**A2 units → grammar:** 1 Tatil Dönüşü (past -DI, copula past -(y)DI, sequencing -DAn önce/sonra,
-mAdAn önce, -DIktAn sonra) · 2 Hafta Sonu Planın Ne? (future, justification niçin/çünkü) ·
3 Bir Günüm (simple present, frequency adverbs, **ability -Abil-**) · 4 Şimdi Haberler
(**reported past -mIş**, ama/fakat, comparatives, ability mood) · 5 Dedemin Mesleği (-mIş on
nouns, comparison, superlative, bence/bana göre) · 6 Çarşı Pazar (**necessity -mAlI**, gerek/
lazım, -mAk için) · 7 Akıllı Teknoloji (ne…ne, hem…hem, ya…ya, gibi/kadar, negative -mA) ·
8 Spor ve Beslenme (**converbs -Ip, -mAdAn, -ArAk, -A -A**, -Abil-, -DIr/-DAn beri) · 9 Bir
Hikâyem Var (-mIş, direct speech …diye, **participle -An**) · 10 Gezi-yorum (sadece…değil ayrıca,
**verbal nouns**, conjunction dA vs locative -DA).

**B1 units → grammar:** 1 Dostluk Köprüsü (-DIğI için, -DAn dolayı, -DIğI zaman, -(y)IncA,
participles -An/-DIk) · 2 Hayatın İçinden (**active/passive**, fakat/ancak/ama, -mAyI tercih et-) ·
3 Eğlence Zamanı (**past progressive -(I)yordu**, habitual past -IrDI, -Ip/-ArAk, -A değin/dek/
kadar) · 4 Afiyet Olsun (-mAlI, gerek/lazım, **-mAlIydI**, -DAn dolayı, -In yüzünden, -In
sayesinde) · 5 Doğaya Kulak Ver (participles -mIş/-DIk+poss/-AcAk+poss, **conditional -sA**) ·
6 Dostluk Kazansın (verbal nouns -mAk/-mA/-(y)Iş, -sAydI, -sAymIş, -mAk için/-mAsI için,
-(y)AcAkmIş) · 7 Teknoloji Çağı (-DIğI zaman/-DIğIndA, -Ir…-mAz, +ken, reported imperative,
-A rağmen) · 8 Evvel Zaman İçinde (-mIş, -mIştI, **-yormuş, -ArmIş**) · 9 Kendini Keşfet
(**indirect speech -DIğInI/-AcAğInI …-mAk**, -Abil- + tenses, -IrsA) · 10 Sanal Dünya (-DIkçA,
-DIğIndAn dolayı, madem/mademki).

### 3.2 İstanbul Yabancılar İçin Türkçe A1 — the course you are actually taking

Extracted from the complete book in your `Turkish` folder. 6 units:

| # | Unit | Grammar |
|---|---|---|
| 1 | Merhaba | Turkish alphabet, bu-şu-o, Kim?/Ne? |
| 2 | Nerede? | plural -lAr, question mI, locative -DA, var/yok, numbers, ordinals, noun sentences |
| 3 | Ne Yapıyorsun? | **present -yor**, dative -(y)A, ablative -DAn, -mAk istemek |
| 4 | Benim Dünyam | **possessive suffixes**, countries/nationalities/languages, kendi/hep, **accusative -(y)I** |
| 5 | Zaman Zaman | clock times, -DAn -(y)A kadar, -DAn önce/sonra, -mAdAn önce/-DIktAn sonra, -DAn beri/-DIr |
| 6 | Çevremiz ve Biz | noun compounds, -ki, comparison daha/en |

### 3.3 Yunus Emre Enstitüsü — Yedi İklim Türkçe A1

8 units: **Tanışma, Ailemiz, Günlük Hayat, Çevremiz, Meslekler, Ulaşım, İletişim, Tatil.**
Sourced from YEE's own publication page and corroborating academic analyses of the set; I could
not obtain the official per-unit grammar table, so I use it only to confirm **theme** order.

### 3.4 What the three agree on — the A1 grammar order we will follow

All three introduce grammar in essentially the same sequence, which is the TÖMER consensus and
matches CLAUDE.md §5:

1. Alphabet and sounds; vowel harmony as a background rule from day one
2. Personal pronouns + **personal/copula suffixes** (-(y)Im, -sIn, -DIr…) — "I am a…"
3. bu/şu/o; Kim? / Ne?
4. Plural **-lAr**
5. **var / yok**
6. Locative **-DA** ("where")
7. Question particle **mI**
8. Numbers, then clock times
9. Present tense **-(I)yor**
10. Dative **-(y)A** and ablative **-DAn** (motion)
11. **Possessive suffixes** + genitive (-(n)In … -(s)I)
12. Accusative **-(y)I** and **consonant mutation** (p/ç/t/k → b/c/d/ğ)
13. Imperative and polite imperative
14. -mAk iste-, -mAk gerek
15. Simple present **-Ar** (habits)
16. Past **-DI**
17. Future **-AcAk**
18. Comparison daha / en; adjective and noun compounds

Note where the three differ, and how I resolve it: Maarif puts the accusative very early (Unit 2)
while İstanbul holds it to Unit 4. **I follow İstanbul** — the accusative plus consonant mutation
is heavy, and you already struggle with the related `-um`-after-`o` and `-e`/`-a` choices. It
belongs after possessives, not before.

---

## 4. Copyright and attribution — the rules this project runs under

Carried into the app's Credits screen (CLAUDE.md §9).

**Never copied, under any circumstances:**

- Maarif Türkçe A1/A2/B1 — text, dialogues, images, exercises. **Theme and grammar order only.**
- İstanbul Yabancılar İçin Türkçe A1 — same restriction.
- TurkishClass101 CORE2000 — nothing at all.
- Nişanyan Sözlük — no scraping, no bulk reuse; manual cross-check and citation only.
- Tureng — manual lookup only.
- TDK — queried at build time to verify; no definition text shipped.

**Reused with attribution:**

| Source | Licence | Obligation |
|---|---|---|
| Wiktionary via kaikki.org | CC BY-SA 4.0 | Credit + share-alike on derived vocabulary data |
| Lingua Libre / Commons audio | per file: CC BY-SA 4.0, CC BY 4.0 or CC0 | Credit speaker + licence + source link + changes, per clip. Written to `audio/credits.json` and rendered in Settings → Kaynaklar |
| Tatoeba sentences | CC BY 2.0 FR | **Credit the author of each sentence** — keep sentence ID + contributor |
| hermitdave/FrequencyWords | MIT | Include the MIT notice |
| Piper `tr_TR-dfki-medium` | CC BY-NC-SA 4.0 | Credit; **non-commercial only** |
| FSI (if we use it) | US Gov work, public domain | Credit as courtesy |

**Original and ours:** every lesson text, dialogue, exercise, quiz question, Arabic gloss,
Arabic-bridge note and false-friend warning. All of it written for this app.

One consequence worth stating plainly: because Wiktionary data is **share-alike**, the vocabulary
dataset we derive from it must be shared under CC BY-SA if you ever publish it. The Piper voice is
**non-commercial**. Neither matters for a personal app on your own phone; both would matter if you
ever decided to sell this. Say the word and I will re-plan the audio to keep it commercially clean.

---

## 5. Decisions — taken 11 December 2026

Obada answered these on 11 Dec 2026. Recorded here so the reasoning is not lost; CURRICULUM.md v2
implements them.

### Q1. Import the existing Day 1–17 progress? → **Yes, with a placement check** ✅

On first launch the app runs a **~15 min placement check** over the Day 3–17 material, then sets
the day number from the score rather than assuming Day 18. Specifically:

- The 183 rows from `vocab.md` come in as SRS cards, seeded **already-learned but due soon**, so
  early sessions revise rather than re-teach.
- The recorded weak spots come in as **pre-failed cards**, so they surface immediately and often:
  `kaç saat`/`saat kaçta`, `ne kadar`/`bu kadar`, the `mı/mi` particle, `-um` after `o`,
  tens 70–90, `ı`→`e` in Arabic loanwords.
- `Claude Workspace/Learning/Turkish/` stays exactly where it is, untouched, as the history.

Expected landing point: **Day 25–35** — revised down from my first estimate of 30–40, because the
Maarif theme order (Q2) front-loads material the current track skipped: everyday objects, plural
`-lAr`, ordinals, demonstratives, kinship, rooms and furniture. The Day 8 diagnostic scoring
2.5/10 after a 5-week gap is the reason to measure rather than assume.

### Q2. Maarif's teenage themes → **Maarif themes for A1 and A2, adult themes for B1** ✅

Chosen over my recommendation (adult themes throughout). So:

- **A1 and A2 follow Maarif's own unit themes, unit for unit.** Open Maarif A1 Unit 5 and the app
  is on the same topic, not merely the same grammar. 10 Maarif units become 12 and 14 by splitting
  the densest units along their own A/B seam, not by inventing themes — see CURRICULUM.md §1.
- **B1 is adult and work-focused:** job search, interview, business emails, meetings, plus
  engineering Turkish (pumps and hydraulics, wastewater treatment, solar PV, electrical, tenders
  and contracts, site work). Grammar order there still follows Maarif B1.

**Consequence, handled:** Maarif A1/A2 never cover renting, banks, bills, MHRS doctor
appointments, e-Devlet, SGK or phone lines — material Obada needs within weeks of moving, now
absent from the main path until Day 183+. Rather than quietly re-order the units he asked me to
follow, CURRICULUM.md §3 adds **Pratik Hayat**: 8 optional standalone lessons, unlockable from the
Review screen from Day 85, outside the day count, each using only grammar already covered. Still
open: whether he'd prefer them folded into A2 as numbered units.

One grammar deviation from Maarif is retained and flagged in CURRICULUM.md §1: the **accusative
`-(y)I` plus consonant mutation moves from Maarif A1 Unit 2B to Unit 9 (Day 59)**, following
İstanbul Üniversitesi's ordering. Themes are unaffected; it is a grammar placement only.

### Q3. Audio → **Hybrid: native words + edge-tts + Piper fallback** ✅

As recommended:

1. ~~**Words:** native **Lingua Libre** recordings first.~~ **Tried and rejected, 2026-12-12.** 92 of the
   first 101 words were available and 13 were fetched, converted and levelled before Obada listened
   to an A/B against the neural voice. His verdict: the human recordings "sound very far" — they are
   room recordings at varying distances, and 87 of the 92 came from a single speaker, so they gave
   neither consistency nor variety. Decision: **neural TTS for the whole app.**
   `tools/get_native_audio.py` is kept, working and opt-in, but is not part of the build.
2. **Sentences and dialogues:** try `edge-tts` on the laptop — if `tr-TR-EmelNeural` and
   `tr-TR-AhmetNeural` work from Cairo, use them, since two distinct voices is exactly what lesson
   block 4 needs.
3. **Fallback, built in from the start:** Piper `tr_TR-dfki-medium` for everything, with the second
   dialogue speaker distinguished by a small pitch/rate shift plus on-screen names and colours.
4. On-device `speechSynthesis` only as the last resort, tap-triggered, per CLAUDE.md §4.

`/tools/make_audio.py` takes `--engine edge|piper|auto` and records the engine that produced each
file, so a selective regeneration is possible if edge-tts stops working mid-project.

### Q4. FSI and the OER → **Drop FSI; mine Obada's own lesson recordings instead** ✅

As recommended. FSI's audio is not in the folder, its site is unreachable, and the material is from
1966; with 7,571 native recordings available it is not worth a phase. The UT Austin OER is B1-only
and its site is currently refusing connections — re-check when B1 content work begins (~Day 183).

Instead: **transcribe the 9 lesson recordings** in `Desktop/Other/Turkish/` (`lesson 2`–`lesson 10`,
18 GB, Nov–Dec 2025) with Whisper on the laptop, and mine them for the vocabulary and phrases his
actual teacher covered. **Separate piece of work, not part of Phase 1.**

### Q5. `git init`? → **still open**

Not yet run. CLAUDE.md §12 asks for small commits after each working step, which needs a
repository. Nothing will be initialised without Obada's go-ahead.

## 6. Sources

- Wiktionary / kaikki.org — <https://kaikki.org/dictionary/Turkish/index.html>, raw data <https://kaikki.org/dictionary/rawdata.html>
- wiktextract — <https://github.com/tatuylonen/wiktextract>
- TDK Güncel Türkçe Sözlük — <https://sozluk.gov.tr/>
- Nişanyan Sözlük and terms of use — <https://www.nisanyansozluk.com/>, <https://www.nisanyansozluk.com/kullanim-sartlari>
- Tatoeba downloads and licence — <https://tatoeba.org/en/downloads>, <https://downloads.tatoeba.org/exports/per_language/tur/>
- hermitdave/FrequencyWords — <https://github.com/hermitdave/FrequencyWords>
- Lingua Libre Turkish on Commons — <https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-tur>
- Piper voices — <https://huggingface.co/rhasspy/piper-voices>
- edge-tts 403 reports — <https://github.com/rany2/edge-tts/issues/507>, <https://github.com/rany2/edge-tts/pull/491>
- iOS storage eviction — <https://progressivewebapps.com/platforms/ios-safari/>, <https://progressivewebapps.com/caching/storage-quotas/>
- FSI Turkish on archive.org — <https://archive.org/details/fsi-turkish-basic-course-volume-1-student-text>
- Yedi İklim Türkçe A1 — <https://www.yee.org.tr/en/yayinlar/yedi-iklim-turkce-a1-ders-kitabi>

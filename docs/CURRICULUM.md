# CURRICULUM.md — Türkçe Yolu, the full plan

**Date:** 11 December 2026 · **Status:** v2, revised after Obada's decisions
**Companion:** [RESEARCH.md](RESEARCH.md) — sources, licences and the decisions behind this plan

---

## 1. Shape of the journey

| Level | Units | Days | New words | Themes follow | Focus |
|---|---|---|---|---|---|
| **A1** | 12 | 84 | ~620 | **Maarif Türkçe A1**, unit for unit | Alphabet → greetings → classroom/places → family & home → daily routine → city → market → past → health → future |
| **A2** | 14 | 98 | ~900 | **Maarif Türkçe A2**, unit for unit | Past narrative → plans → routines → news → jobs & personality → rules → technology → health & sport → storytelling → travel |
| **B1** | 16 | 112 | ~1,150 | **Adult / work themes** | Job search, interview, emails, meetings, and engineering Turkish: pumps, wastewater, solar PV, electrical, tenders, site work |
| **Total** | **42** | **294** | **~2,670** | | ~10 months at one lesson a day |

**Unit = 7 days.** Days 1–6 are new lessons; **Day 7 is Unit Review + Unit Test** (20 questions,
pass 75%).

### Decisions this version reflects

Four were settled on 11 Dec 2026 (RESEARCH.md §5):

1. **A1 and A2 follow Maarif's own themes, unit for unit.** B1 switches to adult and work themes.
   So when you open Maarif A1 Unit 5 for extra reading, the app is on the same topic, not just the
   same grammar. Every unit below names its Maarif source.
2. **You start with a placement check**, not at Day 1 — see "Where you actually start".
3. **Audio is hybrid**: native Lingua Libre recordings for words, edge-tts for sentences and
   dialogues where it works, Piper as the permanent offline fallback.
4. **FSI is dropped.** Your own 9 lesson recordings get mined with Whisper instead.

### How 10 Maarif units become 12 (A1) and 14 (A2)

Maarif has exactly 10 units per level, each split into a section **A** and a section **B**.
CLAUDE.md §5 asks for 12 and 14. So rather than invent extra themes, I **split Maarif's densest
units along their own A/B seam**:

- **A1:** a pre-unit from Maarif's `MERHABA` opener (pp. 8–9), then Maarif Units 1–10 in order,
  with **Unit 2 split** (it carries demonstratives, *mI*, var/yok, plural, ordinals, imperative)
  and **Unit 3 split** (it carries the entire basic case system *plus* possessives and genitive —
  genuinely two units of work). Maarif's Units 9 and 10 merge, since both are future tense.
  → 1 + 10 + 2 splits − 1 merge = **12**.
- **A2:** Maarif Units 1–10 in order, with **Units 1, 4, 8 and 10 split** at their A/B seam.
  → 10 + 4 = **14**.

### What changed from the CLAUDE.md §5 estimate, and why

CLAUDE.md asked me to adjust the estimate after research and explain. Three changes:

1. **Unit counts unchanged at 12 / 14 / 16**, now derived rather than assumed: A1 and A2 come out
   of Maarif's 10 units plus the A/B splits above; B1 is Maarif B1's 10 grammar blocks plus 6
   units of work and engineering Turkish no general textbook contains.
2. **New-word targets raised: A1 550 → 620, A2 850 → 900, B1 1,100 → 1,150.** At 8–10 new words on
   each of 6 new-lesson days a unit yields 48–60 words, so 12 units gives 576–720 — the old A1
   figure was below what the structure produces, and under the usual CEFR A1 range (~600–750).
3. **One deliberate grammar deviation from Maarif, which I want to flag.** Maarif introduces the
   accusative `-(y)I` and consonant mutation in A1 **Unit 2B**. I hold them to **Unit 9
   (Çarşı Pazar, Day 59)**. Reasons: İstanbul Üniversitesi — the course you are actually taking —
   holds the accusative to its Unit 4 of 6; the suffix plus p/ç/t/k→b/c/d/ğ mutation is the
   heaviest thing in A1; and it is the same machinery as your logged weak spots. "Bunu alıyorum"
   also belongs in the shopping unit. **Themes still follow Maarif exactly — this is a grammar
   placement only.** Say the word and I'll move it back to Unit 4.

### Where you actually start

You are at **Day 17** of your current track with 183 words (RESEARCH.md §1.3). The day numbers
below describe the curriculum, not your starting point. The app opens with a **placement check**
(~15 min) over your Day 3–17 material, imports the 183 words as SRS cards and your weak spots as
pre-failed cards, then sets your day from the score.

**Expect to land around Day 25–35.** Note this is lower than my first estimate of Day 30–40,
because the Maarif theme order front-loads material your current track skipped entirely —
classroom and everyday objects, plural `-lAr`, ordinals, demonstratives, family and kinship,
rooms and furniture. You covered café, hotel and market early; Maarif covers them later. The
placement check will find those holes, and the old folder stays untouched as your history.

### Vocabulary selection rule

Every candidate word is ranked against `tr_50k.txt` (OpenSubtitles spoken frequency, RESEARCH.md
§2.5). Within a Maarif theme, the higher-frequency word wins. A word below rank ~15,000 only gets
in if the theme genuinely needs it — this is how *debi* and *arıtma tesisi* qualify at B1 while
staying out of A1.

### The Arabic bridge, by level

Arabic-origin words are your cheapest vocabulary, so they are front-loaded: roughly **18–20% of A1
words, 14% of A2, 12% of B1** carry an `arabicOrigin: true` badge. Every one is checked against
TDK's `lisan` field before it ships (RESEARCH.md §2.2), `arabicCognate` shows the Arabic script
form, and false friends get a red warning on the day the word is introduced, never later.

---

## 2. A1 — 12 units, 84 days, ~620 words

**Themes follow Maarif Türkçe A1 unit for unit.** Open the book at the unit named under each
heading and you are reading about the same thing the app is teaching.

### Unit 1 — Başlangıç: Merhaba · Days 1–7
`Maarif A1: the MERHABA opener, pp. 8–9 (alfabe, renkler, sayılar, günler, aylar, mevsimler, hava, sınıf dili)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 1 | Türk alfabesi | I can read Turkish letters aloud | The 29 letters; **ı vs i**, ö, ü, c, ç, ş, ğ — with native audio | 8 |
| 2 | Renkler ve sayılar | I can name colours and count 0–10 | Numbers 0–10, colours as adjectives | 9 |
| 3 | Haftanın günleri | I can name the days and parts of the day | Days; *sabah, öğle, akşam, gece* | 8 |
| 4 | Aylar ve mevsimler | I can name the months and seasons | Months, seasons | 9 |
| 5 | Hava durumu | I can say what the weather is like | Weather as set phrases: *hava güzel, yağmur yağıyor* | 8 |
| 6 | Ses uyumu nedir? | I can predict whether a suffix takes a or e | **Vowel harmony** (the two-way a/e rule) — the most useful pattern in Turkish | 7 |
| 7 | **Ünite 1 Tekrar + Test** | — | 20 questions | 0 |

### Unit 2 — Tanışalım · Days 8–14
`Maarif A1 Unit 1 (A. Merhaba · B. Nerelisin?)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 8 | Merhaba, günaydın | I can greet someone at the right time of day | Greetings; *merhaba / günaydın / iyi günler / iyi akşamlar* | 9 |
| 9 | Benim adım … | I can say my name and that I'm an engineer | **Personal pronouns + copula -(y)Im** | 9 |
| 10 | Nasılsınız? | I can ask how someone is and reply | **siz vs sen** — which to use with whom | 8 |
| 11 | Nerelisin? | I can say where I'm from | **-lI** = "from [place]": *Suriyeliyim, Kahireliyim* | 9 |
| 12 | Hangi dilleri biliyorsun? | I can say which languages I speak | Countries, nationalities, languages | 9 |
| 13 | Teşekkür ederim | I can thank, apologise and say goodbye | *lütfen, affedersiniz, özür dilerim, rica ederim, görüşürüz* | 8 |
| 14 | **Ünite 2 Tekrar + Test** | — | 20 questions | 0 |

*Arabic bridge:* **merhaba** ← مرحبا (free word) · **teşekkür** ← تشكّر · **affedersiniz** ← عفو ·
**lütfen** ← لطف · **memnun** ← ممنون.

### Unit 3 — Sınıftayız: Bu Ne? Bu Kim? · Days 15–21
`Maarif A1 Unit 2, section A`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 15 | Bu ne? O kim? | I can point at something and ask what or who it is | **bu / şu / o** + **Ne? / Kim?** | 8 |
| 16 | Bu bir kalem | I can name everyday objects around me | Objects; *bir* as "a" | 9 |
| 17 | Soru eki: mı mi mu mü | I can turn any sentence into a yes/no question | **Question particle mI** — written separately, harmonised, **never dropped** | 8 |
| 18 | Var ve yok | I can say whether something exists or is available | **var / yok** | 8 |
| 19 | Çokluk eki -lAr | I can form plurals | **Plural -lAr** — and when Turkish leaves it off (after numbers) | 9 |
| 20 | Sınıf dili | I can understand the instructions a teacher gives | *açın, kapatın, dinleyin, tekrar edin, anlamadım* | 8 |
| 21 | **Ünite 3 Tekrar + Test** | — | 20 questions | 0 |

*Day 17 exists because the `mI` particle is **rank 6 and 15** in spoken Turkish frequency and your
log records you dropping it. The SRS will keep bringing it back for months.*

### Unit 4 — Burası Neresi? · Days 22–28
`Maarif A1 Unit 2, section B`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 22 | Burası neresi? | I can ask what a place is | **burası / şurası / orası**; *Neresi?* | 8 |
| 23 | Nerede? -de, -da | I can say where something is | **Locative -DA** and all four forms (-de/-da/-te/-ta) | 9 |
| 24 | Okulda, çarşıda, evde | I can name the places in a town | Places; *okul, hastane, eczane, market, cami* | 9 |
| 25 | Sağda, solda, karşıda | I can describe where something is relative to me | Position words with the locative | 9 |
| 26 | Birinci, ikinci, üçüncü | I can give an order or a floor number | **Ordinals**; *kaçıncı?* | 8 |
| 27 | Lütfen açın, bakın | I can understand and give a simple instruction | **Imperative** (sen) and **polite -In/-InIz** (siz) | 8 |
| 28 | **Ünite 4 Tekrar + Test** | — | 20 questions | 0 |

### Unit 5 — Benim Ailem · Days 29–35
`Maarif A1 Unit 3, section A`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 29 | Ne yapıyorsun? | I can say what I'm doing now | **Present -(I)yor** — the four-way vowel (-ıyor/-iyor/-uyor/-üyor) | 9 |
| 30 | Ben çalışıyorum, sen? | I can conjugate a verb through all six persons | -(I)yor + personal endings; **-um after o** (*oturuyorum*) | 8 |
| 31 | Ailem | I can introduce my family | *anne, baba, kardeş, abi, abla, eş, çocuk* | 10 |
| 32 | Hala, teyze, amca, dayı | I can name aunts and uncles correctly in Turkish | **The big false friend**: *hala* ← خالة, but it means the **father's** sister; Arabic خالة = **teyze** | 8 |
| 33 | Nereye gidiyorsun? | I can say where I'm going | **Dative -(y)A** — including the ö/ü cases (*Kadıköy'e*) | 9 |
| 34 | Nereden geliyorsun? | I can say where I'm coming from | **Ablative -DAn** | 8 |
| 35 | **Ünite 5 Tekrar + Test** | — | 20 questions | 0 |

*Day 32 is the best Arabic-bridge lesson in A1: four kinship words where Arabic actively misleads
you. Verified against TDK — `hala` really is from خالة, with the meaning flipped.*

### Unit 6 — Benim Evim Benim Dünyam · Days 36–42
`Maarif A1 Unit 3, section B`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 36 | Benim adım, senin adın | I can say that something is mine or yours | **Possessive suffixes** -(I)m, -(I)n, -(s)I | 9 |
| 37 | Evimin odaları | I can name the rooms and furniture of a home | *salon, mutfak, banyo, yatak odası, balkon* | 10 |
| 38 | Ahmet'in arabası | I can link two nouns: X's Y | **Genitive -(n)In + -(s)I** | 8 |
| 39 | Odamda, evimde | I can combine a possessive with a case ending | **Suffix order**: stem + possessive + case | 8 |
| 40 | Masanın üstünde | I can say exactly where a thing is | *üstünde, altında, yanında, içinde, arkasında* | 9 |
| 41 | Meslekler | I can name common jobs | Jobs (Maarif places *meslek adları* in this unit) | 8 |
| 42 | **Ünite 6 Tekrar + Test** | — | 20 questions | 0 |

### Unit 7 — Bir Günüm · Days 43–49
`Maarif A1 Unit 4 (A. Bir Günün Nasıl Geçer? · B. Hobilerin Nelerdir?)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 43 | Saat kaç? | I can tell the time | Clock times; **saat kaç?** = what time is it | 9 |
| 44 | Saat kaçta? | I can say *when* something happens | **saat kaçta** (at what time) vs **kaç saat** (how many hours) — the pair you mix up | 8 |
| 45 | Her sabah çay içerim | I can state a habit or a general truth | **Simple present -Ar/-Ir** — and how it differs from -(I)yor | 9 |
| 46 | Her gün, bazen, hiç | I can say how often I do something | Frequency adverbs | 8 |
| 47 | Kahvaltıdan sonra | I can describe my day in order | Time adverbs; *kahvaltı, öğle yemeği, akşam yemeği* — note the **ı** in *kahvaltı* | 9 |
| 48 | Hobilerin nelerdir? | I can say what I like doing | **ile** (with) and **-mAyI sev-** | 8 |
| 49 | **Ünite 7 Tekrar + Test** | — | 20 questions | 0 |

*Day 44 exists specifically because `kaç saat` / `saat kaçta` is marked FATAL twice in your log.
Day 47 targets the `ı`→`e` slip (*kahvaltı*, twice in the log).*

### Unit 8 — Şehir Gezisi · Days 50–56
`Maarif A1 Unit 5 (A. Ayşa Nerede? · B. Nasıl Gidebilirim?)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 50 | Ayşa nerede? | I can describe where places are in a city | Place and location nouns at A1 breadth | 9 |
| 51 | Nasıl gidebilirim? | I can ask how to get somewhere | *nasıl gidebilirim? / nasıl giderim?* | 8 |
| 52 | Metro ile, otobüsle | I can say which transport I'm taking | **ile** (instrumental) and the fused *-(y)lA*; İstanbulkart, metrobüs, vapur, dolmuş | 10 |
| 53 | Buradan oraya | I can give a rough direction | **Place/direction adverbs**: *içeri, dışarı, yukarı, aşağı, ileri, geri* | 9 |
| 54 | Taksim'e kadar | I can say how far I'm going | **+A kadar** and **+DAn … +A kadar** | 8 |
| 55 | Sağa dön, düz git | I can follow and give directions | **Adjectival -ki** (*yukarıdaki, yandaki*) | 9 |
| 56 | **Ünite 8 Tekrar + Test** | — | 20 questions | 0 |

### Unit 9 — Çarşı Pazar · Days 57–63
`Maarif A1 Unit 6 (A. Hayırlı İşler · B. Afiyet Olsun)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 57 | Ne kadar? Kaça? | I can ask a price and understand the answer | **ne kadar** vs **kaç** vs **bu kadar** | 8 |
| 58 | Onlar ve yüzler | I can say any price in lira | **Tens 20–90, yüz, bin** — *altmış, yetmiş, seksen, doksan* drilled hard | 9 |
| 59 | Bunu alıyorum | I can say I'm taking *this specific* thing | **Accusative -(y)I** for definite objects | 9 |
| 60 | Kitap → kitabı | I can apply consonant mutation when adding a suffix | **p/ç/t/k → b/c/d/ğ** — *kitap/kitabı, hesap/hesabı* (TDK's `taki` field proves each one) | 8 |
| 61 | Bir çay istiyorum | I can order food and drink | **-mAk iste-** and the 1st-person optative; café and restaurant words | 10 |
| 62 | Şekerli mi, şekersiz mi? | I can specify how I want something | **-lI / -sIz**; measures *kilo, gram, adet, tane*; *bence / bana göre* | 8 |
| 63 | **Ünite 9 Tekrar + Test** | — | 20 questions | 0 |

*This is where the accusative lands, five units later than Maarif puts it — see §1 for why.*
*Arabic bridge:* **hesap** ← حساب (→ *hesabı*) · **fiyat** ← Ar. *fiʾat* · **nakit** ← نقد ·
**kahve** ← قهوة · **afiyet** ← عافية · **sıfır** ← صفر.

### Unit 10 — Bugün Hava Nasıl? · Days 64–70
`Maarif A1 Unit 7 (A. Bugün Hava Nasıl? · B. Giysilerim, Duygularım ve Ben)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 64 | Dün gittim | I can say what I did yesterday | **Past -DI** and all eight forms | 9 |
| 65 | Gitmedim, gittin mi? | I can negate and question the past | -mA + -DI; -DI + *mI* | 8 |
| 66 | Hastaydım | I can say what I *was* | **Copula past -(y)DI**: *yorgundum, hastaydım* | 8 |
| 67 | Hava nasıldı? | I can talk about past weather | Weather, seasons and months in the past | 8 |
| 68 | Daha sıcak, en güzel | I can compare two things and name the best | **daha / en**, **-DAn daha** | 8 |
| 69 | Kırmızı gömlek | I can describe clothes, looks and feelings | **Adjective + noun** and **noun + noun compounds**; *niçin…? çünkü…* | 10 |
| 70 | **Ünite 10 Tekrar + Test** | — | 20 questions | 0 |

### Unit 11 — Geçmiş Olsun · Days 71–77
`Maarif A1 Unit 8 (A. Şikâyetiniz Nedir? · B. Sağlıklı Ol, Zinde Kal)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 71 | Neresi ağrıyor? | I can say what hurts | Body parts; *ağrı, ateş, öksürük, baş ağrısı* | 10 |
| 72 | İki günden beri | I can say how long I've had a problem | **-DAn beri / -DIr** | 8 |
| 73 | Eczanede | I can buy medicine and describe a symptom | *reçete, ilaç, ağrı kesici*; **vowel drop** (*ağız → ağzım, burun → burnum*) | 9 |
| 74 | Dinlenmek için | I can say why I'm doing something | **-mAk için** | 8 |
| 75 | Yemeden önce, yedikten sonra | I can sequence two actions | **-mAdAn önce / -DIktAn sonra** | 8 |
| 76 | Sağlıklı ol, zinde kal | I can talk about food and exercise | Healthy eating, sport; first aid basics | 9 |
| 77 | **Ünite 11 Tekrar + Test** | — | 20 questions | 0 |

### Unit 12 — Davetlisiniz ve Tatil Planım · Days 78–84
`Maarif A1 Units 9 and 10, merged (both are future tense)`

| Day | Title | Can-do | Grammar bite | New |
|---|---|---|---|---|
| 78 | Yarın gideceğim | I can say what I'll do tomorrow | **Future -AcAk** | 9 |
| 79 | Gitmeyeceğim | I can negate and question the future | -mA + -AcAk; *gidecek misin?* | 8 |
| 80 | Tebrikler! | I can congratulate, invite, accept and refuse | Celebration and good-wish phrases; **indefinite pronouns** (*biri, bir şey, hiç kimse*) | 9 |
| 81 | Ama, fakat, çünkü | I can join two ideas | Conjunctions — and **fakat** ← فقط, which does **not** mean "only" | 8 |
| 82 | Rezervasyonum var | I can book and check into a hotel | *rezervasyon, oda, anahtar, kat*; **-um after o** again | 8 |
| 83 | Dört zaman bir arada | I can choose the right tense | All four tenses side by side; *-DAn hoşlan-*, *-mAyI sev-* | 8 |
| 84 | **Ünite 12 Tekrar + Test → A1 SEVİYE SINAVI** | — | Unit test, then the **40-question A1 level exam** (pass 80%) | 0 |

**A1 total: 84 days, ~620 new words. Maarif A1 Units 1–10 covered in order, plus its opener.**

---

## 3. A2 — 14 units, 98 days, ~900 words

**Themes follow Maarif Türkçe A2 unit for unit**, with its Units 1, 4, 8 and 10 split at their own
A/B seam to make 14.

> **UI language switches here.** Per CLAUDE.md §6, from Day 85 button labels and instructions move
> gradually into Turkish — roughly 20% Turkish at Unit 13, ~80% by Unit 26 — with a long-press
> translation on anything. The *content* language of explanations stays English until B1.

### Unit 13 — Tatil Dönüşü: Okulun İlk Günü · Days 85–91
`Maarif A2 Unit 1, section A`

| Day | Title | Grammar bite |
|---|---|---|
| 85 | Geçen hafta ne yaptın? | **Past -DI** at A2 speed, all persons, no scaffolding |
| 86 | Nasılsın? Ne haber? | Hâl-hatır sorma: the full greeting exchange adults actually use |
| 87 | Seni tanıştırayım | Introducing one person to another |
| 88 | Bu, şu, o — yine | **Demonstratives** at A2: *bunlar, şunlar, onlar*, and *bu* vs *şu* in real use |
| 89 | Nerede oturuyorsun? | Describing where you live and work now |
| 90 | Uzun zamandır görüşmedik | Catching up: a long two-way dialogue |
| 91 | **Ünite 13 Tekrar + Test** | — |

### Unit 14 — Tatil Anılarım · Days 92–98
`Maarif A2 Unit 1, section B`

| Day | Title | Grammar bite |
|---|---|---|
| 92 | Yorgundum, mutluydum | **Copula past -(y)DI** on adjectives and nouns |
| 93 | Önce, sonra | **-DAn önce / -DAn sonra** |
| 94 | Gitmeden önce | **-mAdAn önce** |
| 95 | Geldikten sonra | **-DIktAn sonra** |
| 96 | Olayları sıralamak | Sequencing a whole story with all four forms |
| 97 | İzlenimlerim | Describing impressions of a place: *bence, gerçekten, hiç beklemiyordum* |
| 98 | **Ünite 14 Tekrar + Test** | — |

### Unit 15 — Hafta Sonu Planın Ne? · Days 99–105
`Maarif A2 Unit 2 (A. Nasıl Giderim? · B. Bir Davetin Var!)`

| Day | Title | Grammar bite |
|---|---|---|
| 99 | Hafta sonu ne yapacaksın? | **Future** at A2 depth |
| 100 | Ne yapmak istersin? | *-mAk ister misin? / -mAyI sever misin?* — making suggestions |
| 101 | Niçin? Çünkü… | **Justification** niçin / neden / çünkü |
| 102 | Teklif etmek | Proposing, accepting, refusing politely |
| 103 | Davet etmek | Invitations; *davetlisin, seni bekliyoruz* |
| 104 | Mektup yazmak | An informal written note or letter |
| 105 | **Ünite 15 Tekrar + Test** | — |

### Unit 16 — Bir Günüm · Days 106–112
`Maarif A2 Unit 3 (A. Uzayda Bir Gün · B. Hobilerim)`

| Day | Title | Grammar bite |
|---|---|---|
| 106 | Günüm nasıl geçer? | **Simple present** for routines, at A2 breadth |
| 107 | Genellikle, nadiren, asla | Frequency adverbs, full set |
| 108 | Yapabilirim | **Ability -Abil-** |
| 109 | Yapamam | **Negative ability -AmA-** — the form that catches everyone |
| 110 | Hobilerim | Hobbies and interests at A2 |
| 111 | Anket | Reading and answering a questionnaire |
| 112 | **Ünite 16 Tekrar + Test** | — |

### Unit 17 — Şimdi Haberler: Maarif'ten Haberler · Days 113–119
`Maarif A2 Unit 4, section A`

| Day | Title | Grammar bite |
|---|---|---|
| 113 | Duydum ki… | **Reported past -mIş** |
| 114 | Gitmiş mi, gitti mi? | **-mIş vs -DI** — what you witnessed vs what you were told |
| 115 | Ama, fakat, ancak | Contrastive conjunctions at A2 |
| 116 | Eş anlamlı kelimeler | Synonyms and near-synonyms |
| 117 | Vay canına! | Interjections and reactions |
| 118 | Bir haber okumak | Reading a short news item |
| 119 | **Ünite 17 Tekrar + Test** | — |

### Unit 18 — Haber Saati · Days 120–126
`Maarif A2 Unit 4, section B`

| Day | Title | Grammar bite |
|---|---|---|
| 120 | Daha çok, en çok | **Comparison -DAn daha / en** at A2 |
| 121 | Olabilir, olmayabilir | **Ability mood for possibility**; *belki, muhtemelen* |
| 122 | Haber kelimeleri | News vocabulary; *açıklama, kaza, yetkili* |
| 123 | Yarın hava nasıl olacak? | Weather forecast (listening-heavy) |
| 124 | Tahmin etmek | Expressing probability and guesswork |
| 125 | Haber bülteni | Extended listening: a short bulletin |
| 126 | **Ünite 18 Tekrar + Test** | — |

### Unit 19 — Hangi Meslek Bana Göre? · Days 127–133
`Maarif A2 Unit 5 (A. Ben ve Ailem · B. Hangi Meslek Bana Göre?)`

| Day | Title | Grammar bite |
|---|---|---|
| 127 | Meslekler | Jobs at A2 breadth, including engineering titles |
| 128 | Kişilik özellikleri | Personality adjectives; *çalışkan, sabırlı, dikkatli* |
| 129 | Öğretmenmiş | **-mIş on nouns** (hearsay about people) |
| 130 | Bence, bana göre | Stating an opinion properly |
| 131 | Bu yüzden, bu sebeple | **Justification connectors** |
| 132 | Hangi meslek bana göre? | Discussion: matching character to work |
| 133 | **Ünite 19 Tekrar + Test** | — |

### Unit 20 — Kurallar Her Yerde · Days 134–140
`Maarif A2 Unit 6 (A. Kurallar Her Yerde · B. Birlik Zamanı)`

| Day | Title | Grammar bite |
|---|---|---|
| 134 | Yapmalıyım | **Necessity -mAlI** |
| 135 | Yapmam gerek, lazım | **-mAk gerek / -mAk lazım** (*lazım* ← لازم) |
| 136 | Yasaktır, giriş yapılamaz | Signs, rules and prohibitions |
| 137 | Uyarı cümleleri | Warnings; *dikkat, lütfen … -mAyInIz* |
| 138 | Yapmak için, yapmak üzere | **-mAk için / -mAk üzere / -mAk amacıyla** |
| 139 | İkilemeler | Reduplication: *yavaş yavaş, tek tek, adım adım* |
| 140 | **Ünite 20 Tekrar + Test** | — |

### Unit 21 — Akıllı Teknoloji · Days 141–147
`Maarif A2 Unit 7 (A. Akıllı İletişim · B. Bilgisayarım Bozuldu)`

| Day | Title | Grammar bite |
|---|---|---|
| 141 | Ne … ne, hem … hem | **Correlative conjunctions** |
| 142 | Ya … ya | *ya…ya…* — choosing between options |
| 143 | Gibi, kadar | **Postpositions gibi / kadar**, and simile |
| 144 | Teknoloji kelimeleri | Devices, apps, settings |
| 145 | Bozuldu, çalışmıyor | Reporting a fault; **negative -mA** across tenses |
| 146 | Teknik destek | Calling support (listening + roleplay) |
| 147 | **Ünite 21 Tekrar + Test** | — |

### Unit 22 — Sağlıklı Adımlar · Days 148–154
`Maarif A2 Unit 8, section A`

| Day | Title | Grammar bite |
|---|---|---|
| 148 | Sipariş vermek | Ordering food properly; *söyleyebilir miyim, bir de* |
| 149 | Ölçü birimleri | Measures: *çay kaşığı, yemek kaşığı, bardak, dilim, tutam* |
| 150 | Miktar ifadeleri | Quantity: *biraz, birkaç, çoğu, hiç, yeterli* |
| 151 | Doğrayıp karıştırın | **Converb -Ip** |
| 152 | Beklemeden | **Converb -mAdAn** (without doing) |
| 153 | Bir tarif | Following a recipe end to end |
| 154 | **Ünite 22 Tekrar + Test** | — |

### Unit 23 — Adım Adım Spora · Days 155–161
`Maarif A2 Unit 8, section B`

| Day | Title | Grammar bite |
|---|---|---|
| 155 | Koşarak, yürüyerek | **Converb -ArAk** (by doing) |
| 156 | Baka baka, güle güle | **Converb -A -A** (repeated action) |
| 157 | Üç aydır, haftadan beri | **-DIr / -DAn beri** at A2 |
| 158 | Spor yapabiliyorum | Ability + sport vocabulary |
| 159 | Sağlıklı beslenme | Nutrition; *protein, lif, şekersiz, dengeli* |
| 160 | Hedef koymak | Setting and reporting a fitness goal |
| 161 | **Ünite 23 Tekrar + Test** | — |

### Unit 24 — Bir Hikâyem Var · Days 162–168
`Maarif A2 Unit 9 (A. Gökten Üç Elma Düştü · B. Benim Hikâyem)`

| Day | Title | Grammar bite |
|---|---|---|
| 162 | Bir varmış bir yokmuş | **-mIş as the storytelling tense** |
| 163 | "Geliyorum" dedi | **Direct speech with diye**; *…diye sormuş, …diye cevap vermiş* |
| 164 | Çalışan adam | **Participle -An** |
| 165 | Deyimler | Idioms: *gözü kara, eli boş, canı sıkkın, kafa patlatmak* |
| 166 | Atasözleri | Proverbs — with their Arabic equivalents where they genuinely exist |
| 167 | Benim hikâyem | Telling your own story: Syria → Cairo → Turkey |
| 168 | **Ünite 24 Tekrar + Test** | — |

### Unit 25 — Gezi-yorum: İstanbul'a Yolculuk · Days 169–175
`Maarif A2 Unit 10, section A`

| Day | Title | Grammar bite |
|---|---|---|
| 169 | Rezervasyon yapmak | Accommodation and booking at A2 depth |
| 170 | Konaklama işlemleri | Check-in, services, problems with a room |
| 171 | İsim-fiiller | **Verbal nouns -mAk / -mA / -(y)Iş** |
| 172 | Sadece … değil, ayrıca | *sadece…değil…ayrıca / aynı zamanda* |
| 173 | Anonslar | **Station and airport announcements** (hard listening, passive forms) |
| 174 | Bilet ve sefer | Intercity travel: *peron, sefer, gidiş-dönüş, aktarma* |
| 175 | **Ünite 25 Tekrar + Test** | — |

### Unit 26 — Seyahat Günlüğüm · Days 176–182
`Maarif A2 Unit 10, section B`

| Day | Title | Grammar bite |
|---|---|---|
| 176 | Bağlaç dA ve bulunma hâli -DA | **The conjunction *da* vs the locative *-da*** — written apart or joined |
| 177 | Yer-yön ifadeleri | Place and direction at A2 |
| 178 | Hizmetlerle ilgili kurallar | Following service rules and instructions |
| 179 | İzlenimlerimi anlatmak | Narrating impressions of a trip |
| 180 | Tekrarlamak ve vurgulamak | Repeating and emphasising for clarity |
| 181 | Seyahat günlüğü | Writing a travel-diary entry |
| 182 | **Ünite 26 Tekrar + Test → A2 SEVİYE SINAVI** | Unit test, then the **40-question A2 level exam** |

**A2 total: 98 days, ~900 new words. Maarif A2 Units 1–10 covered in order.**

### ⚠️ One consequence of following Maarif's themes through A2

Maarif A1 and A2 are written for teenagers in school, so they never cover **renting a flat, banks
and bills, booking a doctor through MHRS, e-Devlet, SGK, or getting a phone line** — the things you
will need within weeks of moving. Following their themes means that material is not in the main
294-day path until B1 (Day 183+), apart from health, which Maarif A1 Unit 8 does cover (your Days
71–77).

I don't want to leave that hole, so the plan includes an **optional side-pack** instead of
quietly re-ordering the units you asked me to follow:

### Pratik Hayat — 8 optional standalone lessons

Available from the **Review screen** from Day 85 onwards, unlocked whenever you want one, **outside
the day count** (they don't advance your day number or break your streak). Each is a normal 15-min
lesson using only grammar you already have.

| # | Lesson | Needs grammar from |
|---|---|---|
| P1 | Ev kiralamak — kira, depozito, emlakçı, aidat, 2+1 | Day 42 (possessives, compounds) |
| P2 | Faturalar — elektrik, su, doğalgaz, abonelik, sayaç, son ödeme tarihi | Day 63 |
| P3 | Bankada — hesap açmak, IBAN, havale/EFT, kart şifresi | Day 108 (ability) |
| P4 | Telefon hattı — hat, numara, tarife, kontör, çekmiyor | Day 108 |
| P5 | Doktor randevusu — MHRS, poliklinik, randevu almak | Day 77 |
| P6 | e-Devlet ve ikamet — başvuru, belge, randevu, yabancı kimlik no | Day 140 (necessity) |
| P7 | Apartman ve komşular — kapıcı, yönetici, aidat, asansör | Day 140 |
| P8 | Acil durum — 112, kayboldum, yardım edin, polis | Day 77 |

If you'd rather these were proper numbered units inside A2 (which would mean departing from
Maarif's theme order for 4–8 of its days), say so and I'll fold them in.

---

## 4. B1 — 16 units, 112 days, ~1,150 words

**This is the level you chose to make adult.** Themes are work and engineering; the **grammar order
still follows Maarif B1**, and each unit names the Maarif unit teaching the same point, so the book
stays usable for extra reading. Six of the sixteen units are engineering and commercial Turkish
that no general textbook contains.

### Unit 27 — İş Arama (Looking for work) · Days 183–189
`Maarif B1 Unit 1 (-DIğI için, -DIğI zaman, -(y)IncA)`

| Day | Title | Grammar bite |
|---|---|---|
| 183 | İş ilanları | Reading job ads; *aranıyor, tercih edilir, şartlar, deneyimli* |
| 184 | Çünkü → -DIğI için | **-DIğI için / -DAn dolayı** |
| 185 | Mezun olduğum zaman | **-DIğI zaman** |
| 186 | Gelince | **-(y)IncA** |
| 187 | İş portalları | Kariyer.net and LinkedIn in Turkish |
| 188 | Ön yazı | Writing a cover letter |
| 189 | **Ünite 27 Tekrar + Test** | — |

### Unit 28 — CV ve İş Görüşmesi (CV and interview) · Days 190–196
`Maarif B1 Unit 1–2 (sıfat-fiiller -An / -DIk)`

| Day | Title | Grammar bite |
|---|---|---|
| 190 | Özgeçmiş | CV sections; *deneyim, yetkinlik, referans, sertifika* |
| 191 | Çalıştığım şirket | **Participles -An / -DIk** for describing yourself |
| 192 | Kendinizi tanıtır mısınız? | The opening answer — scripted, then free |
| 193 | Güçlü ve zayıf yönlerim | Strengths and weaknesses |
| 194 | Maaş beklentisi | Salary expectations, and how to hedge |
| 195 | Tam görüşme | **Full mock interview** for an engineering role |
| 196 | **Ünite 28 Tekrar + Test** | — |

### Unit 29 — İş Yazışmaları (Emails and documents) · Days 197–203
`Maarif B1 Unit 2 (etken ve edilgen fiiller)`

| Day | Title | Grammar bite |
|---|---|---|
| 197 | Sayın … | Email openings and closings; *Sayın, İlgili kişiye, Saygılarımla* |
| 198 | Edilgen çatı | **Passive voice** — the register of business Turkish |
| 199 | Bilgi talep etmek | Requesting information formally |
| 200 | Teyit ve takip | Confirming and chasing |
| 201 | Ekte sunulmuştur | Attachments, references, formal set phrases |
| 202 | Kötü haber vermek | Declining, apologising, delaying |
| 203 | **Ünite 29 Tekrar + Test** | — |

### Unit 30 — Telefonla İş (Business by phone) · Days 204–210
`Maarif B1 Unit 2–3 (bağlaçlar, -Ip / -ArAk)`

| Day | Title | Grammar bite |
|---|---|---|
| 204 | Alo, ben … | Opening a business call |
| 205 | Bağlayabilir misiniz? | Transfers, holding, voicemail |
| 206 | Not bırakmak | Taking and leaving messages |
| 207 | Aktarma cümleleri | **Relaying what was said — introduction only**; the full indirect-speech system comes at Unit 42 (Maarif B1 Unit 9) |
| 208 | Anlamadım, tekrar eder misiniz? | Repair strategies on a bad line |
| 209 | Zor telefon | A difficult call: a complaint from a customer |
| 210 | **Ünite 30 Tekrar + Test** | — |

### Unit 31 — Toplantı ve Sunum (Meetings and presentations) · Days 211–217
`Maarif B1 Unit 4 (-mAlI, -mAlIydI, gereklilik kipinin hikâyesi)`

| Day | Title | Grammar bite |
|---|---|---|
| 211 | Toplantı açmak | Running a meeting; agenda language |
| 212 | Söz almak | Interrupting and holding the floor politely |
| 213 | Yapmalıydık | **-mAlIydI** — "we should have" |
| 214 | Sunum yapmak | Presenting: *grafikte görüldüğü gibi, özetle* |
| 215 | Soru-cevap | Handling questions you didn't expect |
| 216 | Karar ve aksiyon | Minutes, decisions, action items |
| 217 | **Ünite 31 Tekrar + Test** | — |

### Unit 32 — Mühendislik Türkçesi 1: Pompa ve Hidrolik · Days 218–224
`Maarif B1 Unit 5 (sıfat-fiiller -mIş / -DIk / -AcAk + iyelik)`

| Day | Title | Grammar bite |
|---|---|---|
| 218 | Pompa çeşitleri | *santrifüj pompa, dalgıç pompa, gövde, çark, salmastra* |
| 219 | Debi ve basma yüksekliği | **debi (Q), basma yüksekliği (H), basınç, emme** |
| 220 | Verim ve güç | *verim, mil gücü, motor gücü, kW, NPSH* |
| 221 | Pompa eğrisi | Reading a pump curve in Turkish; *çalışma noktası, karakteristik eğri* |
| 222 | Seçilen pompa | **Participles with possessive**: *seçilen pompa, seçtiğimiz model, kullanılacak tip* |
| 223 | Teknik sohbet | Talking to a Turkish pump manufacturer |
| 224 | **Ünite 32 Tekrar + Test** | — |

### Unit 33 — Mühendislik Türkçesi 2: Atık Su ve Arıtma · Days 225–231
`Maarif B1 Unit 5 "Doğaya Kulak Ver" (dilek-şart -sA) — the closest Maarif theme, extended technically`

| Day | Title | Grammar bite |
|---|---|---|
| 225 | Atık su nereden gelir? | *atık su, kanalizasyon, evsel, endüstriyel, deşarj* |
| 226 | Arıtma tesisi | *arıtma tesisi, ızgara, kum tutucu, çökeltme havuzu, çamur* |
| 227 | Biyolojik arıtma | *aktif çamur, havalandırma, biyolojik arıtma, geri devir* |
| 228 | Terfi merkezi | *terfi merkezi, kollektör, vana, çek valf, debimetre* |
| 229 | Debi artarsa | **Conditional -sA** in technical conditions |
| 230 | Saha ziyareti | A site-visit dialogue at a treatment plant |
| 231 | **Ünite 33 Tekrar + Test** | — |

### Unit 34 — Mühendislik Türkçesi 3: Güneş Enerjisi · Days 232–238
`Maarif B1 Unit 7 "Teknoloji Çağı" — extended to solar PV`

| Day | Title | Grammar bite |
|---|---|---|
| 232 | GES nedir? | *güneş enerjisi santrali (GES), panel, modül, hücre* |
| 233 | İnvertör ve pano | *invertör, DC/AC, dağıtım panosu, trafo, string* |
| 234 | Verim ve kayıplar | *verim, gölgelenme kaybı, performans oranı, bozunum* |
| 235 | Çatı ve arazi GES | *çatı GES, arazi GES, konstrüksiyon, eğim, azimut* |
| 236 | Mevzuat | *lisanssız üretim, çağrı mektubu, bağlantı anlaşması, mahsuplaşma* |
| 237 | Teklif sunmak | Presenting a solar proposal to a client |
| 238 | **Ünite 34 Tekrar + Test** | — |

### Unit 35 — Elektrik ve Pano (Electrical) · Days 239–245
`Maarif B1 Unit 7 (-Ir … -mAz, +ken)`

| Day | Title | Grammar bite |
|---|---|---|
| 239 | Gerilim, akım, güç | *gerilim, akım, güç, faz, nötr, toprak, kaçak* |
| 240 | Kablo ve kesit | *kablo kesiti, kesici, sigorta, kaçak akım rölesi, pano* |
| 241 | Motor ve sürücü | *asenkron motor, frekans invertörü, yumuşak yolverici, rölanti* |
| 242 | İş güvenliği | *İSG, kilitleme-etiketleme, KKD, topraklama* |
| 243 | Çalışır çalışmaz | **-Ir … -mAz** ("as soon as") in procedures |
| 244 | Arıza bulma | A fault-finding dialogue with a technician |
| 245 | **Ünite 35 Tekrar + Test** | — |

### Unit 36 — Teklif, Şartname, Sözleşme · Days 246–252
`Maarif B1 Unit 6 (isim-fiiller, -mAk için / -mAsI için)`

| Day | Title | Grammar bite |
|---|---|---|
| 246 | Teklif hazırlamak | *teklif, birim fiyat, KDV dahil/hariç, geçerlilik süresi* |
| 247 | Şartname okumak | *teknik şartname, idari şartname, kapsam, istisna* |
| 248 | Olması için | **-mAsI için** (so that it may) |
| 249 | İhale | *ihale, zarf, teminat, en uygun teklif, uygunluk* |
| 250 | Sözleşme maddeleri | *madde, taraflar, ceza, teslim süresi, mücbir sebep* |
| 251 | Pazarlık | Negotiating price and terms |
| 252 | **Ünite 36 Tekrar + Test** | — |

### Unit 37 — Saha ve Şantiye (On site) · Days 253–259
`Maarif B1 Unit 7 (+ken, -A rağmen, emir kipinin dolaylı anlatımı)`

| Day | Title | Grammar bite |
|---|---|---|
| 253 | Şantiyede | *şantiye, vinç, iskele, kalıp, beton, hafriyat* |
| 254 | Çalışırken | **+ken** (while) |
| 255 | Montaj talimatı | Installation instructions (imperative + passive) |
| 256 | Devreye alma | *devreye alma, test, geçici kabul, kesin kabul* |
| 257 | Gecikmeye rağmen | **-A rağmen** (despite) |
| 258 | Saha toplantısı | A site meeting with a contractor |
| 259 | **Ünite 37 Tekrar + Test** | — |

### Unit 38 — Müşteri ve Tedarikçi · Days 260–266
`Maarif B1 Unit 10 (-DIkçA, madem / mademki, gerekçelendirme)`

| Day | Title | Grammar bite |
|---|---|---|
| 260 | Müşteri ziyareti | Customer visits: small talk into business |
| 261 | Tedarikçi seçmek | *tedarikçi, teslim, termin, stok, numune* |
| 262 | Fiyat ve iskonto | *iskonto, vade, peşin, taksit, açık hesap* |
| 263 | Arttıkça | **-DIkçA** (the more … the more) |
| 264 | Mademki | *madem / mademki* |
| 265 | Zor müşteri | Handling a dissatisfied client |
| 266 | **Ünite 38 Tekrar + Test** | — |

### Unit 39 — Haberler ve Ekonomi · Days 267–273
`Maarif B1 Unit 2 (etken/edilgen, 5N1K) — revisited at depth`

| Day | Title | Grammar bite |
|---|---|---|
| 267 | Haber başlıkları | Headline grammar and nominalisation |
| 268 | 5N1K | Who/what/where/when/why/how in Turkish reporting |
| 269 | Edilgen haberler | **Passive in news**: *açıklandı, bildirildi, kaydedildi* |
| 270 | Ekonomi haberleri | *enflasyon, kur, zam, yatırım, ihracat, teşvik* |
| 271 | Enerji sektörü | Reading Turkish energy-sector news — your field |
| 272 | Haber dinlemek | Extended authentic-style listening |
| 273 | **Ünite 39 Tekrar + Test** | — |

### Unit 40 — Görüş ve Tartışma (Arguing a case) · Days 274–280
`Maarif B1 Unit 6 (-sAydI, -sAymIş) + Unit 9 (-IrsA)`

| Day | Title | Grammar bite |
|---|---|---|
| 274 | Kanaatimce | Opinion at B1 register |
| 275 | Olsaydı | **-sAydI** (counterfactual) |
| 276 | Olursa | **-IrsA** (real condition) |
| 277 | Bir yandan … diğer yandan | Balancing two sides of an argument |
| 278 | İkna etmek | Persuading: concession then rebuttal |
| 279 | Teknik tartışma | Defending a technical decision under challenge |
| 280 | **Ünite 40 Tekrar + Test** | — |

### Unit 41 — Türkiye'de Çalışmak: Resmî İşler · Days 281–287
`Maarif B1 Unit 9 — theme new`

| Day | Title | Grammar bite |
|---|---|---|
| 281 | Çalışma izni | Work permit: the process and the documents |
| 282 | Vergi ve SGK | *vergi dairesi, SGK, prim, beyanname, bordro* |
| 283 | Diploma denkliği | YÖK equivalence; *denklik* |
| 284 | Mühendis odası | TMMOB and chamber registration |
| 285 | Ehliyet ve araç | Licence conversion; *muayene, sigorta, kasko* |
| 286 | Resmî yazışma | A formal letter to an institution |
| 287 | **Ünite 41 Tekrar + Test** | — |

### Unit 42 — Kariyer ve Gelecek · Days 288–294
`Maarif B1 Unit 9 "Kendini Keşfet" (dolaylı anlatım)`

| Day | Title | Grammar bite |
|---|---|---|
| 288 | Geleceğin meslekleri | Career vocabulary at B1 |
| 289 | Geleceğini söyledi | **Indirect speech -DIğInI / -AcAğInI … -mAk** (full system) |
| 290 | Hedeflerim | Stating goals and plans |
| 291 | Terfi ve gelişim | *terfi, performans, eğitim, yetkinlik* |
| 292 | Kendimi değerlendirmek | Formal self-assessment |
| 293 | Kariyer planı sunumu | Final task: present your five-year plan, in Turkish |
| 294 | **Ünite 42 Tekrar + Test → B1 SEVİYE SINAVI** | Unit test, then the **40-question B1 level exam** |

**B1 total: 112 days, ~1,150 new words.**

---

## 5. What a day looks like (CLAUDE.md §6, with the timings I'd start from)

| Block | Target | Content | Auto-shrink rule |
|---|---|---|---|
| 1. Warm-up review | 4–5 min | SRS cards due, most-overdue first, cap **40** | Cap drops to 30, then 25, if the 7-day median session exceeds 20 min |
| 2. New words | 4 min | 8–10 items: audio → meaning → Arabic bridge → mini recall | Drops to 6–8 items |
| 3. Grammar bite | 3 min | ONE point, 3 examples, 1 spot-the-pattern question | Never shrinks |
| 4. Listening | 3 min | Two-voice dialogue set in Turkey, 2–3 questions, then transcript | Never shrinks |
| 5. Practice | 3 min | Sentence builder, suffix fill-in, EN/AR→TR, listen-and-type | Set size 6 → 4 |
| 6. Speak | 1–2 min | Shadowing, self-rate good / okay / again | Never shrinks |
| 7. Exit quiz | 2 min | 5 questions from today, score stored | Never shrinks |

Blocks 3, 4, 6 and 7 are protected because they are the parts that actually build speaking.
Review and practice absorb any overrun.

### Testing schedule

| Test | When | Size | Pass |
|---|---|---|---|
| Exit quiz | Every lesson | 5 questions | — (recorded) |
| Unit test | Every Day 7 — 42 of them | 20 questions: vocab, grammar, listening, one typed sentence | **75%** → below that, a remedial mini-lesson on the weakest items is inserted before the next unit |
| Pop quiz | Random, every 8–12 lessons | 3 min, drawn from all earlier material | — (recorded) |
| Level exam | Days 84, 182, 294 | 40 questions incl. listening + dialogue completion | **80%** → below that, targeted review days, then a retake |

### Lesson file layout

`/content/a1/unit-01/day-01.json`, with the fields CLAUDE.md §5 specifies:
`id, level, unit, day, title, canDo, vocab[], grammar, dialogue, exercises[], quiz[], estMinutes`.
Each vocab item: `tr, en, ar, ipa, audio, example{tr,en}, source, arabicOrigin, arabicCognate,
falseFriend, note` — plus `verified` (CLAUDE.md §10) and `freqRank` from `tr_50k.txt`.

Pratik Hayat lessons live at `/content/extra/pratik-hayat/p-01.json` with the same schema and
`"dayCounted": false`.

---

## 6. Your weak spots, and exactly where each is handled

From `progress.md` (RESEARCH.md §1.3). These are not left to the SRS alone — each gets its own
lesson slot, and the placement check pre-fails them so they surface from the first session.

| Weak spot | Dealt with on |
|---|---|
| `kaç saat` vs `saat kaçta` (FATAL ×2) | **Day 44**, a whole lesson on just this pair |
| `ne kadar` vs `bu kadar` (FATAL) | **Day 57** |
| Dropping `mı / mi` | **Day 17**, then permanently in the SRS — it's rank 6 in spoken Turkish |
| `-e` / `-a` after ö/ü words (*Kadıköy'e*) | **Day 33** |
| `-um` after `o` (*rezervasyonum*) | **Day 30**, again **Day 82** |
| Tens 70–90 untested | **Day 58**, drilled explicitly |
| `ı` → `e` in Arabic loans (*dahel*) | **Day 1** (ı vs i) and **Day 47** (*kahvaltı*) |
| ö/ü rounding, `c` = ج | **Days 1–2**, with native Lingua Libre audio |
| Typing without Turkish letters | The `ç ğ ı İ ö ş ü` button bar above every input |
| Accusative + consonant mutation | **Days 59–60** |

---

## 7. Still open

- **Pratik Hayat** (§3): optional side-pack as planned, or folded into A2 as numbered units?
- **Accusative placement** (§1): Unit 9 as planned, or back to Maarif's Unit 4?
- **`git init`** — not yet run; CLAUDE.md §12 asks for small commits, which needs a repository.

Settled on 11 Dec 2026: Maarif themes for A1/A2 and adult themes for B1; placement check on first
launch; hybrid audio; FSI dropped in favour of mining your own lesson recordings.

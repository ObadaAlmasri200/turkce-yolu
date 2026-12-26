/**
 * Every word the interface says, in one place.
 *
 * Why this file exists (CLAUDE.md §6): "UI language: English during A1. From
 * A2, gradually switch button labels and instructions to Turkish (immersion),
 * with a long-press translation." The app was built with Turkish text written
 * straight into fourteen files, so it could neither start in English nor make
 * that switch later. Both tables live here now: EN is what A1 shows, TR is the
 * Turkish the app used to show, kept so the A2 immersion switch is a change of
 * one setting rather than another rewrite.
 *
 * What is NOT here: the Turkish being learned. Vocabulary, dialogues, example
 * sentences, the audio test phrase, letter names used to drive the TTS and the
 * titles of the source books all stay Turkish wherever they are. This file is
 * the chrome around the lesson, not the lesson.
 *
 * Entries are either a plain string or a function of the values it needs, so a
 * sentence is never built by gluing fragments together — word order differs
 * between the two languages and glued fragments cannot follow it.
 */

const EN = {
  nav: { home: 'Home', progress: 'Progress', review: 'Review', settings: 'Settings' },

  common: {
    back: '‹ Home',
    trKeysLabel: 'Turkish letters',
    home: 'Home',
    continue: 'Continue',
    start: 'Start',
    cancel: 'Cancel',
    load: 'Load',
    reset: 'Reset',
    refresh: 'Refresh',
    later: 'Later',
    good: 'Good',
    show: 'Show',
    gotIt: 'Got it',
    correct: 'Correct',
    wrong: 'Wrong',
    almost: 'Almost',
    error: 'Error',
    listen: '🔊 Listen',
    day: 'day',
    days: 'days',
    word: 'word',
    words: 'words',
    cards: 'cards',
    lesson: 'lesson',
    unitTest: 'unit test',
    minutes: 'min',
  },

  app: {
    loading: 'Loading…',
    contentFailed: 'Could not load the lessons',
    contentHint: 'Reload the page. If you are offline, the service worker may not be installed yet.',
    updateReady: 'Update ready.',
    updateTap: ' Tap to reload.',
    addToHome: 'Add it to your Home Screen.',
    addToHomeSteps: ' Share → Add to Home Screen.',
    standaloneWarning:
      'The Home Screen app has its own storage, separate from this Safari tab: your progress is kept in the Home Screen app. '
      + 'Installing it is also what makes it work offline.',
    backupDue: 'Time for your weekly backup.',
    backupFromSettings: 'Back up in Settings',
    popQuiz: 'Pop quiz.',
    popQuizSub: ' 3 minutes, anything so far.',
    unitCheckTitle: (unit) => `Unit ${unit} check`,
    checkpointTitle: (units) => `Checkpoint — Unit${units.length > 1 ? 's' : ''} ${units.join(', ')}`,
    replacementTitle: 'Re-placement test',
    placementTitle: 'Placement test',
    remedialTitle: (unit) => `Catch-up — Unit ${unit}`,
    popQuizTitle: 'Pop quiz',
  },

  home: {
    streakDays: 'days',
    streakDay: 'day',
    reviewNow: 'Review now',
    continueDay: (day, done) => `Continue Day ${day} — ${done}`,
    startDay: (day) => `Start Day ${day}`,
    estimate: (mins, isTest) => `≈ ${mins} min · ${isTest ? 'unit test' : 'lesson'}`,
    startRevision: 'Start your revision day',
    revisionEstimate: '≈ 15 min · 10-question check',
    startCheckpoint: 'Start the checkpoint test',
    checkpointEstimate: '≈ 18 min · 20 questions',
    replacementHead: 'Re-placement test',
    startPlacement: 'Start the placement test',
    placementEstimate: '≈ 10 min · nothing is saved as "done" by this',
    cardsReady: (n) => `${n} cards due today`,
    cardsDeferred: (n) => ` (+${n} held back for later)`,
    remedialHead: 'Catch-up review',
    remedialWhy: (unit, tags) => `Unit ${unit}'s test came in below 75%. Weakest topics: ${tags || '—'}.`,
    doRemedial: 'Do the catch-up review',
    replayHead: 'Replay',
    replayDay: (day) => `Replay Day ${day}`,
    percentDone: (p) => `${p}% done`,
    statWords: 'words',
    statMastered: 'mastered',
    statAccuracy: 'accuracy',
    statLessons: 'lessons',
    journey: (day, total, unit, units) => `Day ${day} / ${total} · Unit ${unit} / ${units}`,
    started: 'started',
    answersGiven: (n) => `${n} answered`,
    journeyLabel: 'Journey',
    remedialKicker: 'Catch-up',
    replayKicker: 'Replay',
    replaySuggested: (day) => `Day ${day} scored weakest. Worth redoing before you move on — but the new lesson is open either way.`,
    notWritten: (day, last) => `Day ${day} is not written yet — content currently runs to Day ${last}. Review is still available.`,
    courseComplete: 'Every written day is finished.',
    noLessonNow: 'No new lesson right now.',
  },

  progress: {
    title: 'Progress',
    wordsSeen: 'words seen',
    mastered: 'mastered',
    lessonsDone: 'lessons done',
    accuracy: 'accuracy',
    streak: 'day streak',
    journey: 'of the journey',
    weakest: 'Weakest topics',
    unitLabel: (unit) => `Unit ${unit}: `,
    testHistory: 'Test history',
    noTests: 'No tests yet. The first unit test is on Day 7.',
    kindUnitTest: 'unit test',
    kindRevision: 'revision check',
    kindCheckpoint: 'checkpoint',
    kindReplacement: 're-placement',
    kindPlacement: 'placement',
    kindPopQuiz: 'pop quiz',
    kindLevelExam: 'level exam',
    withUnit: (base, unit) => `${base} · Unit ${unit}`,
    heatmapHint: 'Each square is a day. Filled = you studied that day.',
    last12Weeks: 'Last 12 weeks',
  },

  review: {
    title: 'Review',
    freeReview: 'Free review',
    cardsReady: (n, deferred) => `${n} cards ready${deferred ? ` (+${deferred} held back)` : ''}`,
    noneToday: 'Nothing is due today. You can still practise if you want.',
    startReview: 'Start reviewing',
    shuffleAll: 'Shuffle everything',
    noCards: 'No cards yet — they appear here after your first lesson.',
    doneHead: 'Review done ✓',
    doneCount: (n) => `${n} cards.`,
    grammarPoint: 'Grammar point',
    interval: (days, ef) => `Interval: ${days} ${days === 1 ? 'day' : 'days'} · EF ${ef}`,
    wordList: 'Word list',
    searchPlaceholder: 'Search: tr, en or ar…',
    wordCount: (n) => `${n} words`,
    arabicOrigin: 'From Arabic',
    mastered: 'Mastered',
    back: 'Back',
    all: 'All',
    falseFriend: 'False friend',
  },

  settings: {
    title: 'Settings',
    dailyLesson: 'Daily lesson',
    dailyLessonHint:
      'One new lesson a day by default. You can unlock one extra; review is always open.',
    extraLesson: 'One extra lesson a day',
    audio: 'Audio',
    speedHint: '0.75× plays separately recorded slow files — not the normal file slowed down.',
    audioTest: (sample) => `🔊 Test: ${sample}`,
    playedNormal: 'Played the recorded Turkish voice (Emel).',
    playedSlow: 'Played the slow recording.',
    playedFallback: 'No recording found; used the device\u2019s Turkish voice.',
    playedSilent: 'No recording and no Turkish voice on this device — so this line stayed silent.',
    playFailed: 'Could not play the audio.',
    fallbackIs: (label) => `Fallback when there is no recording: ${label}.`,
    fallbackNoneWarning:
      ' Without the recorded files those lines stay silent, so you are never taught a wrong pronunciation.',
    arabicBridge: 'Arabic bridge',
    showArabic: 'Show Arabic meanings',
    arabicHint:
      'Turning this off hides the Arabic on word cards; the origin badges stay.',
    backup: 'Backup',
    backupHint:
      'The Home Screen app has its own storage, separate from the Safari tab. Back up once a week.',
    shareBackup: 'Share / download backup',
    loadBackup: 'Load a backup',
    lastStudied: (last, prompted) => `Last studied: ${last} · last backup reminder: ${prompted}`,
    storage: 'Storage',
    calculating: 'Calculating…',
    askPersistence: 'Ask for persistent storage',
    persistent: 'Persistent: iOS will not clear this data on its own.',
    notPersistent: 'Not granted; the data is still stored locally.',
    noEstimate: 'This browser does not give an estimate.',
    usage: (kb, mb) => `${kb} KB used / ${mb} MB available`,
    resetHead: 'Reset',
    resetHint: 'Erases all progress. Take a backup first.',
    resetConfirm: 'Are you sure? Tap again',
    backupShareTitle: 'Türkçe Yolu backup',
    backupDescribes: (day, lessons, cards) =>
      `This backup: Day ${day}, ${lessons} lessons, ${cards} cards. It will replace your current progress.`,
    credits: 'Sources and licences',
    offline: 'Offline use',
    offlineUnsupported: 'This browser does not support offline use.',
    downloaded: (held, total) => `${held}/${total} days fully downloaded`,
    partial: (n) => `, ${n} partly`,
    totalSize: (size, version, build) => ` — ${size} in all. Version ${version} (${build}).`,
    workerNotReady: 'The service worker has not taken over yet. Reload the page once.',
    downloadAll: 'Download every lesson',
    slowConnection: 'This connection looks slow; the download may take a while.',
    downloading: 'Downloading…',
    downloadingN: (done, total) => `Downloading… ${done}/${total} files`,
    downloadFailed: (msg) => `Download did not finish: ${msg}`,
    checkUpdate: 'Check for an update',
    updateWaiting: 'An update is ready — use the banner on the Home screen.',
    upToDate: 'You are on the latest version.',
    nativeRecordings: (n) => `Native speakers — ${n} word recordings`,
    changesLabel: '. Changes: ',
    shareAlike: ' Adaptations are offered under the same licence.',
    checking: 'Checking…',
    voicesLabel: 'Voices: ',
    sourceLabel: '. Source: ',
    licencesLabel: 'Licences: ',
    fullList: 'Full list: docs/RESEARCH.md',
    creditOwnContent: 'Every Turkish lesson text in this app was written for this project.',
    creditMaarif: 'Only its themes and grammar order were followed. No text, dialogue or image was copied. © Türkiye Maarif Vakfı.',
    creditTdk: 'Used to verify spelling, meaning and origin labels (sozluk.gov.tr).',
    creditWiktionary: 'Meanings, IPA and etymology. CC BY-SA 4.0.',
    problemsHead: 'Problem report',
    problemsHint: 'Anything the app noticed going wrong, kept on this phone only. Nothing is sent anywhere.',
    problemsNone: 'Nothing has gone wrong since you last cleared this.',
    problemsShare: 'Share the report',
    problemsShareTitle: 'Türkçe Yolu problem report',
    problemsClear: 'Clear',
    creditAudioTitle: 'Audio',
    closeDebug: 'Close',
    creditAudio: 'Generated with Microsoft neural voices: tr-TR-EmelNeural for the woman, en-US-AndrewMultilingualNeural for the man, and tr-TR-AhmetNeural pitched down for a second male speaker. Each speaker in a dialogue gets their own voice.',
    creditLinguaLibre: 'Native-speaker recordings were evaluated and not used. (There is no Lingua Libre audio in the app.)',
    creditTatoeba: 'Used to verify example sentences. CC BY 2.0 FR — sentence ids are kept.',
    creditFrequency: 'OpenSubtitles-based frequency list. MIT.',
    creditOer: 'UT Austin, CC BY-SA 4.0 — to be used at B1.',
    creditFsi: 'Public domain. Not used in this version.',
  },

  lesson: {
    dayTitle: (day) => `Day ${day}`,
    grammarKicker: 'Grammar',
    listeningKicker: 'Listening',
    transcriptKicker: 'Transcript',
    noAudioLine: 'There is no recording for this line and no Turkish voice on this device.',
    blockReview: 'Review',
    blockNewWord: 'New word',
    blockDialogue: '🔊 Play the dialogue',
    dialogueHint: 'Listen a couple of times. You will see the text afterwards.',
    unitRecap: 'Unit recap',
    startTest: 'Start the test',
    shadowing: 'Speaking · shadowing',
    shadowHint: 'Say it out loud, then rate yourself.',
    listenLabel: (text) => `Listen: ${text}`,
    arabic: 'Arabic',
    unitTestDone: 'Unit test finished',
    dayDone: (day) => `Day ${day} done ✓`,
    timeSpent: (mins) => `Time: ${mins} min`,
    seeYouTomorrow: (day) => `See you tomorrow — Day ${day}.`,
    score: (p) => `Score: ${p}`,
    readAloud: 'Read them all aloud:',
    gradeAgain: 'Again',
    gradeHard: 'Hard',
    gradeGood: 'Good',
    gradeEasy: 'Easy',
    rateGood: 'Good',
    rateOkay: 'Okay',
    rateAgain: 'Again',
  },

  exercise: {
    almostSpelling: 'Almost — check the spelling',
    youWrote: 'You wrote ',
    youWroteItIs: ' — it is ',
    undo: 'Undo',
    rightBang: 'Correct!',
    wrong: 'Wrong',
    theAnswerWas: 'Correct answer: ',
    typeHere: 'Type here…',
    typeWhatYouHear: 'Type what you hear…',
    writeASentence: 'Write a sentence…',
    submit: 'Submit',
    check: 'Check',
    saved: 'Saved',
    youWrote: 'You wrote: ',
    example: 'Example: ',
    rateYourself: 'Rate yourself:',
    yourAnswer: 'Your answer…',
    whatDoesItMean: (tr) => `What does “${tr}” mean?`,
  },

  check: {
    result: 'Result',
    passed: (mark) => `You passed — ${mark} was needed.`,
    needed: (mark) => `${mark} was needed.`,
    unlockToday: 'Start the new lesson today',
    unitScore: (unit) => `Unit ${unit}: `,
    dayScore: (day) => `Day ${day}: `,
    rollbackTo: (unit, day) => `Go back to Unit ${unit} (Day ${day})`,
    resumeAt: (day) => `Resume at Day ${day}`,
    keepGoing: 'No, carry on as I am',
  },

  gaps: {
    placementHead: 'Placement check',
    placementDetail:
      'A short check over what you already know, so the app starts you in the right place.',
    dayHead: (day) => `Day ${day}`,
    todaysLesson: 'Today\u2019s lesson.',
    oneDayMissed: 'One day missed — a slightly longer warm-up, then today\u2019s lesson.',
    comebackHead: 'Welcome back',
    comebackDetail: (gap, day) =>
      `${gap} days away. A ${gap >= 3 ? '6' : '5'}-minute recap of your last two lessons, then Day ${day} trimmed so the whole session stays under 20 minutes.`,
    revisionHead: 'Revision day',
    revisionDetail: (gap, unit) =>
      `${gap} days away. 15 minutes revising Unit ${unit}, then a 10-question check. You can start a new lesson straight afterwards either way.`,
    checkpointHead: 'Checkpoint',
    checkpointDetail: (gap, units) =>
      `${gap} days away. A revision session, then a checkpoint test on Unit${units.length > 1 ? 's' : ''} ${units.join(' and ')}. Below 60% I'll suggest going back, and show you the scores first.`,
    replacementHead: 'Re-placement test',
    replacementDetail: (gap) =>
      `${gap} days away. A test across everything you've completed, then I'll propose where to resume and explain why. Nothing moves until you confirm.`,
    recapLabel: 'Welcome back',
    allHeldUp: 'Everything you were tested on held up, so you can pick up where you left off.',
    passedUnlock: (p) => `${p}% — nicely done. The next new lesson is open now.`,
    failedButOpen: (p, day) =>
      `${p}% — under 70%, so Day ${day} is queued as a replay. You can still start the new lesson now if you'd rather.`,
    studyHead: 'Revision',
    studyDetail: (unit) => `A few minutes on Unit ${unit} before the check.`,
  },

  blocks: {
    review: 'Review',
    newWords: 'New words',
    grammar: 'Grammar',
    listening: 'Listening',
    practice: 'Practice',
    speaking: 'Speaking',
    quiz: 'Quiz',
    recap: 'Recap',
    unitTest: 'Unit test',
    comeback: 'Catch-up',
  },

  audio: {
    noTurkishVoice: 'No Turkish voice on this device',
    voiceListPending: 'Device voice (list not loaded yet)',
    deviceVoice: (name) => `Device voice: ${name}`,
  },

  debug: {
    backToRealClock: 'Back to the real clock',
    jumpHint: 'Jump forward from the last study day to see a gap band:',
  },
};

/**
 * The Turkish the app showed before this file existed, kept verbatim so the
 * §6 A2 immersion switch is a setting and not a rewrite. Any key missing here
 * falls back to English, which is the honest behaviour: a half-translated
 * button is worse than an English one.
 */
const TR = {
  nav: { home: 'Ana sayfa', progress: 'İlerleme', review: 'Tekrar', settings: 'Ayarlar' },

  common: {
    back: '‹ Ana sayfa',
    trKeysLabel: 'Türkçe harfler',
    home: 'Ana sayfa',
    continue: 'Devam',
    start: 'Başla',
    cancel: 'İptal',
    load: 'Yükle',
    reset: 'Sıfırla',
    refresh: 'Yenile',
    later: 'Sonra',
    good: 'İyi',
    show: 'Göster',
    gotIt: 'Anladım',
    correct: 'Doğru',
    wrong: 'Yanlış',
    almost: 'Yaklaşık',
    error: 'Hata',
    listen: '🔊 Dinle',
    day: 'gün',
    days: 'gün',
    word: 'kelime',
    words: 'kelime',
    cards: 'kart',
    lesson: 'ders',
    unitTest: 'ünite testi',
    minutes: 'dakika',
  },

  app: {
    loading: 'Yükleniyor…',
    contentFailed: 'İçerik yüklenemedi',
    contentHint: 'Sayfayı yenileyin. Çevrimdışıysanız servis çalışanı henüz kurulmamış olabilir.',
    updateReady: 'Güncelleme hazır.',
    updateTap: ' Yenilemek için dokunun.',
    addToHome: 'Ana ekrana ekleyin.',
    addToHomeSteps: ' Paylaş → Ana Ekrana Ekle.',
    standaloneWarning:
      'Ana ekrandaki uygulamanın deposu Safari sekmesinden ayrıdır: ilerleme ana ekran uygulamasında tutulur. '
      + 'Çevrimdışı çalışması için de kurulum gerekir.',
    backupDue: 'Haftalık yedek zamanı.',
    backupFromSettings: 'Ayarlardan yedek al',
    popQuiz: 'Sürpriz sınav.',
    popQuizSub: ' 3 dakika, her şeyden.',
    unitCheckTitle: (unit) => `Ünite ${unit} kontrolü`,
    checkpointTitle: (units) => `Kontrol testi — Ünite ${units.join(', ')}`,
    replacementTitle: 'Yeniden yerleştirme testi',
    placementTitle: 'Yerleştirme testi',
    remedialTitle: (unit) => `Telafi — Ünite ${unit}`,
    popQuizTitle: 'Sürpriz sınav',
  },

  home: {
    streakDays: 'gün',
    streakDay: 'gün',
    reviewNow: 'Tekrar yap',
    continueDay: (day, done) => `Gün ${day} devam — ${done}`,
    startDay: (day) => `Gün ${day}'e başla`,
    estimate: (mins, isTest) => `≈ ${mins} dakika · ${isTest ? 'ünite testi' : 'ders'}`,
    startRevision: 'Tekrar gününe başla',
    revisionEstimate: '≈ 15 dakika · 10 soruluk kontrol',
    startCheckpoint: 'Kontrol testine başla',
    checkpointEstimate: '≈ 18 dakika · 20 soru',
    replacementHead: 'Yeniden yerleştirme testi',
    startPlacement: 'Yerleştirme testine başla',
    placementEstimate: '≈ 10 dakika · bu "bitti" olarak kaydedilmez',
    cardsReady: (n) => `${n} kart bugün hazır`,
    cardsDeferred: (n) => ` (+${n} sonraya bırakıldı)`,
    remedialHead: 'Telafi tekrarı',
    remedialWhy: (unit, tags) => `Ünite ${unit} testi %75'in altında kaldı. En zayıf konular: ${tags || '—'}.`,
    doRemedial: 'Telafi tekrarı yap',
    replayHead: 'Tekrar',
    replayDay: (day) => `Gün ${day}'i tekrar et`,
    percentDone: (p) => `%${p} bitti`,
    statWords: 'kelime',
    statMastered: 'pekişti',
    statAccuracy: 'doğruluk',
    statLessons: 'ders',
    journey: (day, total, unit, units) => `Gün ${day} / ${total} · Ünite ${unit} / ${units}`,
    started: 'başlandı',
    answersGiven: (n) => `${n} cevap verildi`,
    journeyLabel: 'Yol',
    remedialKicker: 'Telafi',
    replayKicker: 'Tekrar',
    replaySuggested: (day) => `Gün ${day} en zayıf puanı aldı. Devam etmeden önce tekrarlamaya değer — ama yeni ders yine de açık.`,
    notWritten: (day, last) => `Gün ${day} henüz yazılmadı — içerik şu an Gün ${last}'e kadar. Tekrar yine de yapılabilir.`,
    courseComplete: 'Yazılmış bütün günler bitti.',
    noLessonNow: 'Şu anda yeni ders yok.',
  },

  progress: {
    title: 'İlerleme',
    wordsSeen: 'kelime görüldü',
    mastered: 'pekişmiş',
    lessonsDone: 'ders bitti',
    accuracy: 'doğruluk',
    streak: 'gün seri',
    journey: 'yolun tamamı',
    weakest: 'En zayıf konular',
    unitLabel: (unit) => `Ünite ${unit}: `,
    testHistory: 'Sınav geçmişi',
    noTests: 'Henüz sınav yok. İlk ünite testi 7. günde.',
    kindUnitTest: 'ünite testi',
    kindRevision: 'tekrar kontrolü',
    kindCheckpoint: 'kontrol testi',
    kindReplacement: 'yeniden yerleştirme',
    kindPlacement: 'yerleştirme',
    kindPopQuiz: 'sürpriz sınav',
    kindLevelExam: 'seviye sınavı',
    withUnit: (base, unit) => `${base} · Ünite ${unit}`,
    heatmapHint: 'Her kare bir gün. Koyu = o gün çalıştınız.',
    last12Weeks: 'Son 12 hafta',
  },

  review: {
    title: 'Tekrar',
    freeReview: 'Serbest tekrar',
    cardsReady: (n, deferred) => `${n} kart hazır${deferred ? ` (+${deferred} sonraya)` : ''}`,
    noneToday: 'Bugün hazır kart yok. İstersen yine de çalışabilirsin.',
    startReview: 'Tekrara başla',
    shuffleAll: 'Her şeyi karıştır',
    noCards: 'Hiç kart yok — ilk dersten sonra burada görünecekler.',
    doneHead: 'Tekrar bitti ✓',
    doneCount: (n) => `${n} kart.`,
    grammarPoint: 'Dil bilgisi noktası',
    interval: (days, ef) => `Aralık: ${days} gün · EF ${ef}`,
    wordList: 'Kelime listesi',
    searchPlaceholder: 'Ara: tr, en veya ar…',
    wordCount: (n) => `${n} kelime`,
    arabicOrigin: 'Arapça kökenli',
    mastered: 'Pekişmiş',
    back: 'Geri',
    all: 'Hepsi',
    falseFriend: 'False friend',
  },

  settings: {
    title: 'Ayarlar',
    dailyLesson: 'Günlük ders',
    dailyLessonHint:
      'Varsayılan: günde bir yeni ders. Fazladan bir ders açabilirsiniz; tekrar her zaman açık.',
    extraLesson: 'Günde bir ekstra ders',
    audio: 'Ses',
    speedHint: '0.75× ayrı kaydedilmiş yavaş dosyaları çalar — aynı dosyanın yavaşlatılmışını değil.',
    audioTest: (sample) => `🔊 Test: ${sample}`,
    playedNormal: 'Kayıtlı Türkçe ses (Emel) çalındı.',
    playedSlow: 'Yavaş kayıt çalındı.',
    playedFallback: 'Kayıt bulunamadı; cihazın Türkçe sesi kullanıldı.',
    playedSilent: 'Kayıt yok ve cihazda Türkçe ses yok — bu satır sessiz kaldı.',
    playFailed: 'Ses çalınamadı.',
    fallbackIs: (label) => `Kayıt yoksa yedek: ${label}.`,
    fallbackNoneWarning:
      ' Kayıtlı dosyalar olmadan o satırlar sessiz kalır — yanlış telaffuz öğretmemek için.',
    arabicBridge: 'Arapça köprü',
    showArabic: 'Arapça anlamları göster',
    arabicHint: 'Kapatınca kelime kartlarında Arapça karşılıklar gizlenir; köken etiketleri kalır.',
    backup: 'Yedek',
    backupHint:
      'Home Screen uygulamasının deposu Safari sekmesinden ayrıdır. Haftada bir yedek alın.',
    shareBackup: 'Yedeği paylaş / indir',
    loadBackup: 'Yedeği yükle',
    lastStudied: (last, prompted) => `Son çalışma: ${last} · son yedek hatırlatması: ${prompted}`,
    storage: 'Depolama',
    calculating: 'Hesaplanıyor…',
    askPersistence: 'Kalıcı depolama izni iste',
    persistent: 'Kalıcı: iOS bu veriyi kendi başına silmeyecek.',
    notPersistent: 'İzin verilmedi; veri yine de yerelde duruyor.',
    noEstimate: 'Tarayıcı bir tahmin vermiyor.',
    usage: (kb, mb) => `${kb} KB kullanıldı / ${mb} MB`,
    resetHead: 'Sıfırla',
    resetHint: 'Tüm ilerlemeyi siler. Önce yedek alın.',
    resetConfirm: 'Emin misiniz? Tekrar dokunun',
    backupShareTitle: 'Türkçe Yolu yedek',
    backupDescribes: (day, lessons, cards) =>
      `Bu yedek: Gün ${day}, ${lessons} ders, ${cards} kart. Mevcut ilerlemenin yerine geçecek.`,
    credits: 'Kaynaklar ve lisanslar',
    offline: 'Çevrimdışı kullanım',
    offlineUnsupported: 'Bu tarayıcı çevrimdışı çalışmayı desteklemiyor.',
    downloaded: (held, total) => `${held}/${total} gün tamamen indirildi`,
    partial: (n) => `, ${n} gün kısmen`,
    totalSize: (size, version, build) => ` — toplam ${size}. Sürüm ${version} (${build}).`,
    workerNotReady: 'Servis çalışanı henüz devralmadı. Sayfayı bir kez yenileyin.',
    downloadAll: 'Tüm dersleri indir',
    slowConnection: 'Bağlantı yavaş görünüyor; indirme uzun sürebilir.',
    downloading: 'İndiriliyor…',
    downloadingN: (done, total) => `İndiriliyor… ${done}/${total} dosya`,
    downloadFailed: (msg) => `İndirme tamamlanamadı: ${msg}`,
    checkUpdate: 'Güncelleme ara',
    updateWaiting: 'Güncelleme hazır — ana sayfadaki bandı kullanın.',
    upToDate: 'Zaten en son sürümdesiniz.',
    nativeRecordings: (n) => `Ana dili konuşurları — ${n} kelime kaydı`,
    changesLabel: '. Değişiklikler: ',
    shareAlike: ' Uyarlamalar aynı lisansla sunulur.',
    checking: 'Kontrol ediliyor…',
    voicesLabel: 'Seslendirenler: ',
    sourceLabel: '. Kaynak: ',
    licencesLabel: 'Lisanslar: ',
    fullList: 'Tam liste: docs/RESEARCH.md',
    creditOwnContent: 'Bu uygulamadaki tüm Türkçe ders metinleri bu proje için yazıldı.',
    creditMaarif: 'Yalnızca tema ve dil bilgisi sırası izlendi. Metin, diyalog veya görsel kopyalanmadı. © Türkiye Maarif Vakfı.',
    creditTdk: 'Yazım, anlam ve köken etiketlerinin doğrulanması için kullanıldı (sozluk.gov.tr).',
    creditWiktionary: 'Anlam, IPA ve köken verisi. CC BY-SA 4.0.',
    problemsHead: 'Sorun raporu',
    problemsHint: 'Uygulamanın fark ettiği her sorun, yalnızca bu telefonda tutulur. Hiçbir yere gönderilmez.',
    problemsNone: 'Son temizlemenizden beri bir sorun olmadı.',
    problemsShare: 'Raporu paylaş',
    problemsShareTitle: 'Türkçe Yolu sorun raporu',
    problemsClear: 'Temizle',
    creditAudioTitle: 'Sesler',
    closeDebug: 'Kapat',
    creditAudio: 'Microsoft nöral seslerle üretildi: kadın için tr-TR-EmelNeural, erkek için en-US-AndrewMultilingualNeural, ikinci erkek konuşmacı için pesleştirilmiş tr-TR-AhmetNeural. Diyaloglarda her konuşmacı ayrı bir ses.',
    creditLinguaLibre: 'Ana dili konuşurlarının kayıtları incelendi, kullanılmadı. (Uygulamada Lingua Libre sesi yok.)',
    creditTatoeba: 'Örnek cümlelerin doğrulanması. CC BY 2.0 FR — cümle kimlikleri korunur.',
    creditFrequency: 'OpenSubtitles tabanlı sıklık listesi. MIT.',
    creditOer: 'UT Austin, CC BY-SA 4.0 — B1 aşamasında kullanılacak.',
    creditFsi: 'Kamu malı. Bu sürümde kullanılmıyor.',
  },

  lesson: {
    dayTitle: (day) => `Gün ${day}`,
    noAudioLine: 'Bu satır için ses dosyası yok ve cihazda Türkçe ses bulunamadı.',
    grammarKicker: 'Dil bilgisi',
    listeningKicker: 'Dinleme',
    transcriptKicker: 'Metin',
    blockReview: 'Tekrar',
    blockNewWord: 'Yeni kelime',
    blockDialogue: '🔊 Diyaloğu dinle',
    dialogueHint: 'Birkaç kez dinleyin. Metni sonra göreceksiniz.',
    unitRecap: 'Ünite tekrarı',
    startTest: 'Teste başla',
    shadowing: 'Konuşma · shadowing',
    shadowHint: 'Yüksek sesle tekrar edin, sonra kendinizi değerlendirin.',
    listenLabel: (text) => `Dinle: ${text}`,
    arabic: 'Arapça',
    unitTestDone: 'Ünite testi bitti',
    dayDone: (day) => `Gün ${day} tamam ✓`,
    timeSpent: (mins) => `Süre: ${mins} dakika`,
    seeYouTomorrow: (day) => `Yarın görüşürüz — Gün ${day}.`,
    score: (p) => `Skor: ${p}`,
    readAloud: 'Hepsini sesli okuyun:',
    gradeAgain: 'Yine',
    gradeHard: 'Zor',
    gradeGood: 'İyi',
    gradeEasy: 'Kolay',
    rateGood: 'İyi',
    rateOkay: 'Olur',
    rateAgain: 'Yine',
  },

  exercise: {
    almostSpelling: 'Neredeyse — yazımı kontrol edin',
    youWrote: 'Siz şunu yazdınız: ',
    youWroteItIs: ' — doğrusu ',
    undo: 'Geri al',
    rightBang: 'Doğru!',
    wrong: 'Yanlış',
    theAnswerWas: 'Doğru cevap: ',
    typeHere: 'Yazın…',
    typeWhatYouHear: 'Duyduğunuzu yazın…',
    writeASentence: 'Bir cümle yazın…',
    submit: 'Gönder',
    check: 'Kontrol et',
    saved: 'Kaydedildi',
    youWrote: 'Yazdığınız: ',
    example: 'Örnek: ',
    rateYourself: 'Kendinizi değerlendirin:',
    yourAnswer: 'Cevabınız…',
    whatDoesItMean: (tr) => `“${tr}” ne demek?`,
  },

  check: {
    result: 'Sonuç',
    passed: (mark) => `Geçtiniz — ${mark} gerekiyordu.`,
    needed: (mark) => `${mark} gerekiyordu.`,
    unlockToday: 'Yeni dersi bugün aç',
    unitScore: (unit) => `Ünite ${unit}: `,
    dayScore: (day) => `Gün ${day}: `,
    rollbackTo: (unit, day) => `Ünite ${unit}'e dön (Gün ${day})`,
    resumeAt: (day) => `Gün ${day}'den başla`,
    keepGoing: 'Hayır, olduğu gibi devam',
  },

  gaps: {
    placementHead: 'Yerleştirme testi',
    placementDetail:
      'Bildiklerinizi ölçen kısa bir kontrol; uygulama sizi doğru yerden başlatsın diye.',
    dayHead: (day) => `Gün ${day}`,
    todaysLesson: 'Bugünün dersi.',
    oneDayMissed: 'Bir gün kaçtı — biraz daha uzun bir ısınma, sonra bugünün dersi.',
    comebackHead: 'Geri dönüş',
    comebackDetail: (gap, day) =>
      `${gap} gün ara verdiniz. Son iki dersin ${gap >= 3 ? '6' : '5'} dakikalık tekrarı, sonra Gün ${day} kısaltılmış hâliyle; toplam 20 dakikanın altında kalır.`,
    revisionHead: 'Tekrar günü',
    revisionDetail: (gap, unit) =>
      `${gap} gün ara verdiniz. 15 dakika Ünite ${unit} tekrarı, sonra 10 soruluk kontrol. Sonrasında her hâlükârda yeni derse geçebilirsiniz.`,
    checkpointHead: 'Kontrol testi',
    checkpointDetail: (gap, units) =>
      `${gap} gün ara verdiniz. Bir tekrar oturumu, sonra Ünite ${units.join(' ve ')} üzerine kontrol testi. %60'ın altında geri dönmeyi öneririm, önce puanları göstererek.`,
    replacementHead: 'Yeniden yerleştirme',
    replacementDetail: (gap) =>
      `${gap} gün ara verdiniz. Tamamladığınız her şeyi kapsayan bir test, sonra nereden devam edeceğinizi gerekçesiyle öneririm. Siz onaylamadan hiçbir şey değişmez.`,
    recapLabel: 'Geri dönüş',
    allHeldUp: 'Test edildiğiniz her şey yerindeydi, kaldığınız yerden devam edebilirsiniz.',
    passedUnlock: (p) => `%${p} — güzel. Yeni ders şimdi açık.`,
    failedButOpen: (p, day) =>
      `%${p} — %70'in altında, bu yüzden Gün ${day} tekrar sıraya alındı. Yine de isterseniz yeni derse şimdi başlayabilirsiniz.`,
    studyHead: 'Tekrar',
    studyDetail: (unit) => `Kontrolden önce Ünite ${unit} üzerine birkaç dakika.`,
  },

  blocks: {
    review: 'Tekrar',
    newWords: 'Yeni kelimeler',
    grammar: 'Dil bilgisi',
    listening: 'Dinleme',
    practice: 'Alıştırma',
    speaking: 'Konuşma',
    quiz: 'Küçük sınav',
    recap: 'Tekrar',
    unitTest: 'Ünite testi',
    comeback: 'Geri dönüş',
  },

  audio: {
    noTurkishVoice: 'Cihazda Türkçe ses yok',
    voiceListPending: 'Cihaz sesi (liste henüz yüklenmedi)',
    deviceVoice: (name) => `Cihaz sesi: ${name}`,
  },

  debug: {
    backToRealClock: 'Gerçek saate dön',
    jumpHint: 'Son çalışma gününden ileri atla, gap bandını gör:',
  },
};

export const LANGS = { en: EN, tr: TR };

/**
 * A1 is English (§6). This is deliberately not a user setting yet: the §6 plan
 * is for the switch to follow the level, with a long-press translation, and
 * shipping a half-built toggle would be worse than shipping none.
 */
let active = 'en';

export function setUiLang(lang) {
  active = LANGS[lang] ? lang : 'en';
  rebind();
  // Keep the document in step. With the wrong lang the browser uppercases and
  // hyphenates in the wrong language: CSS text-transform turned the English
  // "Revision day" into a dotted-I "REVİSİON DAY" while the page claimed to be
  // Turkish. Turkish lesson text inside the page carries its own lang="tr".
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = active;
  }
}

export function uiLang() {
  return active;
}

/**
 * The live table. Deep-merged over English so a key the Turkish table has not
 * been given yet shows its English words rather than `undefined`.
 */
export const T = {};

function rebind() {
  for (const key of Object.keys(T)) delete T[key];
  const base = EN;
  const over = LANGS[active] || EN;
  for (const section of Object.keys(base)) {
    T[section] = { ...base[section], ...(over[section] || {}) };
  }
}

rebind();

#!/usr/bin/env python3
"""Generate the Turkish audio for every word, sentence and dialogue line.

    .venv/Scripts/python tools/make_audio.py            # everything missing
    .venv/Scripts/python tools/make_audio.py --day 3    # one day
    .venv/Scripts/python tools/make_audio.py --force    # rebuild
    .venv/Scripts/python tools/make_audio.py --list     # just say what is missing

Uses edge-tts with Microsoft's two Turkish neural voices, as CLAUDE.md section
4 asks: tr-TR-EmelNeural (female) and tr-TR-AhmetNeural (male). Dialogues use
both, so a conversation sounds like two people rather than one machine reading
a script.

Every line is written twice: at natural speed, and at -22% as a `.slow.mp3`
twin. The slow file is real slower speech, not the same file played at 0.75x,
which on iOS smears the consonants exactly where a learner needs them clear.

Setup, once:

    python -m venv .venv
    .venv/Scripts/python -m pip install edge-tts

The file names come from js/audiokey.js. The helpers below MUST stay identical
to it - if they drift, the app asks for files this script never wrote and every
line silently falls back to the device voice.
"""

import argparse
import asyncio
import subprocess
import json
import pathlib
import re
import sys

try:
    import edge_tts
except ImportError:  # pragma: no cover - a setup problem, not a logic one
    sys.exit(
        "edge-tts is not installed.\n"
        "  python -m venv .venv\n"
        "  .venv/Scripts/python -m pip install edge-tts\n"
        "then run this script with .venv/Scripts/python"
    )

sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
AUDIO = ROOT / "audio"

# Mirrors VOICES in js/audiokey.js. Change both or neither.
#
# "m" was tr-TR-AhmetNeural until 2026-12-26. Obada listened to eight
# candidates reading the same three lines from the app and picked Andrew: Ahmet
# read his half of the dialogues like a machine. Andrew is an English-locale
# MULTILINGUAL voice, not a Turkish one - CLAUDE.md section 4 warns that an
# English voice teaches the wrong sounds, and he took that decision knowingly.
# To go back, put tr-TR-AhmetNeural here and run:
#     .venv/Scripts/python tools/make_audio.py --voice m --force
#
# "m2" stays Ahmet, pitched down and slowed a little. It is a second male
# character, not him, and keeping it means two men in a dialogue are now two
# genuinely different voices rather than one voice pitched twice.
VOICES = {
    "f": {"id": "tr-TR-EmelNeural", "pitch": "+0Hz", "rate": "+0%"},
    "m": {"id": "en-US-AndrewMultilingualNeural", "pitch": "+0Hz", "rate": "+0%"},
    "m2": {"id": "tr-TR-AhmetNeural", "pitch": "-14Hz", "rate": "-5%"},
}


def rate_plus(base, extra):
    """Add two percentage strings, e.g. "-5%" and "-22%" -> "-27%"."""
    return "%+d%%" % (int(base.rstrip("%")) + extra)
SLOW_RATE = "-22%"
CONCURRENCY = 4          # Microsoft's endpoint throttles well before this
RETRIES = 3

# --------------------------------------------------------------------------
# These four helpers mirror js/audiokey.js exactly. Change both or neither.
# --------------------------------------------------------------------------

TR_MAP = {
    "ç": "c", "Ç": "c", "ğ": "g", "Ğ": "g", "ı": "i", "I": "i", "İ": "i",
    "i": "i", "ö": "o", "Ö": "o", "ş": "s", "Ş": "s", "ü": "u", "Ü": "u",
    "â": "a", "Â": "a", "î": "i", "û": "u",
}


def slugify(text, max_words=6):
    folded = "".join(TR_MAP.get(ch, ch) for ch in str(text)).lower()
    words = [w for w in re.sub(r"[^a-z0-9]+", " ", folded).strip().split(" ") if w]
    return ("-".join(words[:max_words])[:40]).rstrip("-") or "x"


def fnv1a(text):
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return format(h, "08x")


def canonical(text):
    return re.sub(r"\s+", " ", str(text)).strip()


# Mirrors LETTER_NAMES in js/audiokey.js. A lone consonant is read as its
# Turkish name by a teacher - "g" with a breve is "yumusak ge" - while the
# vowels are their own sound and are left alone.
LETTER_NAMES = {
    "b": "be", "c": "ce", "ç": "çe", "d": "de", "f": "fe", "g": "ge",
    "ğ": "yumuşak ge", "h": "he", "j": "je", "k": "ke", "l": "le",
    "m": "me", "n": "ne", "p": "pe", "r": "re", "s": "se", "ş": "şe",
    "t": "te", "v": "ve", "y": "ye", "z": "ze",
}

# A turn change in real conversation, and a little longer when teaching.
TURN_GAP = 0.40
TURN_GAP_SLOW = 0.65

# A single vocabulary word said in isolation: a teacher says it a touch more
# deliberately than the same word inside a sentence. Sentences keep the
# voice's own pacing, because slowing a whole sentence is what makes TTS
# sound like an announcement rather than a person.
WORD_RATE = -8


def tr_lower_one(ch):
    return ch.replace("İ", "i").replace("I", "ı").lower()


def unhyphenate(text):
    """Syllable hyphens are a reading aid, not a pronunciation.

    A hyphen between two capitalised words joins two words, though, so that
    one becomes a space instead of disappearing.
    """
    text = re.sub(r"([A-ZÇĞİÖŞÜ][^\W\d_]*)-(?=[A-ZÇĞİÖŞÜ])", r"\1 ", text,
                  flags=re.UNICODE)
    return re.sub(r"(?<=[^\W\d_])-(?=[^\W\d_])", "", text, flags=re.UNICODE)


def speech_text(text):
    """What a voice should actually say, or None if the line is notation.

    Mirrors speechText() in js/audiokey.js.
    """
    t = canonical(text)
    if not t:
        return None
    if re.search(r"[؀-ۿ]", t):
        return None
    if "=" in t:
        return None
    letter = LETTER_NAMES.get(tr_lower_one(t))
    if letter:
        return letter
    spoken = re.sub(r"\s+", " ",
                    re.sub(r"\s*(?:→|->|←|<-)\s*", ", ", unhyphenate(t))).strip()
    if not re.search(r"[a-zçğıöşüâîûA-ZÇĞİÖŞÜ]", spoken):
        return None
    return spoken


def exchange_turns(text, voices=None):
    """Split a written exchange into turns. Mirrors exchangeTurns() in JS.

    "- Hos geldiniz! - Hos bulduk." is two people, and one voice reading both
    halves is what makes a lesson sound like a machine.
    """
    t = canonical(text)
    if not t:
        return []
    parts = [x.strip() for x in re.split(r"\s*[—–]\s*", t) if x.strip()]
    if len(parts) < 2:
        spoken = speech_text(t)
        return [] if spoken is None else [
            {"text": spoken, "voice": (voices or ["f"])[0]}]
    order = voices if voices else ["f", "m"]
    turns = []
    for i, part in enumerate(parts):
        spoken = speech_text(part)
        if spoken is not None:
            turns.append({"text": spoken, "voice": order[i % len(order)]})
    return turns


def line_audio(text, voice="f", slow=False):
    t = canonical(text)
    if not t or speech_text(t) is None:
        return None
    v = voice if voice in VOICES else "f"
    name = "%s-%s-%s" % (v, fnv1a("%s|%s" % (v, t)), slugify(t))
    return "audio/line/%s%s.mp3" % (name, ".slow" if slow else "")


def slow_variant(path):
    if not path or not path.endswith(".mp3") or path.endswith(".slow.mp3"):
        return path
    return path[:-4] + ".slow.mp3"


# --------------------------------------------------------------------------
# Walking the content
# --------------------------------------------------------------------------


def lessons(day_filter=None):
    index = json.loads((CONTENT / "index.json").read_text(encoding="utf-8"))
    for entry in index["days"]:
        if day_filter and entry["day"] not in day_filter:
            continue
        yield json.loads((CONTENT / entry["path"]).read_text(encoding="utf-8"))


def jobs_for(lesson):
    """Every (path, text, voice) this lesson needs, natural speed only."""
    out = []

    def add(path, text, voice="f", why="", voices=None, rate_bias=0):
        if not path:
            return
        turns = exchange_turns(text, voices or ([voice] if voice else None))
        if not turns:
            return
        out.append({"path": path, "text": turns[0]["text"], "turns": turns,
                    "voice": turns[0]["voice"], "why": why, "rate_bias": rate_bias})

    for v in lesson.get("vocab", []):
        # Vocabulary keeps the readable path written in the content. A word on
        # its own is said a little more deliberately than one in a sentence.
        add(v["audio"], v["tr"], "f", "word", rate_bias=WORD_RATE)
        example = v.get("example") or {}
        add(line_audio(example.get("tr", "")), example.get("tr", ""), "f", "example",
            voices=example.get("voices"))

    grammar = lesson.get("grammar") or {}
    for ex in grammar.get("examples", []):
        add(line_audio(ex["tr"]), ex["tr"], "f", "grammar example",
            voices=ex.get("voices"))

    dialogue = lesson.get("dialogue") or {}
    for line in dialogue.get("lines", []):
        voice = line.get("voice", "f")
        add(line_audio(line["tr"], voice), line["tr"], voice, "dialogue")

    speak = lesson.get("speak") or {}
    for line in speak.get("lines", []):
        add(line_audio(line["tr"]), line["tr"], "f", "shadowing",
            voices=line.get("voices"))

    review = lesson.get("review") or {}
    for word in review.get("cards", []):
        add(line_audio(word), word, "f", "recap card", rate_bias=WORD_RATE)

    for q in lesson.get("test", []):
        # Listening questions carry their own path, like vocabulary does.
        if q.get("type") == "listen" and q.get("audio"):
            add(q["audio"], q.get("text", ""), "f", "listening test")

    return out


# Everything the app plays is levelled to the same loudness. Without this the
# synthetic lines sit anywhere between -19 and -16 LUFS while the native
# recordings are normalised to -16, so a lesson jumps in volume between a word
# and its example sentence - very noticeable on a phone at low volume.
LUFS = "-16"
TRUE_PEAK = "-1.5"


def run_ffmpeg(args):
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + args,
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError("ffmpeg: " + r.stderr.strip()[:200])


def measure(path):
    """Integrated loudness and true peak of one file, in LUFS and dBTP."""
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(path),
         "-af", "loudnorm=I=%s:TP=%s:print_format=json" % (LUFS, TRUE_PEAK),
         "-f", "null", "-"],
        capture_output=True, text=True)
    m = re.search(r"\{[^{}]*input_i[^{}]*\}", r.stdout + r.stderr, re.S)
    if not m:
        raise RuntimeError("could not measure loudness")
    data = json.loads(m.group(0))
    return float(data["input_i"]), float(data["input_tp"])


def normalise(path):
    """Level one MP3 to exactly LUFS, in place.

    Measure first, then apply a single flat gain. One-pass `loudnorm` is a
    dynamic normaliser: it only approximates its target, and measured across
    the library it left a 3.4 dB spread - audible as a jump between a word and
    its example sentence. A measured gain is exact, and because it is linear it
    does not squash the dynamics of speech the way a compressor would.

    The full gain is applied and a true-peak limiter catches what would clip.
    Capping the gain at the headroom instead (which is what this did until
    2026-12-26) means a file with loud peaks never reaches the target at all:
    Andrew has a wider crest factor than Ahmet, so after the voice change the
    male lines sat between -16.4 and -19.8 LUFS - a 3.4 dB jump between lines,
    which is exactly what section 4's "levelled to -16 LUFS" is there to
    prevent. With the limiter the same files land inside about 1 dB, and it is
    still one encode, so no extra generation loss.
    """
    loudness, _peak = measure(path)
    gain = float(LUFS) - loudness
    limit = 10 ** (float(TRUE_PEAK) / 20.0)      # dBTP -> linear, for alimiter
    tmp = path.with_name(path.name + ".norm.mp3")
    try:
        run_ffmpeg(["-i", str(path),
                    "-af", "volume=%.2fdB,alimiter=level_in=1:level_out=1:"
                           "limit=%.4f:attack=5:release=50:level=disabled"
                           % (gain, limit),
                    "-ac", "1", "-ar", "24000", "-b:a", "64k", "-f", "mp3", str(tmp)])
    except RuntimeError:
        tmp.unlink(missing_ok=True)
        raise
    tmp.replace(path)


def native_paths():
    """Paths now held by native-speaker recordings, which we must not overwrite.

    tools/get_native_audio.py replaces the synthetic word audio with real
    recordings and records each one in audio/credits.json. Regenerating those
    paths would silently throw a human voice away, so they are skipped - even
    under --force. Use get_native_audio.py --revert to hand them back.
    """
    credits = ROOT / "audio" / "credits.json"
    if not credits.exists():
        return set()
    files = json.loads(credits.read_text(encoding="utf-8")).get("files", {})
    out = set()
    for path in files:
        out.add(path)
        if path.endswith(".mp3"):
            out.add(path[:-4] + ".slow.mp3")
    return out


def collect(day_filter=None):
    """All jobs across the content, de-duplicated by output path."""
    seen = {}
    for lesson in lessons(day_filter):
        for job in jobs_for(lesson):
            seen.setdefault(job["path"], job)
    # Every natural file gets a slow twin.
    with_slow = list(seen.values())
    for job in list(seen.values()):
        slow_path = slow_variant(job["path"])
        if slow_path not in seen:
            with_slow.append({**job, "path": slow_path, "slow": True})
    return with_slow


# --------------------------------------------------------------------------
# Synthesis
# --------------------------------------------------------------------------


def speak_kwargs(job, turn):
    """The rate and pitch for one turn of one job."""
    voice = VOICES[turn["voice"]]
    extra = job.get("rate_bias", 0)
    if job.get("slow"):
        extra += int(SLOW_RATE.rstrip("%"))
    kwargs = {"pitch": voice["pitch"]}
    rate = rate_plus(voice["rate"], extra)
    if rate != "+0%":
        kwargs["rate"] = rate
    return voice["id"], kwargs


async def say(text, voice_id, kwargs, dest):
    """One synthesis, with retries. Raises if every attempt fails."""
    last = None
    for attempt in range(RETRIES):
        try:
            await edge_tts.Communicate(text, voice_id, **kwargs).save(str(dest))
            if dest.stat().st_size == 0:
                raise RuntimeError("empty file")
            return
        except Exception as exc:  # noqa: BLE001
            last = exc
            await asyncio.sleep(1.5 * (attempt + 1))
    raise last


def splice(parts, gap, dest):
    """Join turns with a real silence between them, as speakers hand over."""
    silence = dest.with_name(dest.name + ".gap.mp3")
    run_ffmpeg(["-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono",
                "-t", "%.2f" % gap, "-b:a", "64k", "-f", "mp3", str(silence)])
    listing = dest.with_name(dest.name + ".list")
    pieces = []
    for i, part in enumerate(parts):
        if i:
            pieces.append(silence)
        pieces.append(part)
    listing.write_text("".join("file '%s'\n" % x.as_posix() for x in pieces),
                       encoding="utf-8")
    # -f mp3 because `dest` is a .part file: ffmpeg cannot infer a container
    # from an extension it does not know.
    run_ffmpeg(["-f", "concat", "-safe", "0", "-i", str(listing),
                "-c", "copy", "-f", "mp3", str(dest)])
    for x in [silence, listing]:
        x.unlink(missing_ok=True)


async def synth(job, force):
    target = ROOT / job["path"]
    if target.exists() and not force and target.stat().st_size > 0:
        return "skip"
    target.parent.mkdir(parents=True, exist_ok=True)
    turns = job["turns"]
    tmp = target.with_suffix(".part")
    scratch = []
    try:
        if len(turns) == 1:
            voice_id, kwargs = speak_kwargs(job, turns[0])
            await say(turns[0]["text"], voice_id, kwargs, tmp)
        else:
            # Two people: each turn in its own voice, joined by a gap the
            # length of a real hand-over. Synthesising the halves separately
            # is right here - they are separate utterances, so nothing is
            # lost; doing it inside one sentence would flatten its intonation.
            for i, turn in enumerate(turns):
                piece = target.with_suffix(".t%d.mp3" % i)
                scratch.append(piece)
                voice_id, kwargs = speak_kwargs(job, turn)
                await say(turn["text"], voice_id, kwargs, piece)
            gap = TURN_GAP_SLOW if job.get("slow") else TURN_GAP
            await asyncio.to_thread(splice, scratch, gap, tmp)
        # Level it before it becomes the real file, so an interrupted run
        # never leaves an un-normalised file behind looking finished.
        await asyncio.to_thread(normalise, tmp)
        tmp.replace(target)
        return "made"
    except Exception as exc:  # noqa: BLE001 - report and carry on
        print("  FAILED %s: %s" % (job["path"], exc))
        return "fail"
    finally:
        for x in scratch:
            x.unlink(missing_ok=True)
        tmp.unlink(missing_ok=True)


async def run(jobs, force):
    sem = asyncio.Semaphore(CONCURRENCY)
    done = {"made": 0, "skip": 0, "fail": 0}
    total = len(jobs)

    async def one(i, job):
        async with sem:
            result = await synth(job, force)
            done[result] += 1
            if result == "made" and done["made"] % 20 == 0:
                print("  %d/%d" % (done["made"] + done["skip"], total))

    await asyncio.gather(*(one(i, j) for i, j in enumerate(jobs)))
    return done


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--day", type=int, action="append", help="only this day; repeatable")
    ap.add_argument("--force", action="store_true", help="rebuild files that exist")
    ap.add_argument("--voice", action="append", choices=sorted(VOICES),
                    help="only lines spoken by this voice slot; repeatable")
    ap.add_argument("--list", action="store_true", help="say what is missing and stop")
    ap.add_argument("--prune", action="store_true",
                    help="delete recordings the content no longer asks for")
    ap.add_argument("--renormalise", action="store_true",
                    help="level the synthetic files already on disk and stop")
    args = ap.parse_args()

    jobs = collect(set(args.day) if args.day else None)
    if args.voice:
        # A job can be an exchange, so keep it if ANY of its turns is spoken by
        # one of the wanted slots. Used to swap a single voice without
        # resynthesising the other 300-odd files.
        wanted_voices = set(args.voice)
        jobs = [j for j in jobs
                if wanted_voices & {t["voice"] for t in j["turns"]}]
        print("filtered to %d job(s) spoken by %s"
              % (len(jobs), ", ".join(sorted(wanted_voices))))
    missing = [j for j in jobs if not (ROOT / j["path"]).exists()]

    print("%d files wanted, %d missing" % (len(jobs), len(missing)))
    if args.list:
        for job in missing[:40]:
            print("  %-56s %s" % (job["path"], job["text"][:48]))
        if len(missing) > 40:
            print("  ... and %d more" % (len(missing) - 40))
        return

    if args.prune:
        wanted = {str((ROOT / p).resolve()) for p in
                  [j["path"] for j in jobs] + list(native_paths())}
        stale = [f for f in AUDIO.rglob("*.mp3") if str(f.resolve()) not in wanted]
        for f in stale:
            print("  removing %s" % f.relative_to(ROOT).as_posix())
            f.unlink()
        print("pruned %d stale file(s)" % len(stale))

    if args.renormalise:
        held = native_paths()          # already levelled by the fetcher
        todo = [j for j in jobs if j["path"] not in held
                and (ROOT / j["path"]).exists()]
        print("levelling %d synthetic file(s) to %s LUFS ..." % (len(todo), LUFS))
        done = 0
        for j in todo:
            try:
                normalise(ROOT / j["path"])
            except Exception as exc:                      # noqa: BLE001
                print("  ! %s: %s" % (j["path"], exc))
                continue
            done += 1
            if done % 100 == 0:
                print("  %d/%d" % (done, len(todo)), flush=True)
        print("levelled %d of %d" % (done, len(todo)))
        return

    held = native_paths()
    if held:
        before = len(jobs)
        jobs = [j for j in jobs if j["path"] not in held]
        missing = [j for j in missing if j["path"] not in held]
        print("leaving %d native-speaker file(s) alone (audio/credits.json)"
              % (before - len(jobs)))

    todo = jobs if args.force else missing
    if not todo:
        print("nothing to generate")
        return

    done = asyncio.run(run(todo, args.force))
    print("made %(made)d, skipped %(skip)d, failed %(fail)d" % done)
    size = sum(f.stat().st_size for f in AUDIO.rglob("*.mp3"))
    print("audio/ is now %.1f MB over %d files" % (size / 1048576, len(list(AUDIO.rglob("*.mp3")))))
    if done["fail"]:
        sys.exit(1)


if __name__ == "__main__":
    main()

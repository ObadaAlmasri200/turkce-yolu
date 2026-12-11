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

# Mirrors VOICES in js/audiokey.js. "m2" is Ahmet pitched down and slowed a
# little, so a dialogue between two men sounds like two men.
VOICES = {
    "f": {"id": "tr-TR-EmelNeural", "pitch": "+0Hz", "rate": "+0%"},
    "m": {"id": "tr-TR-AhmetNeural", "pitch": "+0Hz", "rate": "+0%"},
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
    spoken = re.sub(r"\s+", " ", re.sub(r"\s*(?:→|->|←|<-)\s*", ", ", t)).strip()
    if not re.search(r"[a-zçğıöşüâîûA-ZÇĞİÖŞÜ]", spoken):
        return None
    return spoken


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

    def add(path, text, voice="f", why=""):
        spoken = speech_text(text)
        if path and spoken:
            out.append({"path": path, "text": spoken, "voice": voice, "why": why})

    for v in lesson.get("vocab", []):
        # Vocabulary keeps the readable path written in the content.
        add(v["audio"], v["tr"], "f", "word")
        example = v.get("example") or {}
        add(line_audio(example.get("tr", "")), example.get("tr", ""), "f", "example")

    grammar = lesson.get("grammar") or {}
    for ex in grammar.get("examples", []):
        add(line_audio(ex["tr"]), ex["tr"], "f", "grammar example")

    dialogue = lesson.get("dialogue") or {}
    for line in dialogue.get("lines", []):
        voice = line.get("voice", "f")
        add(line_audio(line["tr"], voice), line["tr"], voice, "dialogue")

    speak = lesson.get("speak") or {}
    for line in speak.get("lines", []):
        add(line_audio(line["tr"]), line["tr"], "f", "shadowing")

    review = lesson.get("review") or {}
    for word in review.get("cards", []):
        add(line_audio(word), word, "f", "recap card")

    for q in lesson.get("test", []):
        # Listening questions carry their own path, like vocabulary does.
        if q.get("type") == "listen" and q.get("audio"):
            add(q["audio"], q.get("text", ""), "f", "listening test")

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


async def synth(job, force):
    target = ROOT / job["path"]
    if target.exists() and not force and target.stat().st_size > 0:
        return "skip"
    target.parent.mkdir(parents=True, exist_ok=True)
    voice = VOICES[job["voice"]]
    kwargs = {"pitch": voice["pitch"]}
    if job.get("slow"):
        kwargs["rate"] = rate_plus(voice["rate"], int(SLOW_RATE.rstrip("%")))
    elif voice["rate"] != "+0%":
        kwargs["rate"] = voice["rate"]
    last = None
    for attempt in range(RETRIES):
        try:
            tmp = target.with_suffix(".part")
            comm = edge_tts.Communicate(job["text"], voice["id"], **kwargs)
            await comm.save(str(tmp))
            if tmp.stat().st_size == 0:
                raise RuntimeError("empty file")
            tmp.replace(target)
            return "made"
        except Exception as exc:  # noqa: BLE001 - report and carry on
            last = exc
            await asyncio.sleep(1.5 * (attempt + 1))
    print("  FAILED %s: %s" % (job["path"], last))
    return "fail"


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
    ap.add_argument("--list", action="store_true", help="say what is missing and stop")
    ap.add_argument("--prune", action="store_true",
                    help="delete recordings the content no longer asks for")
    args = ap.parse_args()

    jobs = collect(set(args.day) if args.day else None)
    missing = [j for j in jobs if not (ROOT / j["path"]).exists()]

    print("%d files wanted, %d missing" % (len(jobs), len(missing)))
    if args.list:
        for job in missing[:40]:
            print("  %-56s %s" % (job["path"], job["text"][:48]))
        if len(missing) > 40:
            print("  ... and %d more" % (len(missing) - 40))
        return

    if args.prune:
        wanted = {str((ROOT / j["path"]).resolve()) for j in jobs}
        stale = [f for f in AUDIO.rglob("*.mp3") if str(f.resolve()) not in wanted]
        for f in stale:
            print("  removing %s" % f.relative_to(ROOT).as_posix())
            f.unlink()
        print("pruned %d stale file(s)" % len(stale))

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

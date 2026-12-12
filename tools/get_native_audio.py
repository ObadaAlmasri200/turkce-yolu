#!/usr/bin/env python3
"""Replace the synthetic word audio with real native-speaker recordings.

    python tools/get_native_audio.py --list      # what would change
    python tools/get_native_audio.py             # fetch, convert, credit
    python tools/get_native_audio.py --refresh   # re-query Lingua Libre first
    python tools/get_native_audio.py --revert    # drop them, back to TTS

CLAUDE.md section 4 ranks native recordings above TTS for single words, and
Lingua Libre publishes thousands of Turkish ones under free licences. This
fetches the ones that match the vocabulary, converts them to the same MP3
shape the rest of the audio uses, and records the attribution each licence
requires.

What it will NOT do:
  * touch anything but single vocabulary words - sentences and dialogue stay
    synthetic, because Lingua Libre records words, not sentences;
  * accept a file whose licence is not free. Every file's licence is read from
    Commons and checked; anything else is skipped and reported.

Needs ffmpeg on PATH. No Python dependencies beyond the standard library.
"""

import argparse
import json
import pathlib
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.error
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".cache"
INDEX = CACHE / "lingualibre-tur.json"
CREDITS = ROOT / "audio" / "credits.json"
CONTENT = ROOT / "content"

UA = "TurkishLearningApp/0.1 (static PWA; educational use)"
SPARQL = "https://lingualibre.org/bigdata/namespace/wdq/sparql"
COMMONS = "https://commons.wikimedia.org/w/api.php"
LL_TURKISH = "Q297"

# Only these. Anything else is skipped and listed at the end. Commons is not
# consistent about how it spells a licence id, so each entry lists the spellings
# seen in the wild rather than guessing a pattern.
FREE = {
    "https://creativecommons.org/licenses/by-sa/4.0/": (
        "cc-by-sa-4.0", "cc by-sa 4.0", "cc-by-sa-4.0+"),
    "https://creativecommons.org/licenses/by-sa/3.0/": (
        "cc-by-sa-3.0", "cc by-sa 3.0"),
    "https://creativecommons.org/licenses/by/4.0/": ("cc-by-4.0", "cc by 4.0"),
    "https://creativecommons.org/licenses/by/3.0/": ("cc-by-3.0", "cc by 3.0"),
    "https://creativecommons.org/publicdomain/zero/1.0/": (
        "cc-zero", "cc0", "cc0-1.0", "cc 0"),
    "https://en.wikipedia.org/wiki/Public_domain": ("pd", "public domain", "pd-self"),
}
LICENCE_URL = {spelling: url for url, spellings in FREE.items() for spelling in spellings}


def licence_url(value):
    """The canonical licence URL for a Commons licence id, or None if not free."""
    return LICENCE_URL.get((value or "").strip().lower().replace("_", "-"))

SLOW_TEMPO = 0.78          # matches the -22% the synthetic slow files use
CHANGES = ("converted from the original WAV/OGG to mono 44.1 kHz MP3, "
           "loudness-normalised to -16 LUFS and silence-trimmed; the .slow.mp3 "
           "twin is additionally time-stretched to 78% speed")


_last_request = [0.0]
_gap = [3.0]           # current spacing between requests; grows when throttled
MIN_GAP = 3.0
MAX_GAP = 30.0
MIN_RETRY = 15.0       # never retry a 429 sooner than this, whatever it says
MAX_WAIT = 1200        # but do honour a long Retry-After, up to 20 minutes
MAX_TRIES = 4


def get(url, timeout=90):
    """Fetch a URL as a well-behaved client, slowing down when told to.

    Commons is donated infrastructure and throttles anything that behaves like
    a scraper. Two rules keep this on the right side of that:

    1. A 429 permanently widens the gap between every later request, so the
       whole run adapts downwards instead of repeatedly colliding with the
       limit at the same rate.
    2. A `Retry-After` is honoured, but never read as less than MIN_RETRY.
       Wikimedia sometimes answers "1", and retrying a second later is how a
       polite client turns into a hammering one - that loop is what earned the
       ten-minute block the first time round.
    """
    for attempt in range(MAX_TRIES):
        pause = _gap[0] - (time.monotonic() - _last_request[0])
        if pause > 0:
            time.sleep(pause)
        _last_request[0] = time.monotonic()
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 503) or attempt == MAX_TRIES - 1:
                raise
            _gap[0] = min(_gap[0] * 1.6, MAX_GAP)
            asked = exc.headers.get("Retry-After")
            asked = float(asked) if asked and asked.isdigit() else 0.0
            wait = min(max(asked, MIN_RETRY, _gap[0]), MAX_WAIT)
            print("    HTTP %d - waiting %.0fs, spacing now %.0fs"
                  % (exc.code, wait, _gap[0]), flush=True)
            time.sleep(wait)
    raise RuntimeError("unreachable")


# ---------------------------------------------------------------- the index

def refresh_index():
    """Re-query Lingua Libre for every Turkish recording."""
    query = """
SELECT ?record ?word ?file WHERE {
  ?record prop:P4 entity:%s ;
          prop:P7 ?word ;
          prop:P3 ?file .
}
""" % LL_TURKISH
    url = SPARQL + "?query=" + urllib.parse.quote(query) + "&format=json"
    print("querying Lingua Libre ...")
    rows = json.loads(get(url, timeout=300))["results"]["bindings"]
    index = {}
    for r in rows:
        word = r["word"]["value"].strip()
        file_url = r["file"]["value"]
        name = urllib.parse.unquote(file_url.rsplit("/", 1)[-1])
        m = re.match(r"LL-(Q\d+) \((\w+)\)-([^-]+)-(.+)\.(wav|ogg|flac|mp3)$", name)
        index.setdefault(word, []).append({
            "url": file_url,
            "file": name,
            "speaker": m.group(3) if m else "?",
            "record": r["record"]["value"].rsplit("/", 1)[-1],
        })
    CACHE.mkdir(parents=True, exist_ok=True)
    INDEX.write_text(json.dumps(index, ensure_ascii=False), encoding="utf-8", newline="\n")
    print("  %d recordings, %d distinct words" % (len(rows), len(index)))
    return index


def load_index():
    if not INDEX.exists():
        return refresh_index()
    return json.loads(INDEX.read_text(encoding="utf-8"))


# ------------------------------------------------------------- our wordlist

def tr_lower(s):
    return s.replace("İ", "i").replace("I", "ı").lower()


def vocabulary():
    """Every vocabulary entry in the content, with the path its audio lives at."""
    idx = json.loads((CONTENT / "index.json").read_text(encoding="utf-8"))
    out = []
    for entry in idx["days"]:
        lesson = json.loads((CONTENT / entry["path"]).read_text(encoding="utf-8"))
        for v in lesson.get("vocab", []):
            out.append({"word": v["tr"], "path": v["audio"], "day": lesson["day"]})
    return out


def pick(recordings, speaker_rank):
    """One recording per word: the best-established speaker, deterministically."""
    return sorted(recordings, key=lambda r: (-speaker_rank.get(r["speaker"], 0), r["file"]))[0]


def match(index):
    by_lower = {}
    for word, recs in index.items():
        by_lower.setdefault(tr_lower(word), []).extend(recs)

    rank = {}
    for recs in index.values():
        for r in recs:
            rank[r["speaker"]] = rank.get(r["speaker"], 0) + 1

    hits, misses = [], []
    for item in vocabulary():
        recs = by_lower.get(tr_lower(item["word"]))
        if recs:
            hits.append({**item, **pick(recs, rank)})
        else:
            misses.append(item["word"])
    return hits, misses


# ------------------------------------------------------------------ commons

def commons_metadata(filenames):
    """Licence, author and download URL for each file, 50 at a time."""
    meta = {}
    for i in range(0, len(filenames), 50):
        batch = filenames[i:i + 50]
        titles = "|".join("File:" + t for t in batch)
        url = (COMMONS + "?action=query&format=json&prop=imageinfo"
               "&iiprop=url%7Cuser%7Cextmetadata&titles=" +
               urllib.parse.quote(titles, safe="|:"))
        data = json.loads(get(url))
        for page in data.get("query", {}).get("pages", {}).values():
            title = page["title"].split(":", 1)[-1]
            info = (page.get("imageinfo") or [{}])[0]
            em = info.get("extmetadata", {})
            meta[title] = {
                "url": info.get("url"),
                "page": info.get("descriptionurl"),
                "uploader": info.get("user"),
                "license": (em.get("License", {}).get("value") or "").lower(),
                "licenseName": em.get("LicenseShortName", {}).get("value"),
                "artist": strip_html(em.get("Artist", {}).get("value", "")),
            }
    return meta


def strip_html(value):
    text = re.sub(r"<[^>]+>", " ", value or "")
    return re.sub(r"\s+", " ", text).strip()


# ---------------------------------------------------------------- converting

def ffmpeg(args):
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + args,
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:300])


# Trim the room silence around the word, but gently. Turkish is full of quiet
# fricatives - the /h/ of "harf", the /f/ that ends it, /s/, /ş/ - and an
# aggressive gate treats them as silence and cuts them off, which is the one
# thing a pronunciation recording must never lose. -60 dB is below any speech
# sound, and 0.12 s of the original silence is kept on each side.
TRIM = ("silenceremove=start_periods=1:start_silence=0.12:start_threshold=-60dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_silence=0.12:start_threshold=-60dB,"
        "areverse")
NORM = "loudnorm=I=-16:TP=-1.5:LRA=11"
MIN_KEPT = 0.70        # a trim may not remove more than 30% of the recording


def duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "format=duration", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def convert(src, dest, slow=False):
    """Convert one recording, and refuse to ship one the trim has mangled."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    tempo = ["atempo=%s" % SLOW_TEMPO] if slow else []
    encode = ["-ac", "1", "-ar", "44100", "-b:a", "64k"]

    ffmpeg(["-i", str(src), "-af", ",".join([TRIM] + tempo + [NORM])] +
           encode + [str(dest)])

    # The guard: if trimming took more than MIN_KEPT of the word away, it ate
    # speech, not silence. Redo it without trimming at all - a little leading
    # silence is a far smaller problem than a missing consonant.
    expected = duration(src) / (SLOW_TEMPO if slow else 1)
    got = duration(dest)
    if expected > 0 and got < expected * MIN_KEPT:
        ffmpeg(["-i", str(src), "-af", ",".join(tempo + [NORM])] +
               encode + [str(dest)])
        return "untrimmed"
    return "trimmed"


def slow_path(path):
    return path[:-4] + ".slow.mp3" if path.endswith(".mp3") else path


# -------------------------------------------------------------------- main

def do_revert():
    if not CREDITS.exists():
        print("no credits file - nothing to revert")
        return
    credits = json.loads(CREDITS.read_text(encoding="utf-8"))
    n = 0
    for path in credits.get("files", {}):
        for p in (path, slow_path(path)):
            f = ROOT / p
            if f.exists():
                f.unlink()
                n += 1
    CREDITS.unlink()
    print("removed %d native file(s) and the credits file" % n)
    print("run tools/make_audio.py to put the synthetic versions back")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--refresh", action="store_true", help="re-query Lingua Libre")
    ap.add_argument("--list", action="store_true", help="report and stop")
    ap.add_argument("--revert", action="store_true", help="delete them and go back to TTS")
    ap.add_argument("--force", action="store_true", help="re-fetch files already present")
    args = ap.parse_args()

    if args.revert:
        return do_revert()

    index = refresh_index() if args.refresh else load_index()
    hits, misses = match(index)

    speakers = {}
    for h in hits:
        speakers[h["speaker"]] = speakers.get(h["speaker"], 0) + 1

    print("%d of %d words have a native recording" % (len(hits), len(hits) + len(misses)))
    print("speakers: " + ", ".join("%s (%d)" % (k, v) for k, v in
                                   sorted(speakers.items(), key=lambda kv: -kv[1])))
    if misses:
        print("staying synthetic: " + ", ".join(misses))

    if args.list:
        for h in hits[:25]:
            print("  %-12s %s" % (h["word"], h["file"]))
        if len(hits) > 25:
            print("  ... and %d more" % (len(hits) - 25))
        return

    print("\nreading licences from Commons ...")
    meta = commons_metadata([h["file"] for h in hits])

    # Merge, never replace: a run interrupted by a cooldown must not throw
    # away the attribution for files it already fetched.
    credits = {
        "generated": time.strftime("%Y-%m-%d"),
        "source": "Lingua Libre (lingualibre.org), via Wikimedia Commons",
        "note": ("Native-speaker word recordings. Each file keeps the licence of "
                 "the original; adaptations are offered under the same licence. "
                 "Sentences and dialogue are synthetic - see tools/make_audio.py."),
        "changes": CHANGES,
        "files": dict(existing_credits()),
    }

    made = skipped = refused = failed = 0
    problems = []
    untrimmed = []
    tmp = CACHE / "download"
    tmp.mkdir(parents=True, exist_ok=True)

    for h in hits:
        m = meta.get(h["file"])
        if not m or not m.get("url"):
            problems.append("%s: no Commons metadata" % h["file"])
            refused += 1
            continue
        lic_url = licence_url(m["license"])
        if not lic_url:
            problems.append("%s: licence %r not accepted" % (h["file"], m["licenseName"]))
            refused += 1
            continue

        dest = ROOT / h["path"]
        slow = ROOT / slow_path(h["path"])
        done = dest.exists() and slow.exists() and h["path"] in existing_credits()
        if done and not args.force:
            skipped += 1
            continue

        raw = tmp / h["file"]
        try:
            if not raw.exists() or args.force:
                raw.write_bytes(get(m["url"], timeout=120))
            how = convert(raw, dest, slow=False)
            convert(raw, ROOT / slow_path(h["path"]), slow=True)
            if how == "untrimmed":
                untrimmed.append(h["word"])
        except Exception as exc:                      # noqa: BLE001
            problems.append("%s: %s" % (h["file"], exc))
            failed += 1
            continue

        credits["files"][h["path"]] = {
            "word": h["word"],
            "speaker": h["speaker"],
            "title": h["file"],
            "page": m["page"],
            "uploader": m["uploader"],
            "license": m["licenseName"],
            "licenseId": m["license"],
            "licenseUrl": lic_url,
            "source": "Lingua Libre",
        }
        made += 1
        if made % 10 == 0:
            print("  %d/%d" % (made + skipped, len(hits)), flush=True)

    CREDITS.parent.mkdir(parents=True, exist_ok=True)
    CREDITS.write_text(json.dumps(credits, ensure_ascii=False, indent=2) + "\n",
                       encoding="utf-8", newline="\n")

    print("\nmade %d, kept %d, refused %d, failed %d" % (made, skipped, refused, failed))
    for p in problems[:20]:
        print("  ! " + p)
    if len(problems) > 20:
        print("  ... and %d more" % (len(problems) - 20))
    by_licence = {}
    for f in credits["files"].values():
        by_licence[f["license"]] = by_licence.get(f["license"], 0) + 1
    print("licences: " + ", ".join("%s x%d" % (k, v) for k, v in sorted(by_licence.items())))
    print("credits written to audio/credits.json")


_existing = None


def existing_credits():
    global _existing
    if _existing is None:
        _existing = {}
        if CREDITS.exists():
            _existing = json.loads(CREDITS.read_text(encoding="utf-8")).get("files", {})
    return _existing


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Write sw-manifest.js: what the service worker caches, and the build id.

    python tools/make_cache_manifest.py            # write it
    python tools/make_cache_manifest.py --check    # fail if it is out of date

There is no build step in this project (CLAUDE.md section 4), so the service
worker cannot discover its own asset list at runtime without guessing. This
generates that list instead, as a plain classic script the worker pulls in with
importScripts.

Two things matter about the output:

* **The build id is a hash of every file's bytes.** A service worker is only
  reinstalled when its script - or a script it imports - changes byte for byte.
  Hashing the content means a changed lesson or a regenerated MP3 produces a
  new build id, the worker updates, and the old cache is dropped. A hand-bumped
  version number would eventually be forgotten and Obada would be stuck on a
  stale app with no way to tell.
* **Assets are grouped by lesson day**, so the app can cache one day at a time.
  The audio alone is ~19 MB; precaching all of it on first load would mean a
  long wait on a phone, possibly on cellular data, before anything worked.
"""

import argparse
import hashlib
import json
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "sw-manifest.js"
CONTENT = ROOT / "content"

# The app shell: everything needed to start, show a screen and say something
# useful, even with no network at all. Small on purpose.
SHELL_GLOBS = [
    "index.html",
    "manifest.webmanifest",
    "css/*.css",
    "js/*.js",
    "js/**/*.js",
    "icons/*.png",
]


def shell_files():
    seen = {}
    for pattern in SHELL_GLOBS:
        for path in sorted(ROOT.glob(pattern)):
            if path.is_file():
                seen[path.relative_to(ROOT).as_posix()] = path
    return seen


def day_assets():
    """Per-day content and audio, in lesson order."""
    index = json.loads((CONTENT / "index.json").read_text(encoding="utf-8"))
    out = []
    for entry in index["days"]:
        lesson_path = CONTENT / entry["path"]
        lesson = json.loads(lesson_path.read_text(encoding="utf-8"))
        files = ["content/" + entry["path"]]
        for path in audio_of(lesson):
            if (ROOT / path).exists():
                files.append(path)
        out.append({"day": lesson["day"], "unit": lesson["unit"], "files": files})
    return out


def audio_of(lesson):
    """Every audio path a lesson will ask for, natural and slow."""
    import make_audio  # same folder; shares the path helpers with the app

    paths = []
    for job in make_audio.jobs_for(lesson):
        paths.append(job["path"])
        paths.append(make_audio.slow_variant(job["path"]))
    # Stable order, no duplicates.
    return sorted(dict.fromkeys(paths))


def size_of(paths):
    return sum((ROOT / p).stat().st_size for p in paths if (ROOT / p).exists())


# .gitattributes declares `* text=auto eol=lf`, so the repository - and so
# GitHub Pages - always serves text with LF endings. On Windows core.autocrlf
# hands you CRLF in the working copy, and hashing that gives a manifest that
# describes bytes nobody will ever download. Caught 2026-12-26: four files
# edited here disagreed with the live site for exactly this reason. Hashing the
# served form instead makes the manifest true on any machine, whatever the
# checkout did. The binary list mirrors .gitattributes.
BINARY_SUFFIXES = {".mp3", ".png", ".jpg", ".jpeg", ".ico", ".woff2", ".webp"}


def served_bytes(path):
    """The bytes a browser will receive for this file."""
    raw = path.read_bytes()
    if path.suffix.lower() in BINARY_SUFFIXES:
        return raw
    return raw.replace(b"\r\n", b"\n")


def build_id(paths):
    """A hash over the bytes of every file the worker will serve."""
    digest = hashlib.sha256()
    for path in sorted(paths):
        full = ROOT / path
        if not full.exists():
            continue
        digest.update(path.encode("utf-8"))
        digest.update(served_bytes(full))
    return digest.hexdigest()[:12]


def app_version():
    """Read APP_VERSION from js/state.js, so the two can never disagree."""
    text = (ROOT / "js" / "state.js").read_text(encoding="utf-8")
    m = re.search(r"APP_VERSION\s*=\s*'([^']+)'", text)
    if not m:
        raise SystemExit("could not find APP_VERSION in js/state.js")
    return m.group(1)


def render():
    shell = shell_files()
    # The worker is never cached by itself, and the manifest arrives through
    # importScripts, so neither belongs in the list.
    shell_paths = [p for p in shell if p not in ("sw.js", "sw-manifest.js")]
    days = day_assets()
    everything = list(shell_paths) + ["content/index.json"]
    for d in days:
        everything += d["files"]

    # A hash per file, so a new build can keep the audio the phone already has
    # and refetch only what actually changed. Without this, every code change
    # would throw away a 17 MB download.
    hashes = {}
    for rel in everything:
        full = ROOT / rel
        if full.exists():
            hashes[rel] = hashlib.sha256(served_bytes(full)).hexdigest()[:10]

    manifest = {
        "build": build_id(everything),
        "version": app_version(),
        "shell": ["./"] + shell_paths + ["content/index.json"],
        "days": days,
        "hashes": hashes,
        "bytes": {
            "shell": size_of(shell_paths) + size_of(["content/index.json"]),
            "days": {str(d["day"]): size_of(d["files"]) for d in days},
            "total": size_of(everything),
        },
    }
    body = json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=False)
    header = (
        "/* GENERATED by tools/make_cache_manifest.py - do not edit.\n"
        " *\n"
        " * sw.js pulls this in with importScripts. The browser compares imported\n"
        " * scripts byte for byte when it checks for a service-worker update, so a\n"
        " * change here is what makes a new version reach the phone.\n"
        " */\n"
    )
    return header + "self.CACHE_MANIFEST = " + body + ";\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true",
                    help="exit 1 if sw-manifest.js is out of date")
    args = ap.parse_args()

    sys.path.insert(0, str(ROOT / "tools"))
    text = render()

    if args.check:
        current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if current != text:
            print("sw-manifest.js is out of date - run tools/make_cache_manifest.py")
            return 1
        print("sw-manifest.js is up to date")
        return 0

    OUT.write_text(text, encoding="utf-8", newline="\n")
    data = json.loads(text.split("self.CACHE_MANIFEST = ", 1)[1].rstrip(";\n"))
    mb = lambda n: "%.1f MB" % (n / 1048576)      # noqa: E731
    print("wrote sw-manifest.js")
    print("  build   %s  (app %s)" % (data["build"], data["version"]))
    print("  shell   %d files, %s" % (len(data["shell"]), mb(data["bytes"]["shell"])))
    print("  lessons %d days, %s in all" % (len(data["days"]), mb(data["bytes"]["total"])))
    return 0


if __name__ == "__main__":
    sys.exit(main())

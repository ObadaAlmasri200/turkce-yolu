#!/usr/bin/env python3
"""Build everything the app needs after content changes, in the right order.

    .venv/Scripts/python tools/release.py           # build it all
    .venv/Scripts/python tools/release.py --check   # is anything out of date?
    .venv/Scripts/python tools/release.py --skip-tests

Adding a unit should be writing JSON, not writing code. The steps below have
to happen in this order and all of them have to happen; forgetting one is how
a finished unit ends up invisible to the app, or silently missing its audio:

  1. content/index.json   so the app can see the new days      (make_index.py)
  2. audio                so every line has a recording        (make_audio.py)
  3. sw-manifest.js       so the service worker caches them    (make_cache_manifest.py)
  4. npm test             so nothing was broken on the way

Then commit and push: GitHub Pages serves the repository, and the app shows
its "Update available" banner on the next visit. See docs/DEPLOY.md.

About step 2: make_audio.py exits 0 even when some lines failed, because the
speech service drops connections at random under load. That has bitten this
project twice, so this script reads the printed summary instead of the exit
code, and retries the gaps rather than leaving the app with silent lines.
"""
import argparse
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PY_EXE = sys.executable
AUDIO_TRIES = 3


def run(label, args, capture=True):
    print("\n=== %s ===" % label, flush=True)
    proc = subprocess.run(args, cwd=ROOT, text=True, encoding="utf-8", errors="replace",
                          stdout=subprocess.PIPE if capture else None,
                          stderr=subprocess.STDOUT if capture else None)
    if capture and proc.stdout:
        tail = proc.stdout.strip().split("\n")
        for line in tail[-12:]:
            print("  " + line)
    return proc


def tool(name, *extra):
    return [PY_EXE, "-X", "utf8", "-u", str(ROOT / "tools" / name), *extra]


def build_audio():
    """Run make_audio until nothing is missing, or give up and say so."""
    for attempt in range(1, AUDIO_TRIES + 1):
        proc = run("audio (attempt %d of %d)" % (attempt, AUDIO_TRIES), tool("make_audio.py"))
        out = proc.stdout or ""
        if proc.returncode != 0:
            return False, "make_audio.py exited %d" % proc.returncode
        if re.search(r"\b0 missing\b", out):
            return True, "every line already had a recording"
        m = re.search(r"made (\d+), skipped (\d+), failed (\d+)", out)
        if not m:
            return False, "could not read make_audio.py's summary line"
        made, _skipped, failed = (int(g) for g in m.groups())
        if failed == 0:
            return True, "made %d recording(s)" % made
        print("  %d file(s) failed - these are usually transient; retrying" % failed)
    return False, ("%d recording(s) still missing after %d attempts; the app would "
                   "fall back to the device voice on those lines" % (failed, AUDIO_TRIES))


def check():
    problems = []
    idx = run("index", tool("make_index.py", "--check"))
    if idx.returncode != 0:
        problems.append("content/index.json is stale - run tools/make_index.py")
    aud = run("audio", tool("make_audio.py", "--list"))
    missing = re.search(r"(\d+) files wanted, (\d+) missing", aud.stdout or "")
    if missing and int(missing.group(2)):
        problems.append("%s recording(s) missing - run tools/make_audio.py" % missing.group(2))
    man = run("manifest", tool("make_cache_manifest.py", "--check"))
    if man.returncode != 0:
        problems.append("sw-manifest.js is stale - run tools/make_cache_manifest.py")
    print()
    if problems:
        print("OUT OF DATE:")
        for p in problems:
            print("  - " + p)
        print("\n  or just: %s tools/release.py" % pathlib.Path(PY_EXE).name)
        return 1
    print("Everything is current. Nothing to rebuild.")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="report staleness, change nothing")
    ap.add_argument("--skip-tests", action="store_true", help="skip npm test")
    args = ap.parse_args()

    if args.check:
        return check()

    if run("index", tool("make_index.py")).returncode != 0:
        return fail("the index could not be built")

    ok, how = build_audio()
    print("  audio: %s" % how)
    if not ok:
        return fail("audio is incomplete - fix this before publishing")

    if run("manifest", tool("make_cache_manifest.py")).returncode != 0:
        return fail("the cache manifest could not be built")

    if not args.skip_tests:
        npm = "npm.cmd" if sys.platform == "win32" else "npm"
        tests = run("tests", [npm, "test"])
        if tests.returncode != 0:
            return fail("tests failed - do not publish this")

    print("""
=== ready ===
  Everything is built and the tests pass.

  To publish, from the project root:
      git add -A
      git commit -m "<what changed>"
      git push

  GitHub Pages serves the repository directly, so the push IS the release.
  On your phone the app shows "Update available, tap to reload" next time it
  is opened; only the files whose contents changed are downloaded again.
""")
    return 0


def fail(why):
    print("\n=== stopped ===\n  %s" % why)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

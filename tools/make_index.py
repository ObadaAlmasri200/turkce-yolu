#!/usr/bin/env python3
"""Rebuild content/index.json from the lesson files and CURRICULUM.md.

    .venv/Scripts/python tools/make_index.py            # write it
    .venv/Scripts/python tools/make_index.py --check    # say what would change

The app finds its lessons through content/index.json. That file used to be
edited by hand, which meant a new unit needed a code change as well as its
content - the one step easiest to forget, and the one that makes a finished
unit invisible to the app. Nothing here is invented: the unit titles and day
ranges come from docs/CURRICULUM.md, and which days actually exist comes from
the files on disk. Write the day files, run this, and the app can see them.
"""
import argparse
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CURRICULUM = ROOT / "docs" / "CURRICULUM.md"
INDEX = ROOT / "content" / "index.json"

LEVEL_HEAD = re.compile(r"^##\s*\d+\.\s*(A1|A2|B1)\s*—", re.I)
UNIT_HEAD = re.compile(
    r"^###\s*Unit\s*(\d+)\s*—\s*(.+?)\s*·\s*Days\s*(\d+)\s*[–—-]\s*(\d+)\s*$", re.I)
MAARIF = re.compile(r"^`(.+)`\s*$")


def read_curriculum():
    """-> [{unit, level, title, maarif, firstDay, lastDay}], in file order."""
    if not CURRICULUM.exists():
        sys.exit("missing %s - the unit titles come from there" % CURRICULUM)
    units, level = [], None
    lines = CURRICULUM.read_text(encoding="utf-8").split("\n")
    for i, line in enumerate(lines):
        head = LEVEL_HEAD.match(line)
        if head:
            level = head.group(1).lower()
            continue
        m = UNIT_HEAD.match(line)
        if not m:
            continue
        if level is None:
            sys.exit("Unit %s appears before any level heading" % m.group(1))
        maarif = ""
        for ahead in lines[i + 1:i + 4]:          # the backticked line follows
            got = MAARIF.match(ahead.strip())
            if got:
                maarif = got.group(1)
                break
        units.append({
            "unit": int(m.group(1)), "level": level, "title": m.group(2).strip(),
            "maarif": maarif, "firstDay": int(m.group(3)), "lastDay": int(m.group(4)),
        })
    if not units:
        sys.exit("found no '### Unit N — Title · Days A-B' headings in CURRICULUM.md")
    return units


def read_days():
    """-> {day: {path, title, kind}} for every lesson file on disk."""
    days = {}
    for path in sorted((ROOT / "content").rglob("day-*.json")):
        rel = path.relative_to(ROOT / "content").as_posix()
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            sys.exit("%s is not valid JSON: %s" % (rel, exc))
        for key in ("day", "title"):
            if key not in data:
                sys.exit("%s has no %r" % (rel, key))
        # Days 1-5 were written before `kind` existed and leave it out. The
        # hand-made index called them lessons, so that is the default here too:
        # inferring it costs nothing and editing five finished lessons to say
        # what is already assumed would be a worse trade.
        kind = data.get("kind", "lesson")
        day = data["day"]
        if day in days:
            sys.exit("day %d is in two files: %s and %s" % (day, days[day]["path"], rel))
        days[day] = {"day": day, "path": rel, "title": data["title"], "kind": kind}
    return days


def build():
    units = read_curriculum()
    days = read_days()
    written = sorted(days)

    levels = []
    for lid in ("a1", "a2", "b1"):
        mine = [u for u in units if u["level"] == lid]
        if not mine:
            continue
        levels.append({
            "id": lid, "label": lid.upper(),
            "firstDay": min(u["firstDay"] for u in mine),
            "lastDay": max(u["lastDay"] for u in mine),
            "units": len(mine),
        })

    # Only units that actually have lesson files are listed, as before: the app
    # uses this list to know what it can open, not what is planned.
    unit_rows = []
    for u in units:
        here = [d for d in written if u["firstDay"] <= d <= u["lastDay"]]
        if not here:
            continue
        unit_rows.append({
            "unit": u["unit"], "level": u["level"], "title": u["title"],
            "maarif": u["maarif"], "firstDay": u["firstDay"], "lastDay": u["lastDay"],
            "written": len(here) == (u["lastDay"] - u["firstDay"] + 1),
        })

    total = max((u["lastDay"] for u in units), default=0)
    last_written = max(written, default=0)
    whole = [u for u in unit_rows if u["written"]]
    note = ("Only %s %s written so far. Days %d+ load as 'not written yet'."
            % (("A1 Units 1-%d" % whole[-1]["unit"]) if whole else "nothing",
               "are" if whole else "is", last_written + 1))

    return {
        "schema": 1,
        "generatedFor": "docs/CURRICULUM.md v2",
        "totalDays": total,
        "available": {"firstDay": min(written, default=0), "lastDay": last_written},
        "note": note,
        "levels": levels,
        "units": unit_rows,
        "days": [days[d] for d in written],
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true",
                    help="report what would change and exit 1 if anything would")
    args = ap.parse_args()

    fresh = build()
    text = json.dumps(fresh, ensure_ascii=False, indent=2) + "\n"
    old = INDEX.read_text(encoding="utf-8") if INDEX.exists() else ""

    if args.check:
        if text == old:
            print("content/index.json is up to date (%d days, %d units)"
                  % (len(fresh["days"]), len(fresh["units"])))
            return 0
        was = json.loads(old) if old else {"days": [], "units": []}
        new_days = {d["day"] for d in fresh["days"]} - {d["day"] for d in was.get("days", [])}
        gone = {d["day"] for d in was.get("days", [])} - {d["day"] for d in fresh["days"]}
        print("content/index.json is STALE.")
        if new_days:
            print("  days to add    : %s" % ", ".join(str(d) for d in sorted(new_days)))
        if gone:
            print("  days to remove : %s" % ", ".join(str(d) for d in sorted(gone)))
        if not new_days and not gone:
            print("  same days, but some titles or wording differ")
        print("  run: .venv/Scripts/python tools/make_index.py")
        return 1

    INDEX.write_text(text, encoding="utf-8")
    print("wrote content/index.json")
    print("  days  %d (%d-%d of %d)" % (len(fresh["days"]), fresh["available"]["firstDay"],
                                        fresh["available"]["lastDay"], fresh["totalDays"]))
    print("  units %d listed, %d complete"
          % (len(fresh["units"]), sum(1 for u in fresh["units"] if u["written"])))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""Fill in `freqRank` on every vocab item from the OpenSubtitles frequency list.

Run from the project root, after downloading the list:

    curl -o tools/tr_50k.txt \
      https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/tr/tr_50k.txt
    python tools/add_freq_rank.py

The list is MIT-licensed (hermitdave/FrequencyWords); see docs/RESEARCH.md
section 2.5. Words absent from the top 50,000 get freqRank: null, which is a
signal to check whether the curriculum really needs them.
"""
import io
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LIST = ROOT / "tools" / "tr_50k.txt"

sys.stdout.reconfigure(encoding="utf-8")


def tr_lower(s):
    return s.replace("\u0130", "i").replace("I", "\u0131").lower()


def load_ranks():
    if not LIST.exists():
        sys.exit("missing %s - see the docstring for the curl command" % LIST)
    ranks = {}
    with io.open(LIST, encoding="utf-8") as fh:
        for i, line in enumerate(fh, 1):
            word = line.split(" ")[0].strip()
            if word and word not in ranks:
                ranks[word] = i
    return ranks


def main():
    ranks = load_ranks()
    changed = 0
    missing = []
    for path in sorted((ROOT / "content").rglob("day-*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        if not data.get("vocab"):
            continue
        for item in data["vocab"]:
            # Multi-word entries are ranked on their first word.
            head = tr_lower(item["tr"].split(" ")[0])
            rank = ranks.get(head)
            if rank is None:
                missing.append((path.name, item["tr"]))
            # Always assign, so a word outside the top 50k still gets an
            # explicit freqRank: null rather than no field at all.
            if "freqRank" not in item or item["freqRank"] != rank:
                changed += 1
            item["freqRank"] = rank
        path.write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    print("set freqRank on %d items" % changed)
    if missing:
        print("%d not in the top 50k (freqRank: null):" % len(missing))
        for name, word in missing:
            print("  %s: %s" % (name, word))


if __name__ == "__main__":
    main()

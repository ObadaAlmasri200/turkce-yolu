#!/usr/bin/env python3
"""Generate the app icons: a Turkish-flag crescent and star on flag red.

    python tools/make_icons.py

Writes icons/icon-180.png (the apple-touch-icon iOS needs), 192, 512 and a
maskable 512 with the safe-area padding Android wants. Original artwork, drawn
from the flag's published geometry - nothing is copied from anywhere.
"""
import math
import pathlib
import sys

from PIL import Image, ImageDraw

RED = (227, 10, 23, 255)      # #E30A17, the flag red
WHITE = (255, 255, 255, 255)
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"

SS = 8  # supersampling factor, for clean curves at 180px


def star_points(cx, cy, outer, rotation=-math.pi / 2):
    """Five-pointed star, point up."""
    inner = outer * 0.382  # golden-ratio waist, as the flag spec has it
    pts = []
    for i in range(10):
        r = outer if i % 2 == 0 else inner
        a = rotation + i * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def draw_icon(size, pad_ratio=0.0):
    s = size * SS
    img = Image.new("RGBA", (s, s), RED)

    # The crescent lives on a padded canvas so a maskable icon keeps its
    # 40% safe area.
    pad = s * pad_ratio
    inner = s - 2 * pad

    # Flag geometry: the outer disc's centre sits left of middle, the cutting
    # disc is smaller and further right, which makes the crescent's horns.
    big_r = inner * 0.26
    big_cx = pad + inner * 0.44
    big_cy = pad + inner * 0.50
    cut_r = big_r * 0.80
    cut_cx = big_cx + big_r * 0.30
    cut_cy = big_cy

    crescent = Image.new("L", (s, s), 0)
    cd = ImageDraw.Draw(crescent)
    cd.ellipse([big_cx - big_r, big_cy - big_r, big_cx + big_r, big_cy + big_r], fill=255)
    cd.ellipse([cut_cx - cut_r, cut_cy - cut_r, cut_cx + cut_r, cut_cy + cut_r], fill=0)
    img.paste(WHITE, (0, 0), crescent)

    star_r = big_r * 0.46
    star_cx = big_cx + big_r * 1.30
    star_cy = big_cy
    sd = ImageDraw.Draw(img)
    sd.polygon(star_points(star_cx, star_cy, star_r), fill=WHITE)

    return img.resize((size, size), Image.LANCZOS)


def main():
    OUT.mkdir(exist_ok=True)
    jobs = [
        ("icon-180.png", 180, 0.0),
        ("icon-192.png", 192, 0.0),
        ("icon-512.png", 512, 0.0),
        ("icon-512-maskable.png", 512, 0.14),
        ("favicon-32.png", 32, 0.0),
    ]
    for name, size, pad in jobs:
        img = draw_icon(size, pad)
        img.save(OUT / name, "PNG", optimize=True)
        print("%s  %dx%d" % (name, size, size))


if __name__ == "__main__":
    main()

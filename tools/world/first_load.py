"""Summarise a pair of compare.cjs --first-load scans as CSV."""

import argparse
import csv
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops


def read(folder, phase):
    rows = {}
    for line in (folder / f"{phase}.log").read_text().splitlines():
        label, town, view, stats = line.split(" ", 3)
        if label != phase or town in rows:
            raise ValueError(f"Invalid row for {town} in {folder}")
        rows[town] = view, json.loads(stats)
    return rows


def difference(folder, name):
    with Image.open(folder / "before" / name) as a, Image.open(folder / "after" / name) as b:
        if a.size != b.size:
            raise ValueError(f"Different sizes for {name}")
        delta = ImageChops.difference(a.convert("RGB"), b.convert("RGB"))
        r, g, b = delta.split()
        maximum = ImageChops.lighter(ImageChops.lighter(r, g), b)
        return sum(maximum.histogram()[1:])


def report(folder):
    before, after = read(folder, "before"), read(folder, "after")
    if not before or before.keys() != after.keys():
        raise ValueError(f"Unpaired scan in {folder}")
    for town, (view, a) in before.items():
        other, b = after[town]
        original, trial, later = a["initial"], b["initial"], b["later"]
        if (view != other or a["uncovered"] != b["uncovered"] or a["later"]
                or sorted(original) != sorted(trial + later)
                or len(set(f for f, _ in original)) != len(original)
                or original[:3] != trial[:3] or not original[0][0].endswith("/region.json")
                or original[1][0] != "kappa.glb" or "/kit." not in original[2][0]
                or any("/tile-" not in f for f, _ in original[3:])):
            raise ValueError(f"Check request order and frames for {town}")
        yield [
            folder.name, original[0][0].split("/")[0], *(n for _, n in original[:3]),
            len(original) - 3, len(trial) - 3, sum(n for _, n in original),
            sum(n for _, n in trial), sum(n for _, n in later),
            difference(folder, f"{town}{view}-open.png"),
            difference(folder, f"{town}{view}.png"),
            " ".join(f.split("/")[-1].split(".")[0] for f, _ in later),
        ]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folders", nargs="+", type=Path)
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["scan", "town", "region", "kappa", "kit", "tiles", "first_tiles",
                     "bytes", "first_bytes", "later_bytes", "open_diff_px", "frame46_diff_px", "later"])
    for directory in parser.parse_args().folders:
        writer.writerows(report(directory))

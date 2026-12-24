"""Compare fixed frames and aggregate the separate live runs of entry.cjs."""

import csv
import json
import sys
from pathlib import Path
from statistics import median

from PIL import Image, ImageChops


def compare(folder, town):
    with Image.open(folder / f"{town}-before.png") as old, Image.open(folder / f"{town}-after.png") as new:
        if old.size != (375, 667) or old.size != new.size:
            raise ValueError(f"Unexpected view: {town}")
        r, g, b = ImageChops.difference(old.convert("RGB"), new.convert("RGB")).split()
        return sum(ImageChops.lighter(r, ImageChops.lighter(g, b)).histogram()[1:])


def report(folder):
    rows = [json.loads(line) for line in (folder / "results.jsonl").read_text().splitlines()]
    towns = sorted({r["town"] for r in rows})
    runs = max(r["i"] for r in rows)
    if len(towns) != 6 or runs < 1:
        raise ValueError("Expected all six towns")
    for town in towns:
        groups = []
        for phase in ("before", "after"):
            samples = [r for r in rows if r["town"] == town and r["phase"] == phase]
            if ([r["i"] for r in samples] != list(range(runs + 1))
                    or [r["fixed"] for r in samples] != [False] * runs + [True]):
                raise ValueError(f"Unpaired samples: {town}")
            groups.append(samples[:-1])
        old, new = groups
        start = [median(s["open"] for s in group) for group in groups]
        post = [median(max(s["post"]) for s in group) for group in groups]
        gaps = [max(s["gaps"]) for s in new]
        yield [town, runs, old[0]["initial"], new[0]["initial"],
               *[round(x, 1) for x in (*start, start[1] - start[0], *post, median(gaps), max(gaps))],
               compare(folder, town)]


if __name__ == "__main__":
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["town", "pairs", "old_tiles", "new_tiles", "old_open_ms", "new_open_ms",
                     "change_ms", "old_post_max_median_ms", "new_post_max_median_ms",
                     "widen_max_median_ms", "widen_worst_ms", "diff_px"])
    writer.writerows(report(Path(sys.argv[1])))

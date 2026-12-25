"""Measure map occlusion separately from the round place buttons, in CSS pixels."""

import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def inside(m, width, height):
    return (m["visible"] and m["x"] >= 0 and m["y"] >= 0
            and m["x"] + m["w"] <= width and m["y"] + m["h"] <= height)


def measure(folder, market=False):
    count = 27 if market else 9
    seen = set()
    for line in (folder / "before.log").read_text().splitlines():
        phase, town, view, raw = line.split(" ", 3)
        stats = json.loads(raw)
        frame = stats["marker"]
        i = frame["selected"]
        if phase != "before" or view != f"high,{i}" or (town, i) in seen:
            raise ValueError(f"Unexpected view: {town} {view}")
        seen.add((town, i))
        marks = frame["marks"]
        w, h = frame["w"], frame["h"]
        with Image.open(folder / phase / f"{town}{view}-mask.png") as image:
            mask = np.asarray(image)[:, :, 0] > 127
        y, x = np.nonzero(mask)
        visible, full = stats["mask"]["visible"], stats["mask"]["full"]
        if len(x) != visible or not visible or len(marks) != count:
            raise ValueError(f"Check mask or markers: {town} {view}")
        x = (x + 0.5) * w / mask.shape[1]
        y = (y + 0.5) * h / mask.shape[0]

        def covered(m, lift=0):
            r = m["w"] / 2
            return m["visible"] & ((x - m["x"] - r)**2 + (y - m["y"] - r + lift)**2 <= r*r)

        current = marks[i]
        rest = np.logical_or.reduce([covered(m) for j, m in enumerate(marks) if j != i])
        lift = next((n for n in range(int(current["y"]) + 1)
                     if not covered(current, n).any()), -1)
        top = float(y.min() - h / mask.shape[0] / 2)
        trial = max(0, math.ceil(current["y"] + current["h"] - top + 6))

        def collisions(offset, dx=0):
            radius = current["w"] / 2
            cx = current["x"] + radius + dx
            cy = current["y"] + radius - offset
            return sum(math.hypot(cx - m["x"] - m["w"]/2, cy - m["y"] - m["h"]/2)
                       < radius + m["w"]/2 for j, m in enumerate(marks)
                       if i != j and m["visible"])

        # Look for a small lateral correction if lifting alone overlaps a neighbour.
        dx = next((sign*n for n in range(int(current["w"]) + 1) for sign in (1, -1)
                   if 0 <= current["x"] + sign*n <= w - current["w"]
                   and not collisions(trial, sign*n)), None)
        yield dict(scan=folder.name, town=town, stop=i+1, width=w, height=h,
                   full=full, visible=visible, scenery_hidden=full-visible,
                   selected_hidden=int(covered(current).sum()), other_hidden=int(rest.sum()),
                   total_hidden=full-visible+int((covered(current) | rest).sum()),
                   selected_inside=int(inside(current, w, h)), lift_px=lift,
                   trial_lift=trial, trial_clip=int(trial > current["y"]),
                   trial_hidden=int(covered(current, trial).sum()),
                   overlaps=collisions(0), trial_overlaps=collisions(trial),
                   trial_dx=dx, calls=stats["calls"], triangles=stats["triangles"])
    if market:
        if seen != {("market", i) for i in range(count)}:
            raise ValueError(f"Expected all 27 market squares in {folder}")
    elif len(seen) != 72:
        raise ValueError(f"Expected 8 towns with 9 places in {folder}")


if __name__ == "__main__":
    market = sys.argv[1:2] == ["--market-27"]
    folders = sys.argv[2:] if market else sys.argv[1:]
    rows = [row for folder in folders for row in measure(Path(folder), market)]
    writer = csv.DictWriter(sys.stdout, fieldnames=rows[0], lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)

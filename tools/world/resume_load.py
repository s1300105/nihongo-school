"""Find the smallest tested radius preserving both views at each stop."""
import argparse
import csv
import json
from pathlib import Path
import sys


def read(folder):
    rows = {}
    for line in (folder / "before.log").read_text().splitlines():
        phase, town, view, text = line.split(" ", 3)
        quality, index = view.split(",")
        key = (town, int(index) + 1)
        if phase != "before" or quality != "high" or key in rows:
            raise ValueError(f"Unexpected sample: {folder} {key}")
        rows[key] = json.loads(text)["resume"]
    return rows


def report(world, grade, mobile, wide):
    a, b = read(mobile), read(wide)
    maps = sorted(world.glob(f"{grade}-*/region.json"))
    expected = {(p.parent.name[3:], i) for p in maps for i in range(1, 10)}
    if len(expected) != 72 or a.keys() != expected or b.keys() != expected:
        raise ValueError(f"Expected nine paired views per town in {grade}")
    for path in maps:
        folder = path.parent
        region = json.loads(path.read_text())
        sizes = {t["id"]: (folder / t["file"]).stat().st_size for t in region["tiles"]}
        fixed = sum(f.stat().st_size for f in (path, folder / region["kit"], world / "kappa.glb"))
        for stop in range(1, 10):
            key = folder.name[3:], stop
            left, right = a[key], b[key]
            if left["loaded"] != right["loaded"]:
                raise ValueError(f"Views loaded different tiles: {key}")
            distances = {t["id"]: t["distance"] for t in left["loaded"]}
            baseline = fixed + sum(sizes[k] for k in distances)
            tests = {}
            for x, y in zip(left["trials"], right["trials"], strict=True):
                radius = x["radius"]
                later = sorted(k for k, v in distances.items() if v > radius)
                if radius != y["radius"] or any(sorted(t["later"]) != later for t in [x, y]):
                    raise ValueError(f"Inconsistent tile list: {key}")
                tests[radius] = (x["diff"] + y["diff"], later)
            if tests.get(50) != (0, []):
                raise ValueError(f"Restoring the full map changed the frame: {key}")
            radius = min(r for r, (delta, _) in tests.items() if delta == 0)
            later = tests[radius][1]
            saved = sum(sizes[k] for k in later)
            yield [folder.name, stop, radius, len(distances), len(later), baseline,
                   baseline - saved, saved, " ".join(later)]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("world", type=Path)
    parser.add_argument("grade", choices=["n5", "n4"])
    parser.add_argument("mobile", type=Path)
    parser.add_argument("wide", type=Path)
    args = parser.parse_args()
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["town", "stop", "radius_m", "tiles", "deferred", "bytes",
                     "first_bytes", "later_bytes", "later_tiles"])
    writer.writerows(report(**vars(args)))

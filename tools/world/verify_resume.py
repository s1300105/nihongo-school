"""Replay non-entry candidates with actual requests and check both screenshots."""

import argparse
import csv
from pathlib import Path
import subprocess
import sys

import first_load


def verify(rows, world, output, reuse):
    groups = {}
    for row in rows:
        grade, name = row["town"].split("-", 1)
        if row["stop"] != "1" and int(row["deferred"]):
            key = grade, row["stop"], row["radius_m"]
            groups.setdefault(key, {})[name] = row
    for (grade, stop, radius), towns in groups.items():
        for screen in ("mobile", "wide"):
            folder = output / f"{grade}-{stop}-{radius}-{screen}"
            if not reuse:
                subprocess.run([
                    "node", Path(__file__).with_name("compare.cjs"), f"--{grade}-scan",
                    world, folder, "--towns=" + ",".join(towns), f"--stop={stop}",
                    f"--first-load={radius}", "--vulkan",
                    *(["--mobile"] if screen == "mobile" else []),
                ], check=True, stdout=sys.stderr)
            before = first_load.read(folder, "before")
            if set(before) != set(towns) or any(v != f"high,{int(stop)-1}" for v, _ in before.values()):
                raise ValueError(f"Unexpected view: {folder}")
            for result in first_load.report(folder):
                row = towns[result[1][3:]]
                if (list(map(int, (row["bytes"], row["first_bytes"], row["later_bytes"])))
                        != result[7:10] or sorted(result[-1].split())
                        != sorted("tile-" + t for t in row["later_tiles"].split())):
                    raise ValueError(f"Requests differ from probe: {folder} {result[1]}")
                row[screen + "_open_px"], row[screen + "_46_px"] = result[10:12]
    for row in rows:
        if row["stop"] == "1":
            row["status"] = "entry"
        elif not int(row["deferred"]):
            row["status"] = "keep"
        else:
            row["status"] = "different" if any(row[k] for k in PIXELS) else "match"


PIXELS = ["mobile_open_px", "mobile_46_px", "wide_open_px", "wide_46_px"]
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("world", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("tables", nargs="+", type=Path)
    parser.add_argument("--reuse", action="store_true", help="Only read existing scans")
    args = parser.parse_args()
    rows = []
    for table in args.tables:
        with table.open() as f:
            rows.extend(csv.DictReader(f))
    fields = list(rows[0]) + PIXELS + ["status"]
    verify(rows, args.world, args.output, args.reuse)
    writer = csv.DictWriter(sys.stdout, fieldnames=fields, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)

"""Aggregate first-person samples from road.cjs and road-clearance.cjs."""

import csv
import json
import sys
from pathlib import Path


def read(path):
    return json.loads(path.read_text())


def report(folder, output):
    rows = []
    for grade in (5, 4):
        for town in range(1, 9):
            name = f"n{grade}-{town}"
            check = read(folder / f"{name}-check.json")
            for leg in range(1, 9):
                label = f"{name}-{leg}"
                data = read(folder / f"{label}.json")
                frames = data["rows"]
                if [r["j"] for r in frames] != list(range(len(frames))) or len(frames) < 24:
                    raise ValueError(label)
                row = dict(start=label, end=f"{name}-{leg + 1}", samples=len(frames))
                for field in ("calls", "triangles", "resident"):
                    peak = max(frames, key=lambda r: r[field])
                    row[field] = peak[field]
                    row[field + "_frame"] = peak["j"]
                row["world_bytes_to_date"] = data["bytes"]
                row["height_flags"] = sum(s["i"] == leg for s in check["bad"])
                rows.append(row)
            group = rows[-8:]
            print("|", name, "|", " | ".join(
                f"{max(r[field] for r in group):,}"
                for field in ("calls", "triangles", "resident", "world_bytes_to_date")
            ), "|", sum(over(r) for r in group), "|")
    with output.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print("samples", sum(r["samples"] for r in rows),
          "over", sum(over(r) for r in rows),
          "calls", sum(r["calls"] > 300 for r in rows),
          "triangles", sum(r["triangles"] > 800000 for r in rows),
          "flags", sum(r["height_flags"] for r in rows))
    for field in ("calls", "triangles", "resident", "world_bytes_to_date"):
        print(field, max(rows, key=lambda r: r[field]))


def over(row):
    return row["calls"] > 300 or row["triangles"] > 800000


if __name__ == "__main__":
    report(Path(sys.argv[1]), Path(sys.argv[2]))

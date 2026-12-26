"""Summarise mobile-entry.cjs and rank the active GLBs and their materials."""
import csv
import json
import struct
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median

ROOT = Path("apps/web/public/world")


def union(spans):
    end = total = 0
    for a, b in sorted(spans):
        if b < a:
            raise ValueError("Negative interval")
        total += max(0, b - max(a, end))
        end = max(end, b)
    return total


def measure(r):
    files = r["files"]
    if len(r["spans"]) != sum(f[0].endswith(".glb") for f in files):
        raise ValueError(f"Missing GLB timing: {r['id']}")
    return [sum(f[3] for f in files), union((a, b) for _, a, b, _ in files),
            union(r["spans"]), r["batch"], r["first"] - r["drawStart"],
            r["first"] - r["start"], r["open"] - r["start"]]


def inventory(folder):
    region = json.loads((folder / "region.json").read_text())
    parts = {}
    files, materials = {}, defaultdict(Counter)
    for filename in [region["kit"], *(t["file"] for t in region["tiles"])]:
        path = folder / filename
        with path.open("rb") as f:
            magic, ver, size, n, kind = struct.unpack("<4sIII4s", f.read(20))
            if (magic, ver, size, kind) != (b"glTF", 2, path.stat().st_size, b"JSON"):
                raise ValueError(filename)
            gltf = json.loads(f.read(n))
        kit = filename == region["kit"]
        uses = defaultdict(Counter)
        draws = Counter()
        stored = 0
        for node in gltf["nodes"]:
            for key, items in json.loads(node.get("extras", {}).get("kit", "{}")).items():
                for item in items:
                    draws.update(parts[f"{key}__{item[5]}"])
            if "mesh" not in node:
                continue
            mesh = Counter()
            for p in gltf["meshes"][node["mesh"]]["primitives"]:
                mat = gltf["materials"][p["material"]]["name"]
                if p.get("mode", 4) != 4:
                    raise ValueError("Expected triangles")
                tri = gltf["accessors"][p["indices"]]["count"] // 3
                mesh[mat] += tri
                materials[mat]["stored"] += tri
                stored += tri
                for index in [p["indices"], *p["attributes"].values()]:
                    acc = gltf["accessors"][index]
                    uses[acc["bufferView"]][mat] += acc["count"]
            if kit:
                parts[node["name"]] = mesh
            else:
                draws.update(mesh)
        # A compressed buffer view can contain data from multiple materials.
        for index, weights in uses.items():
            view = gltf["bufferViews"][index]
            length = view.get("extensions", {}).get("EXT_meshopt_compression", view)["byteLength"]
            for mat, weight in weights.items():
                materials[mat]["bytes"] += length * weight / sum(weights.values())
        for mat, count in draws.items():
            materials[mat]["placed"] += count
        files[filename] = dict(bytes=size, stored=stored, placed=sum(draws.values()))
    return files, materials


def main(source, out):
    out.mkdir(exist_ok=True, parents=True)
    samples = defaultdict(list)
    regions = {}
    rows = json.loads((source / "rows.json").read_text())
    initial = {}
    for r in rows:
        paths = {f[0] for f in r["files"]}
        if paths != initial.setdefault(r["id"], paths):
            raise ValueError(f"Different initial assets: {r['id']}")
        if not (r["start"] < r["drawStart"] < r["first"] <= r["open"]):
            raise ValueError("Unexpected first frame timing")
        samples[r["id"], r["q"]].append(r)
        regions[r["id"]] = Path(r["files"][0][0]).parent.name
    if len(regions) != 16 or len(samples) != 32:
        raise ValueError("Expected all 16 towns and both quality levels")
    counts = {len(group) for group in samples.values()}
    if len(counts) != 1:
        raise ValueError("Uneven trial count")
    with (out / "entry.csv").open("w") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow("town quality runs bytes load_ms parse_ms batch_ms draw_ms first_ms open_ms".split())
        for (town, q), rows in samples.items():
            writer.writerow([town, q, len(rows), *(round(median(values), 1)
                            for values in zip(*map(measure, rows)))])
    with (out / "ranking.csv").open("w") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow("town type name bytes stored_triangles placed_triangles byte_rank placed_rank stored_rank initial_file".split())
        for town, region in regions.items():
            files, materials = inventory(ROOT / region)
            for kind, rows in [("tile", {k:v for k,v in files.items() if k.startswith("tile-")}),
                               ("kit", {k:v for k,v in files.items() if k.startswith("kit.")}),
                               ("material", materials)]:
                ranks = [{key: i for i, key in enumerate(sorted(rows, key=lambda k: -rows[k][field]), 1)}
                         for field in ["bytes", "placed", "stored"]]
                for key in ranks[0]:
                    r = rows[key]
                    writer.writerow([town, kind, key, round(r["bytes"]), r["stored"], r["placed"],
                                     *(rank[key] for rank in ranks),
                                     "" if kind == "material" else int(f"/world/{region}/{key}" in initial[town])])


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))

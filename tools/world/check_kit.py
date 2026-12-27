"""Validate the compressed kit and every placement referenced by region.json."""

import hashlib
import json
import math
import sys
from pathlib import Path


def check(folder):
    def read(name):
        data = (folder / name).read_bytes()
        assert data[:4] == b"glTF" and len(data) == int.from_bytes(data[8:12], "little"), name
        assert name.split(".")[-2] == hashlib.sha1(data).hexdigest()[:8], name
        return json.loads(data[20:20 + int.from_bytes(data[12:16], "little")]), len(data)

    region = json.loads((folder / "region.json").read_bytes())
    kit, total = read(region["kit"])
    roots = kit["scenes"][kit.get("scene", 0)]["nodes"]
    names = {kit["nodes"][i]["name"] for i in roots}
    assert len(names) == len(roots), folder
    copies = largest = 0
    for tile in region["tiles"]:
        doc, size = read(tile["file"])
        assert size == tile["bytes"], tile
        total += size
        largest = max(largest, size)
        placements = [n["extras"]["kit"] for n in doc["nodes"] if "kit" in n.get("extras", {})]
        assert len(placements) == 1, tile
        count = 0
        for kind, rows in json.loads(placements[0]).items():
            for row in rows:
                assert len(row) == 6 and all(map(math.isfinite, row)) and row[4] > 0, row
                assert f"{kind}__{row[5]}" in names, (tile, kind, row)
                count += 1
        assert count == tile["copies"], tile
        copies += count
    print(folder.name, "variants", len(names), "placements", copies, "max tile", largest, "all GLB", total)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: python3 tools/world/check_kit.py apps/web/public/world/n5-*")
    for arg in sys.argv[1:]:
        check(Path(arg))

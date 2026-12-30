#!/usr/bin/env bash
# Builds one town's map and compresses it for the web, into apps/web/public/world/<region>/.
#   tools/world/build.sh n5-pond      (the name of a tools/world/<region>.json)
# Needs Blender as a Python module (`pip install bpy`, or BPY_PYTHON pointing at a Python that has it) and Node.
#
# Each model file gets its content's hash in its name (tile-0-1.3f9a1c2e.glb), so browsers may keep it for
# good: a changed file has a new name. region.json names the files and is fetched fresh.
set -euo pipefail
cd "$(dirname "$0")/../.."
region="${1:?usage: tools/world/build.sh <region, e.g. n5-pond>}"
python="${BPY_PYTHON:-python}"
if [[ ! -d tools/world/ground/node_modules/meshoptimizer ]]; then
  npm ci --prefix tools/world/ground --ignore-scripts --no-audit --no-fund
fi
raw="$(mktemp -d)"
"$python" tools/world/build.py "tools/world/${region}.json" "$raw"

out="$raw/packed"
mkdir -p "$out"
for f in "$raw"/*.glb; do
  ${GLTF_TRANSFORM:-npx --yes @gltf-transform/cli@4.5.1} meshopt --quantize-texcoord 16 "$f" "$out/$(basename "$f")" >/dev/null
done
# The pond has more protected shoreline. Keep the geometric limits identical.
color_limit=0.01
if [[ "$region" == n5-pond ]]; then color_limit=0.015; fi
GROUND_COLOR_LIMIT="$color_limit" node tools/world/ground/reduce.js "$raw/region.json" "$out"/tile-*.glb
# Preserve the surface while tightening the bounds used by BatchedMesh.
WORLD_REGION="$region" node tools/world/ground/batches.js "$out"/kit.glb "$out"/tile-*.glb
node tools/world/ground/batches.js --trim "$out"/tile-*.glb
case "$region" in
  n4-cape|n4-island|n4-mansion|n4-matsuri) node tools/world/ground/batches.js --shade-compact "$out"/tile-*.glb ;;
  n5-shrine|n5-onsen|n5-pond|n5-market|n5-tea|n5-ferry|n5-pass|n4-harbor|n4-beach|n4-post|n4-dream) node tools/world/ground/batches.js --shade "$out"/tile-*.glb ;;
esac
python3 - "$out" "$raw/region.json" <<'PY'
import hashlib, json, os, sys
out, src = sys.argv[1], sys.argv[2]
region = json.load(open(src))
def hashed(name):
    data = open(os.path.join(out, name), "rb").read()
    new = f"{name[:-4]}.{hashlib.sha1(data).hexdigest()[:8]}.glb"
    os.rename(os.path.join(out, name), os.path.join(out, new))
    return new, len(data)
for t in region["tiles"]:
    t["file"], t["bytes"] = hashed(t["file"])
region["kit"], kit_bytes = hashed(region["kit"])
json.dump(region, open(os.path.join(out, "region.json"), "w"), separators=(",", ":"))
total = sum(t["bytes"] for t in region["tiles"]) + kit_bytes
print(f"{len(region['tiles'])} tiles, kit {kit_bytes / 1e6:.2f} MB, all {total / 1e6:.2f} MB")
PY
dest="apps/web/public/world/${region}"
mkdir -p "$dest"
cp "$out"/*.glb "$out/region.json" "$dest/"
# Older manifests still reference previous hashes.
ls -l "$dest"

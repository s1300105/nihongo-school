#!/usr/bin/env bash
# Builds a region (default n5) and compresses it for the web.
#   tools/world/build.sh [region] [preview.png]
# Needs Blender as a Python module (`pip install bpy`, or BPY_PYTHON pointing at a Python that has it) and Node.
set -euo pipefail
cd "$(dirname "$0")/../.."
region="${1:-n5}"
python="${BPY_PYTHON:-python}"
raw="$(mktemp -d)/${region}.glb"
"$python" tools/world/build.py "tools/world/${region}.json" "$raw" ${2:+"$2"}
mv "${raw%.glb}-path.json" "apps/web/public/world/${region}-path.json"
${GLTF_TRANSFORM:-npx --yes @gltf-transform/cli@4} meshopt --quantize-texcoord 16 "$raw" "apps/web/public/world/${region}.glb"
ls -l "apps/web/public/world/${region}.glb" "apps/web/public/world/${region}-path.json"

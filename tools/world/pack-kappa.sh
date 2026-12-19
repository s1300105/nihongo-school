#!/usr/bin/env bash
# Packs the map's 3D kappa from the animation side (kappa/3d/kappa.glb, or the path given) into the app's
# public/world/kappa.glb with meshopt. For the dedicated map rig see ground/batches.js.
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC="${1:-kappa/3d/kappa.glb}"
work="$(mktemp -d)"
npx --yes gltfpack@1.3.0 -i "$SRC" -o "$work/kappa.glb" -cc -kn
# Do not strip facial morphs from a full animation rig. Batch the map rig only.
if node -e 'const b=require("node:fs").readFileSync(process.argv[1]);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));process.exit(j.meshes.some(m=>m.primitives.some(p=>p.targets))?1:0)' "$work/kappa.glb"; then
  if [[ ! -d tools/world/ground/node_modules/meshoptimizer ]]; then
    npm ci --prefix tools/world/ground --ignore-scripts --no-audit --no-fund
  fi
  node tools/world/ground/batches.js "$work/kappa.glb"
fi
mv "$work/kappa.glb" apps/web/public/world/kappa.glb
rmdir "$work"

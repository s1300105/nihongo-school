#!/usr/bin/env bash
# Packs the map's 3D kappa from the animation side (kappa/3d/kappa.glb, or the path given) into the app's
# public/world/kappa.glb with meshopt, like the map's tiles: 318 KB -> 66 KB, the same look (the map loads it
# with three's MeshoptDecoder). Run it again whenever the animation side sends a new kappa.glb.
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC="${1:-kappa/3d/kappa.glb}"
npx --yes gltfpack@1.3.0 -i "$SRC" -o apps/web/public/world/kappa.glb -cc -kn

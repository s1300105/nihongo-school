#!/usr/bin/env bash
# Prepares a delivered clip of the trip into a town for the web (docs/町の移動の動画.md):
#   tools/movies/prepare.sh <delivered.mp4> <town number>
# writes apps/web/public/movies/town-<n>.mp4 (H.264 High, yuv420p, at most 1920 wide, AAC 128k, "faststart" so
# it starts playing before it has all loaded) and town-<n>.jpg (its first frame, shown while it loads), then
# prints the line to put in TOWN_MOVIES (apps/web/src/lib/movies.ts). Needs ffmpeg.
set -euo pipefail
[[ $# -eq 2 ]] || { echo "usage: $0 <delivered.mp4> <town number>" >&2; exit 2; }
IN="$1"
N="$2"
[[ "$N" =~ ^[2-8]$ ]] || { echo "town number: 2 to 8 (the town arrived at)" >&2; exit 2; }
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/apps/web/public/movies"
mkdir -p "$OUT"

# With no sound track, the clip gets none (rather than silence).
if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$IN" | grep -q .; then
  AUDIO=(-c:a aac -b:a 128k -ac 2)
else
  AUDIO=(-an)
fi
ffmpeg -v error -y -i "$IN" \
  -vf "scale='min(1920,iw)':-2:flags=lanczos,format=yuv420p" \
  -c:v libx264 -profile:v high -preset slow -crf 22 -movflags +faststart \
  "${AUDIO[@]}" "$OUT/town-$N.mp4"
ffmpeg -v error -y -i "$OUT/town-$N.mp4" -frames:v 1 -q:v 3 "$OUT/town-$N.jpg"

SIZE=$(du -k "$OUT/town-$N.mp4" | cut -f1)
DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$OUT/town-$N.mp4")
DIM=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$OUT/town-$N.mp4")
echo "town-$N.mp4: ${DIM}, ${DUR%.*}s, $((SIZE / 1024)) MB ($SIZE KB)"
(( SIZE > 20480 )) && echo "  larger than 20 MB: consider a shorter clip or a lower quality (raise -crf)" >&2
echo "add to TOWN_MOVIES in apps/web/src/lib/movies.ts:"
echo "  $N: { src: \"/movies/town-$N.mp4\", poster: \"/movies/town-$N.jpg\" },"

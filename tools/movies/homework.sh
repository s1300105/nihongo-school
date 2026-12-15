#!/usr/bin/env bash
# Prepares the delivered "Kappa hands in his homework" clip (docs/河童の宿題アニメーション_依頼.md, A) for the web:
#   tools/movies/homework.sh <delivered.webm>
# The clip comes with a clear background (VP9 with alpha). Not every browser shows that (Safari does not), so it
# is laid on the colour the app shows it on (#effaf4, the top of the lesson page) and made an ordinary H.264 mp4
# (BT.709, marked so, so browsers turn it back into that same colour):
# apps/web/public/movies/kappa-homework.mp4, with its first frame as a .jpg beside it. Needs ffmpeg with libvpx.
set -euo pipefail
[[ $# -eq 1 ]] || { echo "usage: $0 <delivered.webm>" >&2; exit 2; }
IN="$1"
BG="0xeffaf4"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/apps/web/public/movies"
mkdir -p "$OUT"
IFS=x read -r W H < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$IN")
DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$IN")
FPS=$(ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of default=nw=1:nk=1 "$IN")
# libvpx-vp9 is named as the decoder so the alpha channel is read (ffmpeg's own VP9 decoder drops it).
ffmpeg -v error -y -c:v libvpx-vp9 -i "$IN" -f lavfi -i "color=c=$BG:s=${W}x${H}:d=$DUR:r=$FPS" \
  -filter_complex "[0]format=rgba[k];[1]format=rgb24[b];[b][k]overlay=shortest=1:format=rgb,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:v libx264 -profile:v high -preset slow -crf 20 -movflags +faststart -an "$OUT/kappa-homework.mp4"
ffmpeg -v error -y -i "$OUT/kappa-homework.mp4" -frames:v 1 -q:v 3 "$OUT/kappa-homework.jpg"
echo "kappa-homework.mp4: ${W}x${H}, $(du -k "$OUT/kappa-homework.mp4" | cut -f1) KB"

#!/usr/bin/env bash
# Makes the clips of the loading screen (components/kappa-show.tsx) from the kappa's shows:
#   apps/web/scripts/loading-clips.sh
# A clip with a clear background is put together by a script (lib/stacked-alpha.ts), so it cannot start before the
# page's scripts have, and stands still while they are busy: just when the loading screen is up. Laid on the screen's own
# colour (#f4ecdb) it is an ordinary H.264 mp4 (BT.709, marked so), which the browser plays by itself from the page's
# first bytes. From public/animations/mascot/kappa_<show>.480.mp4 to public/animations/loading/kappa_<show>.mp4.
# Run it again when a show is delivered anew. Needs ffmpeg.
set -euo pipefail
BG="0xf4ecdb"
PUBLIC="$(cd "$(dirname "$0")/../public" && pwd)/animations"
mkdir -p "$PUBLIC/loading"
for show in dance cucumber dish sing; do
  # the picture (top half, its colour already multiplied by its alpha) + the paper × (1 − alpha, the bottom half)
  ffmpeg -v error -y -i "$PUBLIC/mascot/kappa_$show.480.mp4" -f lavfi -i "color=c=$BG:s=480x390:r=30" -filter_complex "
    [0]format=gbrp,split[t][b];
    [t]crop=480:390:0:0[k];
    [b]crop=480:390:0:390,lutrgb=r='255-clip((val-5)*255/245,0,255)':g='255-clip((val-5)*255/245,0,255)':b='255-clip((val-5)*255/245,0,255)'[clear];
    [1]format=gbrp[paper];
    [paper][clear]blend=all_mode=multiply:shortest=1[under];
    [under][k]blend=all_mode=addition:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
    -c:v libx264 -profile:v high -preset slower -crf 23 -r 30 -movflags +faststart -an "$PUBLIC/loading/kappa_$show.mp4"
  echo "kappa_$show.mp4: $(stat -c %s "$PUBLIC/loading/kappa_$show.mp4") bytes"
done

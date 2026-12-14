#!/bin/sh
# Plan 67. Rebuilds assets/icons/*.png (96 px = 4x the largest icon size) from src/.
# macOS only: qlmanage, sips, python3, no npm deps. Same two-background matting as
# assets/brand/render-png.sh, because qlmanage paints an opaque white ground.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); SRC="$HERE/src"; MATTE="$HERE/../brand/matte.py"; PX=96
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

# svg <source> <output> [sed recolouring for the dark theme]
svg() {
  sed -e 's#<svg #<svg width="1024" height="1024" #' -e "${3:-s/a/a/}" "$SRC/$1.svg" > "$TMP/$2.svg"
  # The first <svg ...> tag only; a huge black rect behind the art for the second render.
  sed 's#\(<svg[^>]*>\)#\1<rect x="-5000" y="-5000" width="20000" height="20000" fill="\#000"/>#' "$TMP/$2.svg" > "$TMP/$2-k.svg"
  qlmanage -t -s $PX -o "$TMP" "$TMP/$2.svg" "$TMP/$2-k.svg" >/dev/null 2>&1
  python3 -I "$MATTE" matte "$TMP/$2.svg.png" "$TMP/$2-k.svg.png" "$HERE/$2.png"
}
# png <source> <output> <centred square crop in source px>
png() { sips -c "$3" "$3" "$SRC/$1.png" --out "$TMP/$2.png" >/dev/null; sips -z $PX $PX "$TMP/$2.png" --out "$HERE/$2.png" >/dev/null; }

for n in dashboard home doctor appointment cancel folder prescription sun moon monitor profile settings envelope email password eye eye-off; do svg $n $n; done
png calendar calendar 2600
png reschedule reschedule 470
png no-notification bell-empty 1040

# Dark theme: only the art whose dark fills disappear on black.
NAVY='s/#2B3151/#8FA3E8/g'
WHITE='s/#000000/#E6EAF2/g'
svg dashboard dashboard-dark "$NAVY"
svg home home-dark "$NAVY"
svg profile profile-dark "$NAVY"
svg prescription prescription-dark 's/#092f6a/#A9C7F5/g'
svg cancel cancel-dark 's/#0047FF/#7FA6FF/g; s/stop-opacity="0"/stop-opacity=".3"/g; s/stop-opacity=".8"/stop-opacity="1"/g; s/stop-opacity=".5"/stop-opacity=".7"/g'
svg envelope envelope-dark 's/<path /<path fill="#E6EAF2" /'
svg password password-dark "$WHITE"
svg eye eye-dark "$WHITE"
svg eye-off eye-off-dark "$WHITE"
echo "Icons written to $HERE"

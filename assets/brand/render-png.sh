#!/bin/sh
# Rebuilds frontend/assets/images/*.png from the brand SVGs (macOS only: qlmanage + python3, no npm deps).
# qlmanage paints an opaque white ground, so transparent PNGs are rendered on white and on black
# and the exact alpha is recovered with matte.py (two-background matting).
set -e
HERE=$(cd "$(dirname "$0")" && pwd); IMG="$HERE/../images"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
node "$HERE/generate.mjs" "$TMP/src" >/dev/null
render() { qlmanage -t -s "$2" -o "$TMP" "$TMP/src/$1.svg" >/dev/null 2>&1; }
opaque() { render "$1" "$2"; cp "$TMP/$1.svg.png" "$IMG/$3"; }
matte() {
  sed 's#\(<svg[^>]*>\)#\1<rect x="-5000" y="-5000" width="20000" height="20000" fill="\#000"/>#' "$TMP/src/$1.svg" > "$TMP/src/$1-k.svg"
  render "$1" "$2"; render "$1-k" "$2"
  python3 -I "$HERE/matte.py" matte "$TMP/$1.svg.png" "$TMP/$1-k.svg.png" "$IMG/$3"
}
opaque _icon-square 1024 icon.png
opaque _android-background 512 android-icon-background.png
matte favicon 48 favicon.png
matte _splash 512 splash-icon.png
matte _android-foreground 512 android-icon-foreground.png
matte _android-monochrome 432 android-icon-monochrome.png
cp "$TMP/src/_ios-layer.svg" "$HERE/../expo.icon/Assets/shield.svg"
echo "PNG icons written to $IMG"

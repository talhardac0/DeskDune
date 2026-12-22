#!/bin/bash
# Sahneyi tek HTML dosyasında birleştirir ve Mac uygulamasını derler.
#   ./derle.sh        -> cikti/DeskDune.html ve cikti/DeskDune.app
#   ./derle.sh html   -> yalnız HTML
#   ./derle.sh dmg    -> ayrıca kurulum dosyası cikti/DeskDune.dmg
set -euo pipefail
cd "$(dirname "$0")"
C=cikti; mkdir -p "$C"
python3 - "$C/DeskDune.html" <<'PY'
import sys
h = open('sahne/index.html', encoding='utf-8').read()
for n in ('shaders.js', 'figur.js', 'main.js'):
    t = f'<script src="{n}"></script>'
    assert h.count(t) == 1, n
    h = h.replace(t, '<script>' + open('sahne/' + n, encoding='utf-8').read().replace('</script', '<\\/script') + '</script>')
open(sys.argv[1], 'w', encoding='utf-8').write(h)
PY
echo "$C/DeskDune.html"
[ "${1:-}" = html ] && exit 0
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
P="$T/DeskDune.app/Contents"; mkdir -p "$P/MacOS" "$P/Resources"
for m in arm64 x86_64; do
  swiftc -O -swift-version 5 -target "$m-apple-macosx14.0" mac/*.swift -o "$T/$m"
done
lipo -create "$T/arm64" "$T/x86_64" -output "$P/MacOS/DeskDune"
cp mac/Info.plist "$P/"; cp mac/simge.icns "$P/Resources/"; cp "$C/DeskDune.html" "$P/Resources/sahne.html"
codesign --force -s - "$T/DeskDune.app"
rm -rf "$C/DeskDune.app"; mv "$T/DeskDune.app" "$C/"
echo "$C/DeskDune.app"
[ "${1:-}" = dmg ] || exit 0
K="$T/kurulum"; mkdir "$K"
ditto --noextattr --norsrc "$C/DeskDune.app" "$K/DeskDune.app"
ln -s /Applications "$K/Applications"
cp mac/dmg-duzen.bin "$K/.DS_Store" # penceredeki simge yerleri
rm -f "$C/DeskDune.dmg"
hdiutil create -quiet -volname DeskDune -srcfolder "$K" -fs APFS -format UDZO "$C/DeskDune.dmg"
echo "$C/DeskDune.dmg"

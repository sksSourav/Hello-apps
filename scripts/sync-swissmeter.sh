#!/bin/sh
# Copy the web edition of Hello Swiss Meter from a Hello-Android-Apps checkout (default: ../Hello-Android-Apps),
# adding a link back to the Hello apps page. Run it after the web Swiss Meter changes there, then commit.
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
src=${1:-$here/../Hello-Android-Apps}/cross-platform/web/swissmeter
mkdir -p "$here/Hello-Swiss-Meter"
sed 's|^<main>$|<main>\n  <a href="../" style="color:#9a9a9a;text-decoration:none;font-size:14px">‹ Hello apps</a>|' "$src/index.html" > "$here/Hello-Swiss-Meter/index.html"
cp "$src/manifest.webmanifest" "$here/Hello-Swiss-Meter/"
for f in "$src"/icon-*.png; do [ -e "$f" ] && cp "$f" "$here/Hello-Swiss-Meter/"; done
grep -q '‹ Hello apps' "$here/Hello-Swiss-Meter/index.html" || { echo "back link not added" >&2; exit 1; }
echo "Hello-Swiss-Meter updated from $src"

#!/bin/sh
# Bring the web demo of Hello Swiss Meter over from the private Hello-Android-Apps repo and add this site's back link,
# download block and bar. Run it after changing the demo there.
# Usage: scripts/sync-web-editions.sh ../Hello-Android-Apps
set -e
apps=$(cd "${1:?give the folder of the Hello-Android-Apps repo}" && pwd)
cd "$(dirname "$0")/.."

rm -rf Hello-Swiss-Meter
cp -R "$apps/cross-platform/web/swissmeter" Hello-Swiss-Meter

python3 -I - <<'PY'
BACK = '<a href="../" style="align-self:flex-start;padding:6px 0;color:#9a9a9a;text-decoration:none;font-size:15px">‹ Hello apps</a>\n'
path = "Hello-Swiss-Meter/index.html"
page = open(path, encoding="utf-8").read()
for mark in ("<main>", "</main>", "</body>"):
    assert page.count(mark) == 1, (path, mark)
page = page.replace("<main>", "<main>\n" + BACK)
page = page.replace("</main>", '<div id="hello-download"></div>\n</main>')
page = page.replace("</body>", '<script src="../hello-download.js" data-app="swissmeter" defer></script>\n<script src="../hello-bar.js" defer></script>\n</body>')
open(path, "w", encoding="utf-8").write(page)
PY
echo "synced from $(git -C "$apps" rev-parse --short HEAD)"

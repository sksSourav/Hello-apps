#!/bin/sh
# Bring the web editions of Hello Swiss Meter and Hello Debloat over from the private Hello-Android-Apps repo and add this
# site's back link, download block and bar. Needs Node.js for Debloat (Vite). Run it after changing either edition there.
# Usage: scripts/sync-web-editions.sh ../Hello-Android-Apps
set -e
apps=$(cd "${1:?give the folder of the Hello-Android-Apps repo}" && pwd)
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

rm -rf Hello-Swiss-Meter Hello-Debloat
cp -R "$apps/cross-platform/web/swissmeter" Hello-Swiss-Meter

cp -R "$apps/cross-platform/web/debloat" "$tmp/debloat"
(cd "$tmp/debloat" && npm ci && npm run build)
cp -R "$tmp/debloat/dist" Hello-Debloat

python3 -I - <<'PY'
BACK = '<a href="../" style="align-self:flex-start;padding:6px 0;color:#9a9a9a;text-decoration:none;font-size:15px">‹ Hello apps</a>\n'
WARN = ('<div style="border:1px solid #6b4a00;background:#1d1503;color:#ffd48a;border-radius:14px;padding:12px 14px;font-size:15px">'
        '<b>Careful: this removes apps from the connected phone or TV.</b> Removing a user app also deletes its data. Some system apps look '
        'unneeded but are not, so remove a few at a time and check that the device still works. System apps can be brought back with '
        'Restore removed.</div>\n')
for path, app, extra in (("Hello-Swiss-Meter/index.html", "swissmeter", ""), ("Hello-Debloat/index.html", "debloat", WARN)):
    page = open(path, encoding="utf-8").read()
    for mark in ("<main>", "</main>", "</body>"):
        assert page.count(mark) == 1, (path, mark)
    if extra:
        assert page.count("</h1>") == 1
        page = page.replace("</h1>", "</h1>\n" + extra)
    page = page.replace("<main>", "<main>\n" + BACK)
    page = page.replace("</main>", '<div id="hello-download"></div>\n</main>')
    page = page.replace("</body>", f'<script src="../hello-download.js" data-app="{app}" defer></script>\n<script src="../hello-bar.js" defer></script>\n</body>')
    open(path, "w", encoding="utf-8").write(page)
PY
echo "synced from $(git -C "$apps" rev-parse --short HEAD)"

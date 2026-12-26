#!/bin/sh
# Assemble the site in _site/: the pages in this repo, fresh Hello Nsebse data, and the single-file
# Hello IRCTC Railways map from its own site (the Hello-SKS-Apps repo, formerly Hello-IRCTC-railways) (the committed redirect page stays if that download fails).
set -e
cd "$(dirname "$0")/.."
rm -rf _site && mkdir _site
cp -R index.html hello.css hello-bar.js hello-online.js hello-download.js hello-net.js icons download Hello-* Moral-Stories _site/
# The Hello-Message Android app downloads its AI model from here, and so does the web chat (hello-net.js).
mkdir _site/ai && cp ai/*.wasm ai/worker.js ai/*.slm ai/README.md _site/ai/
touch _site/.nojekyll
python3 scripts/nsebse.py _site/Hello-Nsebse/data.json || echo "::warning::Hello Nsebse data not refreshed"
test -s _site/Hello-Nsebse/data.json || echo "::warning::no Hello Nsebse data at all"
tmp=$(mktemp)
# RAILWAYS=file uses a local copy of the map instead, to test without the network
if { if [ -n "$RAILWAYS" ]; then cp "$RAILWAYS" "$tmp"; else curl -fsSL --retry 3 -o "$tmp" https://sksSourav.github.io/Hello-SKS-Apps/hello-irctc-railways.html; fi; } \
   && [ "$(wc -c < "$tmp")" -gt 100000 ]; then
  mv "$tmp" _site/Hello-IRCTC-railways/index.html
  # the map comes from another repo, so the bar and the Download button are added here; its own controls in the bottom
  # right corner move up to make room for them
  python3 - _site/Hello-IRCTC-railways/index.html <<'PY'
import sys
path = sys.argv[1]
page = open(path, encoding="utf-8").read()
before, body, after = page.rpartition("</body>")
tags = """<style>#wxbar, #attr { margin-bottom: 118px }</style>
<script src="../hello-bar.js" data-no-room defer></script>
<script src="../hello-download.js" data-app="railways" defer></script>
"""
open(path, "w", encoding="utf-8").write(before + tags + body + after if body else page + tags)
PY
else
  echo "::warning::Hello IRCTC Railways download failed, keeping the redirect page"
fi
chmod -R a+rX _site
echo "site in _site/"

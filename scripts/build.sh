#!/bin/sh
# Assemble the site in _site/: the pages in this repo, fresh Hello Nsebse data, and the single-file
# Hello IRCTC Railways map from its own site (the Hello-SKS-Apps repo, formerly Hello-IRCTC-railways) (the committed redirect page stays if that download fails).
set -e
cd "$(dirname "$0")/.."
rm -rf _site && mkdir _site
cp -R index.html hello-net.js hello-donate.js icons download Hello-Nsebse Hello-IRCTC-railways Hello-AI-Learning _site/
mkdir _site/ai && cp ai/slm.wasm ai/worker.js ai/smollm2-135m.slm ai/README.md _site/ai/
touch _site/.nojekyll
python3 scripts/nsebse.py _site/Hello-Nsebse/data.json || echo "::warning::Hello Nsebse data not refreshed"
test -s _site/Hello-Nsebse/data.json || echo "::warning::no Hello Nsebse data at all"
tmp=$(mktemp)
if curl -fsSL --retry 3 -o "$tmp" https://sksSourav.github.io/Hello-SKS-Apps/hello-irctc-railways.html \
   && [ "$(wc -c < "$tmp")" -gt 100000 ]; then
  mv "$tmp" _site/Hello-IRCTC-railways/index.html
  # the map comes from another repo, so its Donate button is added here
  python3 - _site/Hello-IRCTC-railways/index.html <<'PY'
import sys
path = sys.argv[1]
page = open(path, encoding="utf-8").read()
before, body, after = page.rpartition("</body>")
tag = '<script src="../hello-donate.js" data-no-room defer></script>\n'
open(path, "w", encoding="utf-8").write(before + tag + body + after if body else page + tag)
PY
else
  echo "::warning::Hello IRCTC Railways download failed, keeping the redirect page"
fi
chmod -R a+rX _site
echo "site in _site/"

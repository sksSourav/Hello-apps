#!/bin/sh
# Assemble the site in _site/: the pages in this repo, fresh Hello Nsebse data, and the single-file
# Hello IRCTC Railways map from its own site (the Hello-SKS-Apps repo, formerly Hello-IRCTC-railways) (the committed redirect page stays if that download fails).
set -e
cd "$(dirname "$0")/.."
rm -rf _site && mkdir _site
cp -R index.html icons Hello-Nsebse Hello-Swiss-Meter Hello-Spectrum Hello-IRCTC-railways Hello-AI-Learning _site/
touch _site/.nojekyll
python3 scripts/nsebse.py _site/Hello-Nsebse/data.json || echo "::warning::Hello Nsebse data not refreshed"
test -s _site/Hello-Nsebse/data.json || echo "::warning::no Hello Nsebse data at all"
tmp=$(mktemp)
if curl -fsSL --retry 3 -o "$tmp" https://sksSourav.github.io/Hello-SKS-Apps/hello-irctc-railways.html \
   && [ "$(wc -c < "$tmp")" -gt 100000 ]; then
  mv "$tmp" _site/Hello-IRCTC-railways/index.html
else
  echo "::warning::Hello IRCTC Railways download failed, keeping the redirect page"
fi
chmod -R a+rX _site
echo "site in _site/"

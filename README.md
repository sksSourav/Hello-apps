# Hello apps on the web

Source of https://sksSourav.github.io/Hello-apps/ — a landing page, a page for every Hello app with its web edition and downloads, and an AI course:

| Path | What | Where it comes from |
|---|---|---|
| `/` | landing page | `index.html` |
| `/Hello-AI-Learning/` | AI course: 49 chapters in seven parts, plus a glossary | `Hello-AI-Learning/index.html`, with its animations in `play.js` and `play.css`. Tests: [`scripts/ai-course-tests/`](scripts/ai-course-tests/README.md) |
| `/Hello-IRCTC-railways/` | railway map | the single-file build from https://sksSourav.github.io/Hello-SKS-Apps/ (the railway repo, renamed from Hello-IRCTC-railways); downloaded at build time, `Hello-IRCTC-railways/index.html` here is only a redirect fallback. The build adds the bar and a Download button, and moves the map's own corner controls up |
| `/Hello-Space/` | live globe with satellites, sea cables and open science data | `Hello-Space/index.html`, built from `scripts/hello-space/`; what browsers can't read themselves comes from the `hello-space-data` branch, refreshed by `.github/workflows/hello-space-data.yml` |
| `/Hello-Echo-Test/` | times the echo of a random code from cities around the world and draws the likely path | `Hello-Echo-Test/index.html`, a single self-contained page built from `HelloEchoTest/web/` of the private Hello-Android-Apps repo (`node web/build.cjs <this repo>/Hello-Echo-Test`); change it there, not here |
| `/Hello-Nsebse/` | NSE/BSE top movers with next-day ranges | `Hello-Nsebse/index.html` + `data.json` made by `scripts/nsebse.py` (port of the Android app's maths; runs on GitHub Actions after each market day, browsers can't read the bhavcopy files themselves). The iPhone and desktop apps read `data.json` too, so keep its address |
| `/Hello-Swiss-Meter/`, `/Hello-Debloat/` | full web editions | copied from the private Hello-Android-Apps repo by `scripts/sync-web-editions.sh`; change them there, not here |
| `/Hello-WiFi/`, `/Hello-TV/` | smaller web editions: Wi-Fi QR code and speed test; clocks, weather, headlines, rates and calendar | the page here. `Hello-WiFi/qrcode.js` is [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT) |
| `/Hello-Mini-Tools/` | 100 small tools for new everyday problems, each on its own page | the pages here; the list and how it was made: [`Hello-Mini-Tools/README.md`](Hello-Mini-Tools/README.md) |
| `/Hello-Mini-Games/` | 100 short games about being human, each on its own page | the pages here; the list and how it was made: [`Hello-Mini-Games/README.md`](Hello-Mini-Games/README.md) |
| `/Hello-Quantum-Games/` | 53 short games with the rules of quantum physics | the pages here, with the kit of Hello Mini Games; notes: [`Hello-Quantum-Games/README.md`](Hello-Quantum-Games/README.md) |
| `/Hello-AI-Games/` | 54 short games about artificial intelligence: beat it, be it, teach it | the pages here, with the kit of Hello Mini Games; notes: [`Hello-AI-Games/README.md`](Hello-AI-Games/README.md) |
| `/Hello-Quantum/` | 26 quantum experiments as moving 3D models | the pages here; what is real and what is simplified: [`Hello-Quantum/README.md`](Hello-Quantum/README.md) |
| `/Hello-Remote/`, `/Hello-Keyboard/` | demos on a pretend TV and computer; browsers can't do the real thing | the page here |
| `/Hello-Message/` | downloads only | the page here |
| `/hello.css` | the look of the WiFi, TV, Remote, Keyboard and Message pages | `hello.css` |
| `/hello-download.js` | the Download block on every app page, with a platform picker | reads `download/files.json` (file names, sizes, SHA-256); files marked `here` are in `download/files/` (small APKs), the others are assets of the GitHub release named there (`apps-2026-12-21`). For a new version: add the file, update `files.json` and `download/files/SHA256SUMS.txt`, which covers all files |
| `/download/` | the old download page, now a redirect to `/`; the files stay in it | `download/` |
| `/hello-bar.js` | Home, Donate and the online box, bottom right on every page | for donations fill in `QR` and `LINK` at the top. The online number is a simulated part that drifts around 143 plus the real count, and the box says so |
| `/hello-online.js` | counts open tabs over public Nostr relays (list at the top of the file) | `hello-online.js` |
| `/ai/` | the AI model that the Hello-Message Android app downloads: **don't remove it** | [`ai/README.md`](ai/README.md) |

`hello-net.js`, the Messages pop-up, is kept here but is no longer on the site.

No advertisements: Open-Meteo's free weather (railway map, Hello TV, Hello Space) is for sites without them.

Build locally: `scripts/build.sh` (`RAILWAYS=file` uses a local copy of the railway map), then `cd _site && python3 -m http.server`. The workflow in `.github/workflows/pages.yml`
publishes on every push, by hand, weekdays at 7 pm and 9:30 pm IST, and daily at 7:30 am IST.

Every page is a responsive single page. Checked on 2026-12-24 in Chrome at phone (390 x 844), tablet (820 x 1180) and
desktop (1440 x 900) sizes: no sideways scrolling and no page errors. The Android, desktop and
iPhone editions of these apps live in the private Hello-Android-Apps repository; the railway map's own repository is
[Hello-SKS-Apps](https://github.com/sksSourav/Hello-SKS-Apps).

Not investment advice: Hello Nsebse shows ranges from past volatility, not predictions.

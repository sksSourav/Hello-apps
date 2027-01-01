# Hello apps on the web

Source of https://sksSourav.github.io/Hello-apps/ — a landing page, a page for every Hello app with its web edition or its downloads, and an AI course:

| Path | What | Where it comes from |
|---|---|---|
| `/` | landing page | `index.html` |
| `/Hello-AI-Learning/` | AI course: 49 chapters in seven parts, plus a glossary | `Hello-AI-Learning/index.html`, with its animations in `play.js` and `play.css`. Tests: [`scripts/ai-course-tests/`](scripts/ai-course-tests/README.md) |
| `/Hello-IRCTC-railways/` | railway map | the single-file build from https://sksSourav.github.io/Hello-SKS-Apps/ (the railway repo, renamed from Hello-IRCTC-railways); downloaded at build time, `Hello-IRCTC-railways/index.html` here is only a redirect fallback. The build adds the bar and a Download button, and moves the map's own corner controls up. Its backup weather (NOAA GFS) and station forecasts (MET Norway) are `railways-gfs.json` and `railways-met.json` on the `hello-space-data` branch, made by `scripts/railway_weather.py` in the same job as Hello Space's data |
| `/Hello-Space/` | live globe with satellites, sea cables and open science data | `Hello-Space/index.html`, built from `scripts/hello-space/`; what browsers can't read themselves comes from the `hello-space-data` branch, refreshed by `.github/workflows/hello-space-data.yml` |
| `/Hello-Echo-Test/` | times the echo of a random code from cities around the world and draws the likely path | `Hello-Echo-Test/index.html`, a single self-contained page built from `HelloEchoTest/web/` of the private Hello-Android-Apps repo (`node web/build.cjs <this repo>/Hello-Echo-Test`); change it there, not here. Below it are the downloads of the apps |
| `/Hello-Nsebse/` | NSE/BSE top movers with next-day ranges | `Hello-Nsebse/index.html` + `data.json` made by `scripts/nsebse.py` (port of the Android app's maths; runs on GitHub Actions after each market day, browsers can't read the bhavcopy files themselves). Installed copies of the old iPhone and desktop apps still read `data.json`, so keep its address |
| `/Hello-Swiss-Meter/` | demo of the dial with pretend readings; it uses no sensors | copied from the private Hello-Android-Apps repo by `scripts/sync-web-editions.sh`; change it there, not here |
| `/Hello-Remote/`, `/Hello-Keyboard/`, `/Hello-WiFi/`, `/Hello-Debloat/`, `/Hello-TV/` | screenshots, a description and the downloads | the page here. The screenshots were made on an Android emulator and on Linux on 2026-12-26, with a test network and sample data; the Remote widget comes from a phone |
| `/Hello-Core-Banking/` | five real servers of [core-banking](https://github.com/sksSourav/core-banking) in the page, to switch off and damage | `index.html` here; `corebank.wasm.gz`, `worker.js` and `wasm_exec.js` are built by `cmd/corebank-web/build.sh` of core-banking: change them there. No Hello bar here, because its simulated visitor number does not fit a page about exact numbers |
| `/Hello-Mini-Tools/` | 100 small tools for new everyday problems, each on its own page | the pages here; the list and how it was made: [`Hello-Mini-Tools/README.md`](Hello-Mini-Tools/README.md) |
| `/Hello-Games/` | 207 short games in three groups: mini, quantum and AI | the pages here; notes and tests: [`Hello-Games/README.md`](Hello-Games/README.md) |
| `/Hello-Games/hello-kha/` | Hello Kha, a one-tap shadow fighting game | one self-contained page; the shouts are made in the page with Web Audio, no sound files |
| `/Hello-Mini-Games/`, `/Hello-Quantum-Games/`, `/Hello-AI-Games/` | the old addresses of the games | only send people on to Hello Games |
| `/Hello-Quantum/` | 26 quantum experiments as moving 3D models | the pages here; what is real and what is simplified: [`Hello-Quantum/README.md`](Hello-Quantum/README.md) |
| `/Moral-Stories/` | The Golden Mongoose, an illustrated storybook for children: 18 chapters in 8 languages | the page here; `art.js` draws every picture as SVG, `text/<language>.js` holds the words, `audio/<language>/` the recordings. The voices are made by a computer (Piper); the Hindi and Sanskrit voice is CC BY-NC-SA 4.0, so not for commercial use. The translations were written by an AI and no native speaker has checked them |
| `/Hello-Message/` | the web chat (`hello-net.js`) and downloads | the page here |
| `/hello.css` | the look of the WiFi, TV, Remote, Keyboard, Debloat and Message pages | `hello.css` |
| `/hello-download.js` | the Download block on every app page, with a platform picker | reads `download/files.json` (file names, sizes, SHA-256); files marked `here` are in `download/files/` (small APKs and all of Echo Test), the others are assets of the GitHub release named there (`apps-2026-12-21`). For a new version: add the file, update `files.json` and `download/files/SHA256SUMS.txt`, which covers all files |
| `/download/` | the old download page, now a redirect to `/`; the files stay in it | `download/` |
| `/hello-bar.js` | Home, Donate and the online box, bottom right on every page | for donations fill in `QR` and `LINK` at the top. The online number is a simulated part that drifts around 143 plus the real count, and the box says so |
| `/hello-online.js` | counts open tabs over public Nostr relays (list at the top of the file) and tells Hello Space the time zone name of each, for the small crosses there | `hello-online.js` |
| `/ai/` | the AI model that the Hello-Message Android app downloads: **don't remove it** | [`ai/README.md`](ai/README.md) |

`hello-net.js` is the web chat. It is on the Hello-Message page and behind the Message button of Hello Space.
The echo test of Hello Space is `scripts/hello-space/echo.js`, a port of the Hello Echo Test page that draws on the globe of Hello Space.

No advertisements: Open-Meteo's free weather (railway map, Hello Space) is for sites without them.

Build locally: `scripts/build.sh` (`RAILWAYS=file` uses a local copy of the railway map), then `cd _site && python3 -m http.server`. The workflow in `.github/workflows/pages.yml`
publishes on every push, by hand, weekdays at 7 pm and 9:30 pm IST, and daily at 7:30 am IST.

Every page is a responsive single page. Checked on 2026-12-24 in Chrome at phone (390 x 844), tablet (820 x 1180) and
desktop (1440 x 900) sizes: no sideways scrolling and no page errors. The Android, desktop and
iPhone editions of these apps live in the private Hello-Android-Apps repository; the railway map's own repository is
[Hello-SKS-Apps](https://github.com/sksSourav/Hello-SKS-Apps).

Not investment advice: Hello Nsebse shows ranges from past volatility, not predictions.

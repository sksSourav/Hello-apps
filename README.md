# Hello apps on the web

Source of https://sksSourav.github.io/Hello-apps/ — a landing page and the web editions of two Hello apps and an AI course:

| Path | What | Where it comes from |
|---|---|---|
| `/` | landing page | `index.html` |
| `/Hello-IRCTC-railways/` | railway map | the single-file build from https://sksSourav.github.io/Hello-SKS-Apps/ (the railway repo, renamed from Hello-IRCTC-railways); downloaded at build time, `Hello-IRCTC-railways/index.html` here is only a redirect fallback |
| `/Hello-Nsebse/` | NSE/BSE top movers with next-day ranges | `Hello-Nsebse/index.html` + `data.json` made by `scripts/nsebse.py` (port of the Android app's maths; runs on GitHub Actions after each market day, browsers can't read the bhavcopy files themselves) |
| `/download/` | downloads with a platform picker (Android, iPhone / iPad, Windows, macOS, Linux; picked from the visitor's device) | `download/index.html` + `download/files.json` (file names, sizes, SHA-256); files marked `here` are in `download/files/` (small APKs), the others are assets of the GitHub release named in `files.json` (`apps-2026-12-21`). All come from the private Hello-Android-Apps repo (`apks/`, `desktop-installers/`). For a new version: add the file, update `files.json` and `download/files/SHA256SUMS.txt`, which covers all files |
| `/Hello-AI-Learning/` | AI course: 49 chapters in seven parts, plus a glossary | `Hello-AI-Learning/index.html`, a single self-contained page |
| `/hello-net.js` | "Messages" pop-up on every page except the railway map: each open tab sends, receives and repeats short messages, encrypted when a key is set; messages are never saved | `hello-net.js`, one self-contained script; travels over public Nostr relays (list at the top of the file) |
| `/ai/` | the small AI of the Messages pop-up: model parts, engine and worker; the Hello-Message app downloads the model from here too | [`ai/README.md`](ai/README.md) |
| `/hello-donate.js` | "Donate" button with a QR code pop-up on every page (the build adds it to the railway map); for now an empty placeholder | `hello-donate.js`; fill in `QR` and `LINK` at the top to open donations |

Build locally: `scripts/build.sh`, then `cd _site && python3 -m http.server`. The workflow in `.github/workflows/pages.yml`
publishes on every push, by hand, weekdays at 7 pm and 9:30 pm IST, and daily at 7:30 am IST.

Every page is a responsive single page. Checked on 2026-12-20 in Chrome at phone (390 x 844), tablet (820 x 1180),
desktop (1440 x 900) and TV (1920 x 1080) sizes: no sideways scrolling and no page errors. The Android, desktop and
iPhone editions of these apps live in the private Hello-Android-Apps repository; the railway map's own repository is
[Hello-SKS-Apps](https://github.com/sksSourav/Hello-SKS-Apps).

Not investment advice: Hello Nsebse shows ranges from past volatility, not predictions.

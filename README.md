# Hello apps on the web

Source of https://sksSourav.github.io/Hello-apps/ — a landing page and the web editions of three Hello apps:

| Path | What | Where it comes from |
|---|---|---|
| `/` | landing page | `index.html` |
| `/Hello-IRCTC-railways/` | railway map | the single-file build from https://sksSourav.github.io/Hello-SKS-Apps/ (the railway repo, renamed from Hello-IRCTC-railways); downloaded at build time, `Hello-IRCTC-railways/index.html` here is only a redirect fallback |
| `/Hello-Nsebse/` | NSE/BSE top movers with next-day ranges | `Hello-Nsebse/index.html` + `data.json` made by `scripts/nsebse.py` (port of the Android app's maths; runs on GitHub Actions after each market day, browsers can't read the bhavcopy files themselves) |
| `/Hello-AI-Learning/` | AI course: Chapter 0 and lessons 1–10 written, 36 days planned | `Hello-AI-Learning/index.html`, a single self-contained page |
| `/Hello-Swiss-Meter/` | browser sensors | copy of `cross-platform/web/swissmeter` from Hello-Android-Apps: refresh with `scripts/sync-swissmeter.sh` |
| `/Hello-Spectrum/` | redirect | old address, forwards to `/Hello-Swiss-Meter/` |

Build locally: `scripts/build.sh`, then `cd _site && python3 -m http.server`. The workflow in `.github/workflows/pages.yml`
publishes on every push, by hand, weekdays at 7 pm and 9:30 pm IST, and daily at 7:30 am IST.

Not investment advice: Hello Nsebse shows ranges from past volatility, not predictions.

# Hello Games

207 short browser games on one page, in three groups:

| Group | Games | List and notes |
|---|---|---|
| Mini games: about being human | 100 | [`mini/README.md`](mini/README.md) |
| Quantum games: the rules of quantum physics | 53 | [`quantum/README.md`](quantum/README.md) |
| AI games: beat it, be it, teach it | 54 | [`ai/README.md`](ai/README.md) |

Beside them, `hello-kha/` is a fighting game on a page of its own: it isn't in the catalog, and `tests/run.js` doesn't play it.

Plain HTML and JavaScript, no build step, no account, no tracking. Best scores stay in the browser. Open `index.html` through any
web server, for example `python3 -m http.server` in the folder above this one.

- `kit.js`: the list, the page of a game, buttons, drawing boards, sound and scores. Its first lines explain how a game is written
- `catalog.js`: names and texts of the mini games. The quantum and AI games have their texts next to the game, in `N(…)`
- `mini/`, `quantum/`, `ai/`: the games. All files share one page, so a name at the top level of a file must be unique
- `tests/run.js`: a robot plays every game in Chromium, once well and once carelessly, and checks the lists and the old links.
  Run `npm i playwright && node Hello-Games/tests/run.js`; add `--group=ai` or names to test only those. The lowest marks for games
  of luck and drawing are in `tests/min.json`

Addresses: `#mini`, `#quantum` and `#ai` open a group, `#/<game>` opens a game. The old folders `Hello-Mini-Games/`,
`Hello-Quantum-Games/` and `Hello-AI-Games/` only send people on to here.

# Hello Body

A 3D human body to turn, move and zoom. Take off layers, make them glass, cut the body open, pull it apart, search, and tap
any part for its name and one plain line about it. The man has 2,976 parts, the woman 133 larger ones.

- `index.html`, `app.css`, `src/`: the page. `src/main.js` is the viewer, `src/facts.js` the plain names and explanations
- `body.js`: built from `src/` with three.js inside. Run `npm install && npm run build` after a change
- `model/`: the bodies, one file for each layer, made by `scripts/build-model.mjs` (`npm run model`). Sources and licences: [`model/CREDITS.md`](model/CREDITS.md). **The man is CC BY-SA 4.0, the woman CC BY 4.0**, so keep the credits on the page
- `tests/run.js`: opens the page in Chromium and uses it. `npm i playwright && npm test`

Each layer is one mesh. Every point knows the number of its part, and a small texture holds place, colour and visibility for
each part, so thousands of parts need only a few draw calls. Only layers that are shown are downloaded.

# Hello Quantum

26 famous quantum experiments as moving 3D models. You can turn them, zoom in, stop the time, and change the experiment.

- **Waves and particles:** double slit, one photon on two paths, quantum eraser, bomb tester, electron rings, Aharonov–Bohm
- **Light:** photoelectric effect, laser, three polarising filters, Hong–Ou–Mandel, Compton
- **Atoms and matter:** hydrogen clouds, hydrogen lines, tunnelling, electron in a box, superconductor, Bose–Einstein condensate, Franck–Hertz
- **Spin:** Stern–Gerlach, the neutron that must turn twice
- **Linked particles:** Bell test, teleportation, secret key (BB84)
- **Looking changes things:** Schrödinger’s cat, qubit, quantum Zeno effect

## How it is made

`src/kit.js` is the shared stage: lights, dots, labels, sliders and charts. Each experiment is one object in `src/waves.js`, `src/matter.js` or `src/info.js`. `src/main.js` is the gallery and the viewer. The only library is three.js (MIT licence).

```
npm install
npm run build              # writes quantum.js
npm test                   # needs Playwright with Chromium
node tests/thumbs.mjs      # takes the small pictures again
```

## What is real, and what is not

- The chances, patterns, energies and wavelengths come from the usual formulas. Tunnelling solves the Schrödinger equation while you watch. `npm test` compares what the page counts with the formulas.
- Sizes, speeds and colours are changed so that you can see something. Each experiment says what is simplified.
- The texts were written with an AI and have not been checked by a physicist.

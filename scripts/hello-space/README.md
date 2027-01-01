# Hello Space

`Hello-Space/index.html` is built from the files here: `node scripts/hello-space/build.cjs`. Change `page.html`, not the built page.

- `land.json`: coastlines (Natural Earth), made by `land.cjs`
- `detail.cjs`: makes `Hello-Space/detail.json` (finer coasts, borders, place names, Natural Earth), fetched when a visitor zooms in
- `zones.json`: main city of every time zone (public domain tz database), made by `zones.py`. Used for the first location guess and for the crosses of other visitors, whose time zone comes from `/hello-online.js`
- `models.json`: NASA 3D models, simplified by `make-models.mjs`
- `seti.json`: Breakthrough Listen stars and spectra, made by `make-seti-1.py` and `make-seti-2.py`
- `../hello_space.py`: copies the sources browsers can't read (NDBC buoys, SatNOGS stations, GCN circulars, FIRMS fires, JPL fireballs and passing asteroids, Sensor.Community fine dust, English flood warnings, weather warnings for aircraft, openSenseMap home weather stations, the lists of USGS volcano and NOAA buoy cameras, and NOAA's GFS wind and wave maps, which need `pip install numpy eccodes`). The workflow
  `hello-space-data.yml` runs it every few hours and puts `relay.json` on the `hello-space-data` branch, where the page reads it.

- `echo.js`: the echo test, ported from the Hello Echo Test page. It draws on this page's globe and uses its sea cables. While it is open, nothing else is
  drawn, so that drawing doesn't disturb the measured times

The Message button loads `/hello-net.js`, the same chat as on the Hello-Message page.

The visitor's location is never put in a request. INTERMAGNET is a link only, because its data is for non-commercial use.

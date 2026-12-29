// Makes Hello-Space/detail.json, the finer map that the page fetches when you zoom in: coastlines and borders from Natural Earth
// 1:50m (npm world-atlas, through topojson-client) and place names from Natural Earth 1:10m. All public domain.
// Use: node detail.cjs <folder with node_modules> <ne_10m_populated_places_simple.geojson>
const fs = require("fs"), M = process.argv[2] + "/", t = require(M + "topojson-client"), w = require(M + "world-atlas/countries-50m.json"), l = require(M + "world-atlas/land-50m.json");
const pack = p => { let x = 0, y = 0; return p.flatMap(([a, b]) => { const u = Math.round(a * 100), v = Math.round(b * 100), o = [u - x, v - y]; x = u; y = v; return o; }); }; // hundredths of a degree, each as the step from the one before
const land = []; for (const g of t.feature(l, l.objects.land).features) for (const p of g.geometry.type === "Polygon" ? [g.geometry.coordinates] : g.geometry.coordinates) if (p[0].length > 5) land.push(pack(p[0].slice(0, -1)));
const borders = []; for (const p of t.mesh(w, w.objects.countries, (a, b) => a !== b).coordinates) for (let k = 0; k < p.length - 1; k += 40) borders.push(pack(p.slice(k, k + 41)));
const cities = JSON.parse(fs.readFileSync(process.argv[3])).features.map(f => f.properties).sort((a, b) => a.scalerank - b.scalerank || b.pop_max - a.pop_max).map(p => [p.name, +p.latitude.toFixed(2), +p.longitude.toFixed(2), p.scalerank]);
fs.writeFileSync(__dirname + "/../../Hello-Space/detail.json", JSON.stringify({ land, borders, cities })); console.log(land.length, borders.length, cities.length);

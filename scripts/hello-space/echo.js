// The echo test of Hello Space: times the echo of a random code from cities around the world and draws the likely paths on the globe of page.html, which
// shares its cables and its drawing helpers. build.cjs puts this file into the page. It came from HelloEchoTest/web/ of the private Hello-Android-Apps
// repo; the installed apps are still built from there.
const echo = (() => {
const $box = document.getElementById("echobox"), $ = id => document.getElementById("e-" + id);
const COL = { radio:"#f5a524", land:"#b3a1ff", sea:"#4cb8f5", sat:"#ff7db8" };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const tag = m => el("span", m ? "Measured" : "Estimated", "tag " + (m ? "m" : "e"));
const round = n => (n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100).toLocaleString();
const msText = n => n < 10 ? n.toFixed(1) : String(Math.round(n));

// ---------- places ----------
// Big cities, with their country. Used for the first guess and as the likely place where your provider joins the internet.
const CITIES = [["Amsterdam",52.37,4.9,"NL"],["London",51.5,-.12,"GB"],["Paris",48.86,2.35,"FR"],["Frankfurt",50.11,8.68,"DE"],["Madrid",40.4,-3.7,"ES"],["Milan",45.46,9.19,"IT"],["Stockholm",59.33,18.07,"SE"],["Oslo",59.9,10.75,"NO"],["Warsaw",52.23,21,"PL"],["Vienna",48.2,16.37,"AT"],["Istanbul",41,29,"TR"],["Cairo",30,31.2,"EG"],["Lagos",6.5,3.4,"NG"],["Nairobi",-1.3,36.8,"KE"],["Cape Town",-33.9,18.4,"ZA"],["Johannesburg",-26.2,28.05,"ZA"],["Dubai",25.2,55.3,"AE"],["Delhi",28.6,77.2,"IN"],["Mumbai",19.1,72.9,"IN"],["Kolkata",22.6,88.4,"IN"],["Chennai",13.1,80.3,"IN"],["Bengaluru",13,77.6,"IN"],["Hyderabad",17.4,78.5,"IN"],["Singapore",1.35,103.8,"SG"],["Bangkok",13.75,100.5,"TH"],["Hong Kong",22.3,114.2,"HK"],["Seoul",37.57,126.98,"KR"],["Tokyo",35.7,139.7,"JP"],["Sydney",-33.9,151.2,"AU"],["Perth",-31.95,115.86,"AU"],["Auckland",-36.8,174.8,"NZ"],["Honolulu",21.3,-157.9,"US"],["Seattle",47.6,-122.3,"US"],["Los Angeles",34,-118.2,"US"],["Denver",39.7,-105,"US"],["Dallas",32.8,-96.8,"US"],["Chicago",41.9,-87.6,"US"],["New York",40.7,-74,"US"],["Miami",25.8,-80.2,"US"],["Toronto",43.7,-79.4,"CA"],["Vancouver",49.3,-123.1,"CA"],["Mexico City",19.4,-99.1,"MX"],["Bogota",4.7,-74.1,"CO"],["Lima",-12,-77,"PE"],["Santiago",-33.45,-70.7,"CL"],["Sao Paulo",-23.5,-46.6,"BR"],["Fortaleza",-3.7,-38.5,"BR"],["Reykjavik",64.1,-21.9,"IS"]].map(([name, lat, lon, cc]) => ({ name, lat, lon, cc, v:vec(lat, lon) }));
// Amazon data centres that answer any web page. The dot is the city or area Amazon names, not the building.
const T = [["Frankfurt",50.11,8.68,"eu-central-1"],["Dublin",53.35,-6.26,"eu-west-1"],["Stockholm",59.33,18.07,"eu-north-1"],["Virginia",38.95,-77.45,"us-east-1"],["Oregon",45.8,-119.7,"us-west-2"],["Montreal",45.5,-73.57,"ca-central-1"],["Querétaro",20.59,-100.39,"mx-central-1"],["São Paulo",-23.55,-46.63,"sa-east-1"],["Cape Town",-33.92,18.42,"af-south-1"],["Dubai",25.2,55.3,"me-central-1"],["Mumbai",19.08,72.88,"ap-south-1"],["Singapore",1.35,103.82,"ap-southeast-1"],["Hong Kong",22.32,114.17,"ap-east-1"],["Seoul",37.57,126.98,"ap-northeast-2"],["Tokyo",35.68,139.69,"ap-northeast-1"],["Sydney",-33.87,151.21,"ap-southeast-2"],["Auckland",-36.85,174.76,"ap-southeast-6"]].map(([name, lat, lon, id]) => ({ name, lat, lon, id, v:vec(lat, lon), host:`dynamodb.${id}.amazonaws.com`, rtt:null, state:"", pick:0 }));
const ECHO = [{ name:"Postman", url:"wss://ws.postman-echo.com/raw" }, { name:"websocket.org", url:"wss://echo.websocket.org" }];

const mix = (a, b, t) => { const w = ang(a, b), s = Math.sin(w); return w < 1e-6 ? a : [0, 1, 2].map(i => (a[i] * Math.sin((1 - t) * w) + b[i] * Math.sin(t * w)) / s); };
// Shortest way from a to b over these cables and straight lines on land. ban = cables not to use. Gives a list of legs, or null.
function route(a, b, ban = []) {
  const ra = region(a), rb = region(b), best = {}, todo = new Set(Object.keys(NODE)); if (ra === rb) return [{ kind:"land", p:line(a, b) }];
  let end = null, endD = Infinity;
  for (const k in NODE) best[k] = { d:NODE[k].r === ra ? ang(a, NODE[k].v) * 6371 * 1.2 : Infinity };
  while (todo.size) { let k = null; for (const j of todo) if (k === null || best[j].d < best[k].d) k = j; todo.delete(k); if (best[k].d >= endD) break;
    if (NODE[k].r === rb) { const d = best[k].d + ang(NODE[k].v, b) * 6371 * 1.2; if (d < endD) { endD = d; end = k; } }
    for (const [j, d, p, c] of NODE[k].to) if (!ban.includes(c) && best[k].d + d < best[j].d) best[j] = { d:best[k].d + d, from:k, p, c }; }
  if (!end) return null;
  const legs = [{ kind:"land", p:line(NODE[end].v, b) }]; let k = end;
  while (best[k].from) { legs.unshift({ kind:best[k].c ? "sea" : "land", name:best[k].c, p:best[k].p }); k = best[k].from; }
  legs.unshift({ kind:"land", p:line(a, NODE[k].v) });
  // join neighbours of the same kind
  const out = []; for (const l of legs) { const z = out.at(-1); if (z && z.kind === l.kind && z.name === l.name) z.p = [...z.p, ...l.p.slice(1)]; else out.push({ ...l }); }
  return out;
}

// ---------- the likely path from you to a city ----------
let me = { lat:0, lon:0, v:vec(0, 0) }, link = "home", on = false, showSea = true, solo = null, run = null, busy = false, echoes = [], trace = null, aim = null;
const LEO = 550, GEO = 35786, GEO_R = high; // km up; and where the high orbit is drawn, squeezed to fit
const nearest = (v, list = CITIES) => list.reduce((a, b) => ang(v, b.v) < ang(v, a.v) ? b : a);
function access() {
  const hub = nearest(me.v), d = ang(me.v, hub.v) * 6371;
  if (link === "leo" || link === "geo") {
    const down = d > 800 && link === "leo" ? mix(me.v, hub.v, 800 / d) : hub.v, up = link === "leo" ? mix(me.v, down, .5) : vec(0, Math.round(me.lon / 5) * 5), h = link === "leo" ? 1 + LEO / 6371 : GEO_R, n = 12;
    const w1 = ang(me.v, up), w2 = ang(up, down), slant = (w, a) => Math.sqrt(6371 ** 2 + (6371 + a) ** 2 - 2 * 6371 * (6371 + a) * Math.cos(w)), alt = link === "leo" ? LEO : GEO;
    const p = [], r = []; for (let k = 0; k <= n; k++) { p.push(mix(me.v, up, k / n)); r.push(1 + (h - 1) * k / n); } for (let k = 1; k <= n; k++) { p.push(mix(up, down, k / n)); r.push(h - (h - 1) * k / n); }
    return { hub, start:down, sat:{ v:up, h }, legs:[{ kind:"sat", p, r, ms:2 * (slant(w1, alt) + slant(w2, alt)) / 299.79 }] };
  }
  return { hub, start:me.v, legs:[] };
}
function plan(t) {
  const a = access(), near = !a.sat && ang(me.v, a.hub.v) * 6371 < 700 && ang(me.v, t.v) > ang(me.v, a.hub.v), from = near ? a.hub.v : a.start, head = near ? [...a.legs, { kind:"land", p:line(me.v, a.hub.v), home:true }] : a.legs;
  const ways = [], ban = []; for (let k = 0; k < 4 && ways.length < 3; k++) { const r = route(from, t.v, ban); if (!r) break; ways.push(r); const sea = r.filter(l => l.kind === "sea").sort((x, y) => km(y.p) - km(x.p)); if (!sea.length) break; ban.push(sea[0].name); }
  return ways.map(r => way([...head, ...r], a, t));
}
function way(list, a, t) {
  list = list.reduce((o, l) => { const z = o.at(-1); if (z && !z.home && !l.home && l.kind !== "sat" && z.kind === l.kind && z.name === l.name) z.p = [...z.p, ...l.p.slice(1)]; else o.push({ ...l }); return o; }, []);
  const legs = list.filter(l => l.kind === "sat" || km(l.p) > 1), glass = legs.filter(l => l.kind !== "sat").reduce((s, l) => s + km(l.p), 0), air = legs.filter(l => l.ms).reduce((s, l) => s + l.ms, 0);
    const pts = []; for (const l of legs) l.p.forEach((v, k) => pts.push({ v, r:l.r ? l.r[k] : 1.003, kind:l.kind })); if (!pts.length) pts.push({ v:me.v, r:1.003, kind:"land" }, { v:t.v, r:1.003, kind:"land" });
    const at = [0]; for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + Math.hypot(...[0, 1, 2].map(i => pts[k].v[i] * pts[k].r - pts[k - 1].v[i] * pts[k - 1].r)));
    return { legs, pts, at, km:glass, min:glass / 100 + air, hub:a.hub, sat:a.sat, via:[...new Set(legs.filter(l => l.kind === "sea").map(l => l.name))] }; }
// Light in glass: 200 km a millisecond, so there and back is 100 km for each millisecond.
const bird = t => ang(me.v, t.v) * 6371 / 100;
const tooFast = t => t.rtt != null && t.rtt < bird(t) * .98 - 1;
function best(t) { if (!t.ways) { t.ways = plan(t); t.pick = 0; if (t.rtt != null) { const k = t.ways.findIndex(w => w.min <= t.rtt); if (k > 0) t.pick = k; } } return t.ways[t.pick]; }
const replan = () => { for (const t of T) t.ways = null; };

function stroke(list, close) { g.beginPath(); let on = false; for (const p of list) { if (seen(p)) { on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true; } else on = false; } if (close) g.closePath(); g.stroke(); }
function spot(w, t) { const d = t * w.at.at(-1); let k = 1; while (k < w.at.length - 1 && w.at[k] < d) k++; const f = (d - w.at[k - 1]) / (w.at[k] - w.at[k - 1] || 1), a = w.pts[k - 1], b = w.pts[k]; return view([0, 1, 2].map(i => a.v[i] + (b.v[i] - a.v[i]) * f), a.r + (b.r - a.r) * f); }
function drawWay(w, strong) { g.lineWidth = strong ? 2.6 : 1.3; g.globalAlpha = strong ? 1 : .55; g.setLineDash(strong ? [7, 4] : [4, 4]); for (const l of w.legs) { g.strokeStyle = COL[l.kind]; const p = l.p.map((v, k) => view(v, l.r ? l.r[k] : 1.003)); if (l.r) { stroke(p.slice(0, 13)); stroke(p.slice(12).reverse()); } else stroke(p); } g.setLineDash([]); g.globalAlpha = 1; }
// A ring of all points at one distance from you: the farthest an echo can have gone.
function ring(d) { const w = d / 6371; if (w > 3) return; const e = Math.abs(me.v[1]) > .9 ? [1, 0, 0] : [0, 1, 0], n = Math.hypot(...[0, 1, 2].map(i => e[i] - me.v[i] * dot(e, me.v))), a = [0, 1, 2].map(i => (e[i] - me.v[i] * dot(e, me.v)) / n), b = [me.v[1] * a[2] - me.v[2] * a[1], me.v[2] * a[0] - me.v[0] * a[2], me.v[0] * a[1] - me.v[1] * a[0]], p = [];
  for (let k = 0; k <= 90; k++) { const q = k / 90 * 2 * Math.PI, c = Math.cos(q) * Math.sin(w), s = Math.sin(q) * Math.sin(w); p.push(view([0, 1, 2].map(i => me.v[i] * Math.cos(w) + a[i] * c + b[i] * s), 1.002)); } g.strokeStyle = "#8f9aa3"; g.lineWidth = 1.4; stroke(p); }
// a name next to its dot; when there is no room, farther away with a thin line back to the dot
function label(text, p, boxes, bold) {
  g.font = `${bold ? "600 14px" : "13px"} Roboto, system-ui, sans-serif`; const w = g.measureText(text).width + 10, near = [[8, -20], [8, 4], [-w - 8, -20], [-w - 8, 4], [-w / 2, -28], [-w / 2, 10]], far = [];
  for (let d = 30; d < 170; d += 14) for (let k = 0; k < 16; k++) { const a = Math.cos(k * Math.PI / 8), b = Math.sin(k * Math.PI / 8); far.push([a * d - w * (1 - a) / 2, b * d - 10]); }
  const all = [...near.map(n => [...n, true]), ...far]; for (const strict of [true, false]) for (const [dx, dy, close] of all) {
    const x = p[0] + dx, y = p[1] + dy; if (x < 2 || x + w > W - 2 || y < 2 || y > H - 20 || boxes.some(b => x < b[0] + b[2] && b[0] < x + w && y < b[1] + b[3] && b[1] < y + 20)) continue;
    if (!close) {
      const ex = Math.max(x, Math.min(p[0], x + w)), ey = Math.max(y, Math.min(p[1], y + 19)), hit = b => !(p[0] > b[0] && p[0] < b[0] + b[2] && p[1] > b[1] && p[1] < b[1] + b[3]) && [.1, .2, .3, .4, .5, .6, .7, .8, .9].some(k => { const u = p[0] + (ex - p[0]) * k, v = p[1] + (ey - p[1]) * k; return u > b[0] && u < b[0] + b[2] && v > b[1] && v < b[1] + b[3]; });
      if (strict && boxes.some(hit)) continue; g.strokeStyle = "#ededed"; g.lineWidth = 1; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(ex, ey); g.stroke();
    }
    boxes.push([x, y, w, 20]);
    g.fillStyle = "#000000b8"; g.fillRect(x, y, w, 19); g.fillStyle = "#ededed"; g.textAlign = "left"; g.fillText(text, x + 5, y + 14.5); return true;
  }
}
const SLOW = 20; // replay speed: one real millisecond takes this many
// The echoes, on the globe that draw() in page.html has just drawn.
function draw(now) {
  if (drag) aim = null; if (aim) { const f = still ? 1 : .12, d = wrap(aim[1] - lon0), e = wrap(aim[0] - lat0); lon0 = wrap(lon0 + d * f); lat0 = wrap(lat0 + e * f); if (Math.abs(d) + Math.abs(e) < .2) aim = null; }
  const p0 = $box.getBoundingClientRect(), got = T.filter(t => t.rtt != null), m = view(me.v, 1.003), boxes = [[0, 0, W, head], [p0.left, p0.top, p0.width, p0.height]], q = run ? (now - run) / SLOW : Infinity; if (m[2] > 0) boxes.push([m[0] - 14, m[1] - 14, 28, 28]);
  if (solo) { if (solo.rtt != null) ring(solo.rtt * 100); drawWay(best(solo), true); } else { for (const t of got) drawWay(best(t), false); }
  if (trace && trace.t === solo && trace.spots) for (const h of trace.spots) { const p = view(h.v, 1.004); if (p[2] > 0) { g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.strokeStyle = "#4cc38a"; g.lineWidth = 2.5; g.stroke(); } }
  const s = (solo ? best(solo) : best(T[0])).sat; if (s) { const p = view(s.v, s.h); if (seen(p)) { g.fillStyle = COL.sat; g.fillRect(p[0] - 4, p[1] - 4, 8, 8); g.fillRect(p[0] - 13, p[1] - 2, 7, 4); g.fillRect(p[0] + 6, p[1] - 2, 7, 4); } }
  // the echoes: white dots go out, coloured dots come back, at one twentieth of the real speed
  let flying = false;
  if (run) for (const t of solo ? [solo] : got) { if (t.rtt == null) continue; const w = best(t), span = Math.max(t.rtt, 25), k0 = q / span; if (k0 < 1.12) flying = true;
    for (let k = 7; k >= 0; k--) { const f = k0 - k * .014; if (f < 0 || f > 1) continue; const back = f > .5, p = spot(w, back ? 2 - 2 * f : 2 * f); if (!seen(p)) continue; g.beginPath(); g.arc(p[0], p[1], k ? 2.1 : 3.8, 0, 7); g.fillStyle = back ? "#4cc38a" : "#fff"; g.globalAlpha = 1 - k * .1; g.fill(); g.globalAlpha = 1; } }
  if (run && !flying) { run = null; $("replay").disabled = false; }
  if (busy && !still && m[2] > 0) for (const d of [0, .5]) { const k = (now / 1500 + d) % 1; g.beginPath(); g.arc(m[0], m[1], 8 + k * R * .5, 0, 7); g.strokeStyle = "#fff"; g.globalAlpha = (1 - k) * .7; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1; }
  // cities
  if (!solo) for (const t of T) { const p = view(t.v, 1.003); if (p[2] > 0) boxes.push([p[0] - 7, p[1] - 7, 14, 14]); }
  for (const t of [...T].sort((a, b) => (b === solo) - (a === solo) || (a.rtt ?? 1e9) - (b.rtt ?? 1e9))) { const p = view(t.v, 1.003); if (p[2] <= 0) continue; const home = t.rtt != null && (!run || q >= Math.max(t.rtt, 25)); g.beginPath(); g.arc(p[0], p[1], t === solo ? 5 : 3.6, 0, 7); g.fillStyle = home ? "#4cc38a" : t.state === "lost" ? "#ff6b70" : "#c9d2d8"; g.fill(); if (!solo || t === solo) label(t.name + (home ? ` ${msText(t.rtt)} ms` : ""), p, boxes, t === solo); }
  // you
  if (m[2] > 0) { for (const [w, c] of [[6, "#000000aa"], [3, "#ff3b40"]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(m[0] - 11, m[1]); g.lineTo(m[0] + 11, m[1]); g.moveTo(m[0], m[1] - 11); g.lineTo(m[0], m[1] + 11); g.stroke(); }
    if (link === "cell") { const x = m[0] + 20, y = m[1] - 6; g.strokeStyle = COL.radio; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y + 14); g.lineTo(x, y - 4); g.lineTo(x + 5, y + 14); g.stroke(); for (const r of [5, 9]) { g.beginPath(); g.arc(x, y - 4, r, -2.4, -.7); g.stroke(); } } }
}

// ---------- measuring ----------
const wait = ms => new Promise(r => setTimeout(r, ms));
async function knock(t) { // one request opens the line; the next ones are timed on the open line, so each is about one trip there and back
  const times = []; t.sent = 0;
  for (let k = 0; k < 5; k++) { const a = performance.now(); try { const r = await fetch(`https://${t.host}/ping?x=${Math.random().toString(36).slice(2)}`, { cache:"no-store", credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(6000) }); await r.text(); if (!r.ok) throw 0; if (k) times.push(performance.now() - a); } catch { if (!k) break; } if (k) t.sent++; }
  if (times.length) { t.rtt = Math.min(...times); t.worst = Math.max(...times); t.back = times.length; t.state = "ok"; } else { t.rtt = null; t.state = "lost"; }
  t.ways = null; list();
}
function shout(e, msg) { // sends the message itself, three times, and only counts an exact copy
  return new Promise(done => { const out = { name:e.name, sent:0, back:0, rtt:null }; let ws, a, body, over = false; const end = () => { if (over) return; over = true; clearTimeout(stop); try { ws.close(); } catch {} done(out); }, stop = setTimeout(end, 9000);
    const next = () => { if (out.sent === 3) return end(); body = `${msg} #${out.sent + 1}`; out.sent++; a = performance.now(); ws.send(body); };
    try { ws = new WebSocket(e.url); } catch { return end(); } ws.onopen = next; ws.onerror = ws.onclose = end;
    ws.onmessage = m => { if (m.data !== body) return; const d = performance.now() - a; out.back++; out.rtt = Math.min(out.rtt ?? 1e9, d); next(); }; });
}
const goes = on => { for (const b of [$("go")]) { b.disabled = on; b.textContent = on ? "Listening…" : "New burst"; } };
async function burst() {
  if (busy) return; const msg = code(); $("code").textContent = msg; busy = true; run = null; trace = null; solo = null; echoes = []; goes(true); $("replay").disabled = true;
  for (const t of T) { t.rtt = null; t.state = "wait"; t.ways = null; } detail(); list(); caught(); say("Burst sent", "Each answer is timed as it comes back."); aim = [Math.max(-35, Math.min(35, me.lat * .6)), me.lon];
  await Promise.all([...ECHO.map(e => shout(e, msg).then(r => { echoes.push(r); caught(msg); })), (async () => { const todo = [...T]; await Promise.all(Array.from({ length:6 }, async () => { while (todo.length) await knock(todo.shift()); })); })()]);
  busy = false; goes(false); list(); caught(msg);
  const got = T.filter(t => t.rtt != null); if (!got.length) return say("Nothing came back", "No city answered. You may be offline, or something blocks these addresses.");
  play(); summary();
}
function play() { run = still ? null : performance.now(); $("replay").disabled = !!run; }
function summary() {
  const got = T.filter(t => t.rtt != null).sort((a, b) => a.rtt - b.rtt); if (!got.length) return; const f = got[0], odd = got.filter(tooFast), slow = got.at(-1);
  if (odd.length) return say("Your cross seems to be in the wrong place", `${odd[0].name} answered in ${msText(odd[0].rtt)} ms, too fast for that distance. You may be on a VPN, or your device does not know its place.`);
  if (link === "geo" && f.rtt < 477) return say("This is not a high orbit satellite", `${f.name} answered in ${msText(f.rtt)} ms. Up and down to a high orbit alone takes 477 ms.`);
  if (link !== "geo" && f.rtt > 477) return say("You may be on a high orbit satellite", `Even the fastest answer took ${msText(f.rtt)} ms, which is long enough for one. A slow line can do the same.`);
  say(`${got.length} of ${T.length} cities answered`, `Fastest ${f.name}, ${msText(f.rtt)} ms. Slowest ${slow.name}, ${msText(slow.rtt)} ms. Shown ${SLOW} times slower than real.`);
}
function caught(msg) {
  const box = $("caught"); box.replaceChildren(); if (!msg) return;
  for (const e of echoes) { const p = el("p", null, "say"); if (!e.back) p.style.setProperty("--c", "#ff6b70"); const h = el("b", e.back ? `Caught: ${msg}` : `No echo from ${e.name}`); p.append(h, el("span", e.back ? `${e.name} sent it back unchanged ${e.back} of ${e.sent} times, fastest ${msText(e.rtt)} ms. That server is within ${round(e.rtt * 100)} km of you by cable.` : "The service did not answer. The cities below are a separate test.", "dim")); h.style.display = "block"; h.style.overflowWrap = "anywhere"; box.append(p); }
}

// ---------- panels ----------
function say(a, b) { $("info").replaceChildren(el("b", a), document.createTextNode(b)); }
function list() {
  const got = T.filter(t => t.rtt != null), top = Math.max(1, ...got.map(t => t.rtt)), order = [...T].sort((a, b) => (a.rtt ?? 1e6 + bird(a)) - (b.rtt ?? 1e6 + bird(b)));
  $("list").replaceChildren(...order.map(t => { const b = el("button", null, "row"); b.setAttribute("aria-pressed", t === solo); b.append(el("b", t.name), el("span", t.rtt != null ? `${msText(t.rtt)} ms` : t.state === "wait" ? "listening" : t.state === "lost" ? "no answer" : "", "num"));
    if (t.rtt != null) { const k = el("div", null, "track"), i = el("i"); i.style.width = t.rtt / top * 100 + "%"; k.append(i); b.append(k); }
    const w = best(t); b.append(el("span", w.via.length ? "Likely by " + w.via.join(", ") : w.sat ? "Likely by satellite, then land" : "Likely over land", "dim")); b.onclick = () => choose(solo === t ? null : t); return b; }));
  if (got.length || busy) { $("sum").textContent = `${got.length} of ${T.length} cities answered`; $("sumText").textContent = "Tap a city to see its path. The time is there and back."; }
}
function choose(t) {
  solo = t; if (t) { const d = ((t.lon - me.lon + 540) % 360) - 180, w = best(t), mid = spotV(w); aim = [Math.max(-60, Math.min(60, Math.asin(mid[1]) / RAD)), Math.abs(d) < 5 ? t.lon : Math.atan2(mid[0], mid[2]) / RAD]; say(`You to ${t.name}`, t.rtt != null ? `${msText(t.rtt)} ms there and back, measured. The path is an estimate.` : "This is the likely path. Send a burst to measure the time."); if (t.rtt != null && !busy) play(); $box.scrollTop = 0; } else summary();
  list(); detail();
}
const spotV = w => { const s = w.pts.reduce((a, p) => [a[0] + p.v[0], a[1] + p.v[1], a[2] + p.v[2]], [0, 0, 0]), n = Math.hypot(...s) || 1; return s.map(x => x / n); };
const WORDS = { home:["Your Wi-Fi or cable, then your street", "radio", "From your device to your provider. Too small to see on the globe."], cell:["Radio to a cell tower", "radio", "Usually a few kilometres or less. " + "A web page cannot see which tower."] };
function steps(w, t) {
  const s = [["You", "#ff3b40", ""]]; if (WORDS[link]) s.push([WORDS[link][0], COL.radio, WORDS[link][2]]);
  for (const l of w.legs) { const d = `about ${round(km(l.p))} km`;
    if (l.kind === "sat") s.push([link === "leo" ? "Up to a low satellite and down" : "Up to a high satellite and down", COL.sat, `${link === "leo" ? "550" : "35,786"} km up. The trip up, down and back takes at least ${Math.round(l.ms)} ms.`]);
    else if (l.home) s.push([`Your provider, probably through ${w.hub.name}`, COL.land, `Land fibre, ${d}.`]);
    else if (l.kind === "sea") s.push([`Sea cable ${l.name}`, COL.sea, d[0].toUpperCase() + d.slice(1) + "."]);
    else s.push(["Land fibre", COL.land, `${d[0].toUpperCase() + d.slice(1)}${km(l.p) > 300 ? ", maybe with short sea crossings" : ""}.`]); }
  s.push([`Data centre, ${t.name} area`, "#4cc38a", "Amazon publishes the city. The answer may take another way back.", t.rtt != null]); return s;
}
const ask1 = (text, go, off) => { const b = el("button", text), d = el("div", null, "btns"); b.type = "button"; b.disabled = !!off; b.onclick = go; d.append(b); return d; };
function detail() {
  const box = $("detail"), t = solo; box.hidden = !t; if (!t) return; const w = best(t), out = [el("h2", `You to ${t.name}`)];
  if (t.rtt != null) {
    const f = el("div", null, "times"); f.append(el("span", "There and back, measured"), el("b", `${msText(t.rtt)} ms`), el("span", "Least time light needs on this path"), el("b", `${msText(w.min)} ms`), el("span", "Answers that came back"), el("b", `${t.back} of ${t.sent}`)); out.push(f);
    const fit = t.ways.filter(x => x.min <= t.rtt).length, bad = tooFast(t), v = el("p", bad ? "Too fast for this distance, so your cross is in the wrong place or you use a VPN." : w.min > t.rtt && w.sat ? "Too fast for a trip by satellite, so you are probably connected another way." : w.min > t.rtt ? "Too fast for this path, so the real one is shorter, probably a cable that is not on this map." : t.rtt > w.min * 2.5 + 30 ? "This path fits, but the time is long. Your data may take a detour, or a slow line adds the rest." : fit > 1 ? `This path fits the time. So do ${fit - 1} other known way${fit > 2 ? "s" : ""}, so it is a good guess, not proof.` : "This path fits the time.", "say"); if (bad || w.min > t.rtt) v.style.setProperty("--c", COL.radio); out.push(v);
  }
  if (t.ways.length > 1) { const b = el("div", null, "btns"); t.ways.forEach((x, k) => { const y = el("button", x.via.join(" + ") || "Over land"); y.type = "button"; y.setAttribute("aria-pressed", k === t.pick); y.onclick = () => { t.pick = k; list(); detail(); if (t.rtt != null) play(); }; b.append(y); }); out.push(b); }
  const o = el("ol"); for (const [a, c, b, m] of steps(w, t)) { const l = el("li"); l.style.setProperty("--c", c); l.append(el("b", a)); if (m) l.append(tag(true)); else if (m == null && c !== "#ff3b40") l.append(tag(false)); if (b) l.append(el("span", b, "dim")); o.append(l); } out.push(o);
  out.push(el("h2", "Real machines on the way")); const mine = trace && trace.t === t ? trace : null;
  if (mine?.hops) {
    out.push(el("p", `${mine.from}Green rings on the globe are machines with a likely place, from their name or a public database. Some may be wrong.`, "dim")); const h = el("ol");
    const rows = []; for (const x of mine.hops) { const key = x.place || (x.ip ? "Place not known" : "No reply"), z = rows.at(-1); z && z.key === key ? z.all.push(x) : rows.push({ key, all:[x] }); }
    for (const { key, all } of rows) { const l = el("li"), x = all.find(q => q.ms != null), nm = all.find(q => q.name || q.ip); l.style.setProperty("--c", all[0].v ? "#4cc38a" : "#777"); l.append(el("b", key), el("span", [all.length > 1 && `${all.length} machines`, nm && (nm.name || nm.ip), x && `${x.over ? "under " : ""}${msText(x.ms)} ms`].filter(Boolean).join(", "), "dim")); l.lastChild.style.overflowWrap = "anywhere"; h.append(l); } out.push(h);
  } else { out.push(el("p", mine?.text || `A web page cannot trace its own path. A volunteer's computer in ${nearest(me.v).cc} can trace the same trip instead.`, "dim")); out.push(ask1(mine?.on ? "Tracing" : "Trace from a computer near me", () => volunteer(t), mine?.on)); }
  box.replaceChildren(...out);
}

// ---------- a real trace, from a volunteer's computer in your country (Globalping), with places from RIPE IPmap ----------
const open = ip => ip && !/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|f[cde])/i.test(ip);
// Network companies put short city codes in machine names, such as ldn-bb1. A code beats the database, which is often wrong for big routers.
const CODES = { London:"ldn lon lhr londen", Slough:"slou", Amsterdam:"adm ams amstnl", Paris:"prs par cdg parsfr", Frankfurt:"ffm fra frnkge", Stockholm:"arn stockholm", Copenhagen:"kbn cph", Hamburg:"hbg ham", Madrid:"mad mdrdsp", Milan:"mil mxp milnit", Marseille:"mrs mrsefr", Dublin:"dub", Warsaw:"waw", Vienna:"vie", "New York":"nyk nyc jfk nycmny", Newark:"ewr nwrknj", Reston:"rest", Ashburn:"ash iad asbnva", Chicago:"chi ord chcgil", Dallas:"dls dfw dllstx", Atlanta:"atl atlnga", Miami:"mia miamfl", Denver:"den", Seattle:"sea sttlwa", "San Jose":"sjo sjc snjsca", "Los Angeles":"lax lsanca", Toronto:"tor yyz", Montreal:"mtl yul", "São Paulo":"gru sao", Mumbai:"bom mumbai", Chennai:"maa", Delhi:"del", Singapore:"snge sin sngpsi", "Hong Kong":"hnk hkg", Tokyo:"tky nrt tokyjp", Seoul:"icn", Sydney:"syd", Auckland:"akl", Dubai:"dxb", "Cape Town":"cpt", Johannesburg:"jnb" };
const SPOT = { Slough:[51.51,-.59], Copenhagen:[55.68,12.57], Hamburg:[53.55,10], Marseille:[43.3,5.37], Newark:[40.73,-74.17], Reston:[38.96,-77.35], Ashburn:[39.04,-77.49], Atlanta:[33.75,-84.39], "San Jose":[37.34,-121.89] };
function byName(name) { const k = (name || "").toLowerCase().split(/[.-]/).slice(0, -2).map(x => x.replace(/\d+$/, "")); for (const [c, w] of Object.entries(CODES)) if (w.split(" ").some(x => k.includes(x))) { const at = SPOT[c], v = at ? vec(...at) : ([...T, ...CITIES].find(q => q.name === c) || {}).v; if (v) return { v, place:c }; } return null; }
async function ask(url, o = {}) { const r = await fetch(url, { signal:AbortSignal.timeout(15000), credentials:"omit", referrerPolicy:"no-referrer", ...o }); if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status:r.status }); return r.json(); }
async function findPlaces(hops, from, t, target) {
    hops.forEach((h, k) => h.far = Math.min(...hops.slice(k).map(x => x.ms ?? Infinity)) * 100 + 100); // a machine cannot be farther than the fastest later answer allows
    const fits = (h, v) => ang(from, v) * 6371 <= h.far;
    await Promise.all(hops.filter(h => open(h.ip)).map(async h => {
      if (h.ip === target) return Object.assign(h, { v:t.v, place:`${t.name}, the data centre` });
      const n = byName(h.name); if (n && fits(h, n.v)) return Object.assign(h, n);
      try { const l = (await ask(`https://ipmap-api.ripe.net/v1/locate/${encodeURIComponent(h.ip)}/best`)).location; if (!l || l.latitude == null) return; const v = vec(+l.latitude, +l.longitude); if (n || !fits(h, v)) return; h.v = v; h.place = [l.cityName, l.countryName].filter(Boolean).join(", "); } catch {} }));
}
async function volunteer(t) {
  const z = trace = { t, on:true, text:"This takes up to half a minute." }, G = "https://api.globalping.io/v1/measurements", cc = nearest(me.v).cc; detail();
  try {
    const post = loc => ask(G, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ type:"mtr", target:t.host, locations:[{ ...loc, limit:1 }] }) });
    const { id } = await post({ country:cc, tags:["eyeball-network"] }).catch(e => { if (e.status === 422) return post({ country:cc }); throw e; });
    let r; for (let k = 0; k < 45; k++) { await wait(1000); r = await ask(`${G}/${id}`); if (r.status !== "in-progress") break; }
    const one = r.results[0]; if (one.result.status !== "finished") throw new Error("trace"); const from = vec(one.probe.latitude, one.probe.longitude);
    const hops = one.result.hops.map(h => ({ ip:h.resolvedAddress, name:h.resolvedHostname, ms:h.stats?.min ?? h.timings?.[0]?.rtt ?? null }));
    await findPlaces(hops, from, t, one.result.resolvedAddress);
    Object.assign(z, { on:false, from:`Traced from a volunteer's computer in ${[one.probe.city, one.probe.country].filter(Boolean).join(", ")}, not from yours. `, hops, spots:hops.filter(h => h.v) });
  } catch (e) { Object.assign(z, { on:false, failed:true, text:e.status === 429 ? "The free hourly limit is used up. Try again later." : e.status === 422 ? `No volunteer in ${cc} is free just now.` : "The trace service could not be reached just now." }); }
  if (trace === z) detail();
}

const code = () => { const a = "ACDEFGHJKLMNPQRTUVWXY3479"; return "HELLO-" + [...crypto.getRandomValues(new Uint8Array(6))].map(b => a[b % a.length]).join(""); };
function net() { const c = navigator.connection, k = c && c.type; if (k === "cellular") { link = $("how").value = "cell"; } $("net").textContent = k === "cellular" ? "Your browser says: mobile data." : k === "wifi" ? "Your browser says: Wi-Fi. It cannot see what comes after the Wi-Fi." : k === "ethernet" ? "Your browser says: network cable." : "Your browser does not say, so please choose."; replan(); }
$("replay").onclick = () => { if (T.some(t => t.rtt != null)) play(); };
$("how").onchange = () => { link = $("how").value; replan(); list(); detail(); summary(); };
function place(lat, lon) { me = { lat, lon, v:vec(lat, lon) }; trace = null; replan(); if (on) { if (!solo) aim = home(); list(); detail(); if (!busy) summary(); } }
const home = () => [Math.max(-35, Math.min(35, me.lat * .6)), me.lon];
$("sea").onclick = () => $("sea").setAttribute("aria-pressed", showSea = !showSea);
$("go").onclick = () => burst();
navigator.connection?.addEventListener?.("change", () => { net(); if (on) { list(); detail(); } });
net();
return {
  get on() { return on; }, get busy() { return busy; }, get sea() { return showSea; }, draw, place,
  // Every opening sends a new burst. While the window is open, the globe shows the echoes only, which also keeps drawing from disturbing the times.
  open(yes) { if (yes === on) return; on = yes; document.body.classList.toggle("echoing", on); size(); if (on) { list(); burst(); } else { run = null; aim = null; } },
  tap(x, y) { const h = T.map(t => { const p = view(t.v); return [p[2] > 0 ? Math.hypot(p[0] - x, p[1] - y) : 99, t]; }).sort((a, b) => a[0] - b[0])[0]; if (h[0] < 20) choose(h[1]); else if (solo) choose(null); },
};
})();

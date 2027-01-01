// The echo test of Hello Space: times the echo of a random code from cities around the world, lists the answers in one notification and draws
// the likely paths over the running globe of page.html, whose cables and drawing helpers it shares. build.cjs puts this file into the page. It came from
// HelloEchoTest/web/ of the private Hello-Android-Apps repo, without the traces and the choice of connection; the installed apps are built from there.
const echo = (() => {
const COL = { land:"#b3a1ff", sea:"#4cb8f5" }, LAST = 15000; // ms until the answers go away by themselves, after the last one or after your last tap on them
const round = n => (n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100).toLocaleString();
const msText = n => n < 10 ? n.toFixed(1) : String(Math.round(n));

// ---------- places ----------
// Big cities, with their country. Used for the first guess and as the likely place where your provider joins the internet.
const CITIES = [["Amsterdam",52.37,4.9,"NL"],["London",51.5,-.12,"GB"],["Paris",48.86,2.35,"FR"],["Frankfurt",50.11,8.68,"DE"],["Madrid",40.4,-3.7,"ES"],["Milan",45.46,9.19,"IT"],["Stockholm",59.33,18.07,"SE"],["Oslo",59.9,10.75,"NO"],["Warsaw",52.23,21,"PL"],["Vienna",48.2,16.37,"AT"],["Istanbul",41,29,"TR"],["Cairo",30,31.2,"EG"],["Lagos",6.5,3.4,"NG"],["Nairobi",-1.3,36.8,"KE"],["Cape Town",-33.9,18.4,"ZA"],["Johannesburg",-26.2,28.05,"ZA"],["Dubai",25.2,55.3,"AE"],["Delhi",28.6,77.2,"IN"],["Mumbai",19.1,72.9,"IN"],["Kolkata",22.6,88.4,"IN"],["Chennai",13.1,80.3,"IN"],["Bengaluru",13,77.6,"IN"],["Hyderabad",17.4,78.5,"IN"],["Singapore",1.35,103.8,"SG"],["Bangkok",13.75,100.5,"TH"],["Hong Kong",22.3,114.2,"HK"],["Seoul",37.57,126.98,"KR"],["Tokyo",35.7,139.7,"JP"],["Sydney",-33.9,151.2,"AU"],["Perth",-31.95,115.86,"AU"],["Auckland",-36.8,174.8,"NZ"],["Honolulu",21.3,-157.9,"US"],["Seattle",47.6,-122.3,"US"],["Los Angeles",34,-118.2,"US"],["Denver",39.7,-105,"US"],["Dallas",32.8,-96.8,"US"],["Chicago",41.9,-87.6,"US"],["New York",40.7,-74,"US"],["Miami",25.8,-80.2,"US"],["Toronto",43.7,-79.4,"CA"],["Vancouver",49.3,-123.1,"CA"],["Mexico City",19.4,-99.1,"MX"],["Bogota",4.7,-74.1,"CO"],["Lima",-12,-77,"PE"],["Santiago",-33.45,-70.7,"CL"],["Sao Paulo",-23.5,-46.6,"BR"],["Fortaleza",-3.7,-38.5,"BR"],["Reykjavik",64.1,-21.9,"IS"]].map(([name, lat, lon, cc]) => ({ name, lat, lon, cc, v:vec(lat, lon) }));
// Amazon data centres that answer any web page. The dot is the city or area Amazon names, not the building.
const T = [["Frankfurt",50.11,8.68,"eu-central-1"],["Dublin",53.35,-6.26,"eu-west-1"],["Stockholm",59.33,18.07,"eu-north-1"],["Virginia",38.95,-77.45,"us-east-1"],["Oregon",45.8,-119.7,"us-west-2"],["Montreal",45.5,-73.57,"ca-central-1"],["Querétaro",20.59,-100.39,"mx-central-1"],["São Paulo",-23.55,-46.63,"sa-east-1"],["Cape Town",-33.92,18.42,"af-south-1"],["Dubai",25.2,55.3,"me-central-1"],["Mumbai",19.08,72.88,"ap-south-1"],["Singapore",1.35,103.82,"ap-southeast-1"],["Hong Kong",22.32,114.17,"ap-east-1"],["Seoul",37.57,126.98,"ap-northeast-2"],["Tokyo",35.68,139.69,"ap-northeast-1"],["Sydney",-33.87,151.21,"ap-southeast-2"],["Auckland",-36.85,174.76,"ap-southeast-6"]].map(([name, lat, lon, id]) => ({ name, lat, lon, id, v:vec(lat, lon), host:`dynamodb.${id}.amazonaws.com`, rtt:null, state:"", pick:0 }));
const ECHO = { name:"Postman", url:"wss://ws.postman-echo.com/raw" };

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
let me = { lat:0, lon:0, v:vec(0, 0) }, on = false, busy = false, solo = null, run = null, until = 0;
const nearest = v => CITIES.reduce((a, b) => ang(v, b.v) < ang(v, a.v) ? b : a);
function plan(t) {
  const hub = nearest(me.v), near = ang(me.v, hub.v) * 6371 < 700 && ang(me.v, t.v) > ang(me.v, hub.v), from = near ? hub.v : me.v, first = near ? [{ kind:"land", p:line(me.v, hub.v), home:true }] : [];
  const ways = [], ban = []; for (let k = 0; k < 4 && ways.length < 3; k++) { const r = route(from, t.v, ban); if (!r) break; ways.push(r); const sea = r.filter(l => l.kind === "sea").sort((x, y) => km(y.p) - km(x.p)); if (!sea.length) break; ban.push(sea[0].name); }
  return ways.map(r => way([...first, ...r], t));
}
function way(list, t) {
  list = list.reduce((o, l) => { const z = o.at(-1); if (z && !z.home && !l.home && z.kind === l.kind && z.name === l.name) z.p = [...z.p, ...l.p.slice(1)]; else o.push({ ...l }); return o; }, []);
  const legs = list.filter(l => km(l.p) > 1), glass = legs.reduce((s, l) => s + km(l.p), 0);
    const pts = []; for (const l of legs) l.p.forEach((v, k) => pts.push({ v, r:1.003, kind:l.kind })); if (!pts.length) pts.push({ v:me.v, r:1.003, kind:"land" }, { v:t.v, r:1.003, kind:"land" });
    const at = [0]; for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + Math.hypot(...[0, 1, 2].map(i => pts[k].v[i] * pts[k].r - pts[k - 1].v[i] * pts[k - 1].r)));
    return { legs, pts, at, km:glass, min:glass / 100, via:[...new Set(legs.filter(l => l.kind === "sea").map(l => l.name))] }; }
// Light in glass: 200 km a millisecond, so there and back is 100 km for each millisecond.
const bird = t => ang(me.v, t.v) * 6371 / 100;
const tooFast = t => t.rtt != null && t.rtt < bird(t) * .98 - 1;
function best(t) { if (!t.ways) { t.ways = plan(t); t.pick = 0; if (t.rtt != null) { const k = t.ways.findIndex(w => w.min <= t.rtt); if (k > 0) t.pick = k; } } return t.ways[t.pick]; }

// ---------- drawing ----------
function stroke(list, close) { g.beginPath(); let on = false; for (const p of list) { if (seen(p)) { on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true; } else on = false; } if (close) g.closePath(); g.stroke(); }
function spot(w, t) { const d = t * w.at.at(-1); let k = 1; while (k < w.at.length - 1 && w.at[k] < d) k++; const f = (d - w.at[k - 1]) / (w.at[k] - w.at[k - 1] || 1), a = w.pts[k - 1], b = w.pts[k]; return view([0, 1, 2].map(i => a.v[i] + (b.v[i] - a.v[i]) * f), a.r + (b.r - a.r) * f); }
function drawWay(w, strong) { g.lineWidth = strong ? 2.6 : 1.3; g.globalAlpha = strong ? 1 : .55; g.setLineDash(strong ? [7, 4] : [4, 4]); for (const l of w.legs) { g.strokeStyle = COL[l.kind]; stroke(l.p.map(v => view(v, 1.003))); } g.setLineDash([]); g.globalAlpha = 1; }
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
// Over everything that draw() in page.html has just drawn.
function draw(now) {
  if (!busy && now > until) { if (matchMedia("(hover: hover)").matches && $("echoes").matches(":hover")) stay(); else return fade(); }
  const got = T.filter(t => t.rtt != null), m = view(me.v, 1.003), q = run ? (now - run) / SLOW : Infinity;
  if (solo) { if (solo.rtt != null) ring(solo.rtt * 100); drawWay(best(solo), true); } else for (const t of got) drawWay(best(t), false);
  // the echoes: white dots go out, coloured dots come back, at one twentieth of the real speed
  let flying = false;
  if (run) for (const t of solo ? [solo] : got) { if (t.rtt == null) continue; const w = best(t), span = Math.max(t.rtt, 25), k0 = q / span; if (k0 < 1.12) flying = true;
    for (let k = 7; k >= 0; k--) { const f = k0 - k * .014; if (f < 0 || f > 1) continue; const back = f > .5, p = spot(w, back ? 2 - 2 * f : 2 * f); if (!seen(p)) continue; g.beginPath(); g.arc(p[0], p[1], k ? 2.1 : 3.8, 0, 7); g.fillStyle = back ? "#4cc38a" : "#fff"; g.globalAlpha = 1 - k * .1; g.fill(); g.globalAlpha = 1; } }
  if (run && !flying) { run = null; }
  if (busy && !still && m[2] > 0) for (const d of [0, .5]) { const k = (now / 1500 + d) % 1; g.beginPath(); g.arc(m[0], m[1], 8 + k * R * .5, 0, 7); g.strokeStyle = "#fff"; g.globalAlpha = (1 - k) * .7; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1; }
  for (const t of T) { if (solo && t !== solo) continue; const p = view(t.v, 1.003); if (p[2] <= 0) continue; for (const [r, c] of [[t === solo ? 7 : 5.5, "#000000b0"], [t === solo ? 5 : 3.8, t.rtt != null ? "#4cc38a" : t.state === "lost" ? "#ff6b70" : "#c9d2d8"]]) { g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fillStyle = c; g.fill(); } }
  if (solo) { const p = view(solo.v, 1.003); if (p[2] > 0) label(solo.name + (solo.rtt != null ? ` ${msText(solo.rtt)} ms` : ""), p, [[0, 0, W, head], [m[0] - 14, m[1] - 14, 28, 28]], true); }
}

// ---------- measuring ----------
const wait = ms => new Promise(r => setTimeout(r, ms));
async function knock(t) { // one request opens the line; the next ones are timed on the open line, so each is about one trip there and back
  const times = []; t.sent = 0;
  for (let k = 0; k < 5; k++) { const a = performance.now(); try { const r = await fetch(`https://${t.host}/ping?x=${Math.random().toString(36).slice(2)}`, { cache:"no-store", credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(6000) }); await r.text(); if (!r.ok) throw 0; if (k) times.push(performance.now() - a); } catch { if (!k) break; } if (k) t.sent++; }
  if (times.length) { t.rtt = Math.min(...times); t.worst = Math.max(...times); t.back = times.length; t.state = "ok"; } else { t.rtt = null; t.state = "lost"; }
  t.ways = null; if (t.rtt != null) heard(t.name, t.rtt, t); count();
}
function shout(e, msg) { // sends the message itself, three times, and only counts an exact copy
  return new Promise(done => { const out = { name:e.name, sent:0, back:0, rtt:null }; let ws, a, body, over = false; const end = () => { if (over) return; over = true; clearTimeout(stop); try { ws.close(); } catch {} done(out); }, stop = setTimeout(end, 9000);
    const next = () => { if (out.sent === 3) return end(); body = `${msg} #${out.sent + 1}`; out.sent++; a = performance.now(); ws.send(body); };
    try { ws = new WebSocket(e.url); } catch { return end(); } ws.onopen = next; ws.onerror = ws.onclose = end;
    ws.onmessage = m => { if (m.data !== body) return; const d = performance.now() - a; out.back++; out.rtt = Math.min(out.rtt ?? 1e9, d); next(); }; });
}
async function burst() {
  if (busy && !on) { on = true; document.body.classList.add("echoing"); count(); for (const t of T) if (t.rtt != null) heard(t.name, t.rtt, t); } // closed too early
  if (busy) return; const msg = code(); busy = on = true; run = solo = null; document.body.classList.add("echoing"); $("echo").setAttribute("aria-busy", true); $("echoes").replaceChildren(); for (const t of T) { t.rtt = null; t.state = "wait"; t.ways = null; } count();
  dispatchEvent(new Event("hello-echo-ask")); // the other visitors too, see page.html
  await Promise.all([shout(ECHO, msg).then(r => { if (r.back) heard(`${r.name}, code ${msg.slice(6)}`, r.rtt); }), (async () => { const todo = [...T]; await Promise.all(Array.from({ length:6 }, async () => { while (todo.length) await knock(todo.shift()); })); })()]);
  busy = false; $("echo").removeAttribute("aria-busy"); stay(); count(); if (on) play();
}
const stay = () => { until = performance.now() + LAST; }, play = () => { run = still ? null : performance.now(); };

// ---------- the list, where the notifications are ----------
// The first line counts, and closes the list. Under it the answers, fastest first, each put in its place as it arrives.
function count() {
  if (!on) return;
  let l = $("echoes").firstChild; if (!l) { l = document.createElement("li"); const b = document.createElement("button"), n = document.createElement("b"), x = document.createElement("i"); x.textContent = "✕"; b.append(n, x); b.title = "Close the echo test"; b.onclick = close; l.append(b); $("echoes").append(l); }
  const n = T.filter(t => t.rtt != null).length; l.querySelector("b").textContent = busy ? `Echo test, ${n} of ${T.length} answered` : n ? `Echo test, ${n} of ${T.length} cities` : "Echo test, no answer. Are you offline?";
}
function heard(name, ms, t, tap) {
  if (!on) return; const l = document.createElement("li"), b = document.createElement("button"), n = document.createElement("b"), v = document.createElement("span"); n.textContent = name; v.textContent = `${msText(ms)} ms`; b.append(n, v); l.append(b); l.ms = ms; l.city = t;
  b.disabled = !t && !tap; b.onclick = tap ? () => { stay(); tap(); } : () => choose(solo === t ? null : t); const after = [...$("echoes").children].find(x => x.ms > ms); $("echoes").insertBefore(l, after || null); if (!still) l.animate([{ opacity:0, transform:"translateX(30px)" }, { opacity:1, transform:"none" }], { duration:450, easing:"ease-out" });
}
const spotV = w => { const s = w.pts.reduce((a, p) => [a[0] + p.v[0], a[1] + p.v[1], a[2] + p.v[2]], [0, 0, 0]), n = Math.hypot(...s) || 1; return s.map(x => x / n); };
function choose(t) { // turns the globe to the path, as a tap on a notification does
  solo = t; stay(); for (const l of $("echoes").children) if (l.city) l.firstChild.setAttribute("aria-pressed", l.city === t); if (!t) return where();
  const w = best(t), v = spotV(w), late = t.rtt == null ? "No answer." : `${msText(t.rtt)} ms there and back, measured.`, fit = t.rtt == null ? "" : tooFast(t) ? " Too fast for this distance: your cross is in the wrong place, or you use a VPN." : w.min > t.rtt ? " Too fast for this path, so the real one is shorter." : "";
  spin = [0, 0]; lat0 = Math.max(-60, Math.min(60, Math.asin(v[1]) / RAD)); lon0 = Math.atan2(v[0], v[2]) / RAD; chosen = shown = null;
  say(`You to ${t.name}`, `${late} Likely path, an estimate: ${w.via.length ? "sea cable " + w.via.join(", ") : "over land"}, about ${round(w.km)} km.${fit}`); if (t.rtt != null && !busy) play();
}
let going = false; // as the other notifications go: fading
function fade() { if (going) return; const end = () => { going = false; if (on && !busy && performance.now() > until) close(); }; if (still) return end(); going = true; $("echoes").animate([{ opacity:1 }, { opacity:0 }], { duration:450, easing:"ease-out" }).onfinish = end; }
function close() { const had = solo; on = false; solo = run = null; document.body.classList.remove("echoing"); $("echoes").replaceChildren(); if (had) where(); }
const code = () => { const a = "ACDEFGHJKLMNPQRTUVWXY3479"; return "HELLO-" + [...crypto.getRandomValues(new Uint8Array(6))].map(b => a[b % a.length]).join(""); };
return {
  get on() { return on; }, get busy() { return busy; }, draw, burst, heard(name, ms, tap) { if (!busy) stay(); heard(name, ms, null, tap); },
  place(lat, lon) { me = { lat, lon, v:vec(lat, lon) }; for (const t of T) t.ways = null; },
  // A tap on a city. Gives false when there is none, so that the tap is for what the page shows there.
  tap(x, y) { const h = T.map(t => { const p = view(t.v); return [p[2] > 0 && (!solo || t === solo) ? Math.hypot(p[0] - x, p[1] - y) : 99, t]; }).sort((a, b) => a[0] - b[0])[0]; if (h[0] > 9) { if (solo) choose(null); return false; } choose(solo === h[1] ? null : h[1]); return true; },
};
})();

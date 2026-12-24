'use strict';
/* Shared parts of the mini tools: fields, results, storage and small helpers. Each file in tools/ calls T(slug, {...}). */

/* ---------- safe HTML: values put into html`...` are always escaped ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const raw = x => x instanceof Safe ? x.s : Array.isArray(x) ? x.map(raw).join('') : (x === false || x == null) ? '' : esc(x);
const html = (s, ...v) => new Safe(s.map((t, i) => t + (i < v.length ? raw(v[i]) : '')).join(''));

/* ---------- storage: only on this device ---------- */
const store = {
  get(k, d) { try { const x = localStorage.getItem('mini:' + k); return x == null ? d : JSON.parse(x); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mini:' + k, JSON.stringify(v)); } catch { /* private mode: the tool still works, it just forgets */ } },
  del(k) { try { localStorage.removeItem('mini:' + k); } catch { /* as above */ } }
};

/* ---------- numbers, money, time, dates ---------- */
const sum = a => a.reduce((x, y) => x + y, 0);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const n = (x, d = 0) => Number(x).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const cur = () => store.get('currency', '€');
const m = x => (x < 0 ? '−' : '') + cur() + Math.abs(x).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tm = s => { const q = /^(\d{1,2}):(\d{2})/.exec(s || ''); return q ? +q[1] * 60 + +q[2] : NaN; };
const ft = x => { x = Math.round(x); const d = Math.floor(x / 1440), y = ((x % 1440) + 1440) % 1440; return String(Math.floor(y / 60)).padStart(2, '0') + ':' + String(y % 60).padStart(2, '0') + (d > 0 ? ' (next day)' : d < 0 ? ' (day before)' : ''); };
const dur = x => { x = Math.round(x); const h = Math.floor(x / 60), q = x % 60; return h ? h + ' h' + (q ? ' ' + q + ' min' : '') : q + ' min'; };
const D = s => { const q = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || ''); return q ? new Date(+q[1], q[2] - 1, +q[3], +(q[4] || 0), +(q[5] || 0)) : new Date(NaN); };
const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addD = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
const addM = (d, k) => { const x = new Date(d), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + k); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
const today = (k = 0) => isoOf(addD(new Date(), k));
const now = (h = 0) => { const d = new Date(Date.now() + h * 36e5); return isoOf(d) + 'T' + ft(d.getHours() * 60 + d.getMinutes()); };
const fd = d => isNaN(d) ? 'no date' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const daysTo = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const list = s => String(s || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const pl = (k, w, many) => n(k) + ' ' + (k === 1 ? w : many || w + 's');
const pick = a => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- reading text ---------- */
const parseNum = s => { // 1,299.00 and 1.299,00 and 1 299
  s = String(s).replace(/[\s']/g, '');
  const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  if (i < 0) return +s;
  const tail = s.length - i - 1, both = s.includes('.') && s.includes(','), many = (s.match(/[.,]/g) || []).length > 1;
  return (tail === 3 && !both && s[0] !== '0') || (many && !both) ? +s.replace(/[.,]/g, '') : +(s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1));
};
const WORDNUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100 };
const numbersIn = t => { const out = []; for (const q of String(t).matchAll(/\d+(?:[.,]\d+)*|\b[a-z]+\b/gi)) { const w = q[0].toLowerCase(); if (/^\d/.test(w)) out.push(parseNum(w)); else if (Object.hasOwn(WORDNUM, w)) out.push(WORDNUM[w]); } return out; };
const sentences = t => String(t).replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z0-9"'“(])/).map(x => x.trim()).filter(x => x.length > 1);
const COMMON = new Set('The A An It He She They We You I In On At By For From This That These Those There Then When While After Before If But And Or So As To Of His Her Their Our My Your Its Not No Yes Please Each All Some Most Many One Two Three What Who Why How Where Which Also However January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' '));
const namesIn = t => { const out = new Set(); for (const s of sentences(t)) for (const q of s.matchAll(/\p{Lu}[\p{L}\p{N}'’-]+(?:\s+\p{Lu}[\p{L}\p{N}'’-]+)*/gu)) { const w = q[0].split(/\s+/); while (w.length && COMMON.has(w[0])) w.shift(); if (!w.length || (q.index === 0 && w.length === 1 && w[0] === q[0])) continue; out.add(w.join(' ')); } return [...out]; };
const negations = t => (String(t).match(/\b(?:not|no|never|none|nothing|nobody|without|cannot|neither|nor)\b|n['’]t\b/gi) || []).length;
const words = t => String(t).toLowerCase().normalize('NFKC').replace(/[’]/g, "'").match(/[\p{L}\p{N}']+/gu) || [];
const stem = w => w.replace(/(?:ies)$/, 'y').replace(/(?:ing|ed|es|s|ly)$/, '');

/* ---------- small solvers ---------- */
const permute = function* (a, k = 0) { if (k >= a.length - 1) yield a; else for (let i = k; i < a.length; i++) { [a[k], a[i]] = [a[i], a[k]]; yield* permute(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; } };
/* items: [{w: whole number, v}] -> chosen indexes with the most value inside cap */
const knapsack = (items, cap) => {
  cap = Math.max(0, Math.floor(cap)); const best = Array.from({ length: items.length + 1 }, () => new Float64Array(cap + 1));
  items.forEach((it, i) => { const w = Math.ceil(it.w); for (let c = 0; c <= cap; c++) best[i + 1][c] = Math.max(best[i][c], w <= c ? best[i][c - w] + it.v : -1); });
  const out = []; for (let i = items.length, c = cap; i > 0; i--) if (best[i][c] !== best[i - 1][c]) { out.unshift(i - 1); c -= Math.ceil(items[i - 1].w); }
  return out;
};
/* disjoint swap circles that include as many people as possible; edge(i, j): i gives something j wants */
const circles = (count, edge, longest = 5) => {
  const all = [];
  const walk = (path, start) => { const last = path[path.length - 1]; if (path.length > 1 && edge(last, start)) all.push([...path]); if (path.length < longest) for (let j = start + 1; j < count; j++) if (!path.includes(j) && edge(last, j)) walk([...path, j], start); };
  for (let i = 0; i < count; i++) walk([i], i);
  const sets = all.map(c => ({ c, bits: c.reduce((b, i) => b | 1 << i, 0) })), memo = new Map();
  const solve = used => { if (memo.has(used)) return memo.get(used); let i = 0; while (i < count && used >> i & 1) i++; if (i >= count) return { k: 0, take: [] }; let best = solve(used | 1 << i); for (const s of sets) if (s.bits >> i & 1 && !(s.bits & used)) { const r = solve(used | s.bits); if (r.k + s.c.length > best.k) best = { k: r.k + s.c.length, take: [s.c, ...r.take] }; } memo.set(used, best); return best; };
  return solve(0).take;
};
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))];
const hex = b => b.map(x => x.toString(16).padStart(2, '0')).join('');
const ibanOk = s => { s = s.replace(/\W/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return null; let r = 0; for (const c of s.slice(4) + s.slice(0, 4)) r = +(String(r) + parseInt(c, 36)) % 97; return r === 1; };
const sunAt = (date, lat, lon) => { // low-precision solar position, good to a fraction of a degree
  const r = Math.PI / 180, d = date / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * r, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r, e = 23.439 * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), H = (280.46062 + 360.98564737 * d + lon) * r - ra, f = lat * r;
  return { el: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)) / r, az: (Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(H)) / r + 360) % 360 };
};
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const compass = a => COMPASS[Math.round(((a % 360) + 360) % 360 / 45) % 8];

/* ---------- result blocks ---------- */
let payloads = [];
const hold = x => payloads.push(x) - 1;
const big = (t, tone = '', sub) => html`<p class="big ${tone}">${t}</p>${sub && html`<p>${sub}</p>`}`;
const p = t => html`<p>${t}</p>`;
const h = t => html`<h3>${t}</h3>`;
const note = t => html`<p class="note">${t}</p>`;
const ul = a => html`<ul>${a.filter(Boolean).map(x => html`<li>${x}</li>`)}</ul>`;
const ol = a => html`<ol>${a.filter(Boolean).map(x => html`<li>${x}</li>`)}</ol>`;
const tone = (t, c) => html`<span class="${c}">${t}</span>`;
const table = (head, rows) => html`<div class="scroll"><table><thead><tr>${head.map(x => html`<th scope="col">${x}</th>`)}</tr></thead><tbody>${rows.map(r => html`<tr>${r.map(c => html`<td>${c}</td>`)}</tr>`)}</tbody></table></div>`;
const bars = rows => { const top = Math.max(1e-9, ...rows.map(r => Math.abs(r.v))); return html`<div class="bars">${rows.map(r => html`<span>${r.l}</span><i class="${r.c || ''}" style="width:${(Math.abs(r.v) / top * 100).toFixed(1)}%"></i><span>${r.t ?? n(r.v, 1)}</span>`)}</div>`; };
const doc = (text, name = 'text') => html`<pre class="doc">${text}</pre><div class="bar"><button type="button" data-copy="${hold(text)}">Copy</button><button type="button" data-save="${hold([name + '.txt', text, 'text/plain'])}">Save as a file</button></div>`;
const file = (label, name, text, type) => html`<div class="bar"><button type="button" data-save="${hold([name, text, type])}">${label}</button></div>`;
const printer = () => html`<div class="bar"><button type="button" data-print>Print</button></div>`;
const icsText = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
const cal = (events, name = 'reminders') => { const day = d => isoOf(d).replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''); return file('Add these dates to my calendar', name + '.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hello Mini Tools//EN', ...events.flatMap((e, i) => ['BEGIN:VEVENT', 'UID:' + stamp + '-' + i + '@hello-mini-tools', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + day(e.d), 'DTEND;VALUE=DATE:' + day(addD(e.d, 1)), 'SUMMARY:' + icsText(e.t), ...(e.n ? ['DESCRIPTION:' + icsText(e.n)] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(e.t), 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n'), 'text/calendar'); };

/* ---------- fields ---------- */
const N = (k, l, v, u, o) => ({ t: 'num', k, l, v, u, ...o });
const X = (k, l, v = '', o) => ({ t: 'text', k, l, v, ...o });
const A = (k, l, v = '', o) => ({ t: 'area', k, l, v, wide: 1, ...o });
const S = (k, l, v, o) => ({ t: 'sel', k, l, v, o: o.map(x => Array.isArray(x) ? x : [x, x]) });
const C = (k, l, v = false) => ({ t: 'tick', k, l, v });
const DT = (k, l, v) => ({ t: 'date', k, l, v });
const TM = (k, l, v) => ({ t: 'time', k, l, v });
const DL = (k, l, v) => ({ t: 'datetime-local', k, l, v });
const R = (k, l, cols, v, o) => ({ t: 'rows', k, l, cols, v: v.map(r => Object.fromEntries(cols.map((c, i) => [c.k, r[i] ?? '']))), wide: 1, ...o });
const F = (k, l, o) => ({ t: 'files', k, l, v: [], wide: 1, ...o });
const G = () => ({ t: 'geo', k: '_geo', wide: 1 });
const YN = ['yes', 'no'];

const input = (f, v) => {
  const u = f.u ? ` (${f.u})` : '';
  if (f.t === 'tick') return html`<label class="tick"><input type="checkbox" data-k="${f.k}" ${v ? new Safe('checked') : ''}><span>${f.l}</span></label>`;
  if (f.t === 'geo') return html`<div class="wide"><button type="button" data-geo>Use where I am now</button> <span class="note" data-geomsg role="status"></span></div>`;
  if (f.t === 'files') return html`<label class="lab wide">${f.l}<input type="file" data-k="${f.k}" multiple ${f.accept ? html`accept="${f.accept}"` : ''}></label>`;
  if (f.t === 'rows') return html`<fieldset class="wide" data-rows="${f.k}"><legend>${f.l}</legend><div>${v.map(r => rowHtml(f, r))}</div><button type="button" data-add="${f.k}">Add a line</button></fieldset>`;
  const c = 'lab' + (f.wide ? ' wide' : '');
  if (f.t === 'area') return html`<label class="${c}">${f.l}<textarea data-k="${f.k}" rows="${f.rows || 6}" spellcheck="false">${v}</textarea></label>`;
  if (f.t === 'sel') return html`<label class="${c}">${f.l}<select data-k="${f.k}">${f.o.map(([a, b]) => html`<option value="${a}" ${String(a) === String(v) ? new Safe('selected') : ''}>${b}</option>`)}</select></label>`;
  if (f.t === 'num') return html`<label class="${c}">${f.l}${u}<input type="number" step="any" inputmode="decimal" data-k="${f.k}" value="${v}"></label>`;
  return html`<label class="${c}">${f.l}${u}<input type="${f.t}" data-k="${f.k}" ${f.t === 'range' ? html`min="${f.min}" max="${f.max}"` : ''} value="${v}" autocomplete="off"></label>`;
};
const rowHtml = (f, r) => html`<div class="row" style="--col:${f.col || 120}px">${f.cols.map(c => input(c, r[c.k] ?? ''))}<button type="button" class="del" data-del aria-label="Remove this line">×</button></div>`;
const readOne = (f, el) => f.t === 'tick' ? el.checked : f.t === 'files' ? [...el.files] : f.t === 'num' ? (el.value === '' ? '' : +el.value) : el.value;
const collect = (fields, form) => Object.fromEntries(fields.filter(f => f.t !== 'geo').map(f => [f.k, f.t === 'rows'
  ? [...form.querySelectorAll(`[data-rows="${f.k}"] .row`)].map(row => Object.fromEntries(f.cols.map(c => [c.k, readOne(c, row.querySelector(`[data-k="${c.k}"]`))])))
  : readOne(f, form.querySelector(`:scope > :not(fieldset) [data-k="${f.k}"], :scope > [data-k="${f.k}"]`))]));
/* what run() receives: empty numbers become 0 and lines without a first cell are left out */
const clean = (fields, v) => Object.fromEntries(fields.filter(f => f.t !== 'geo').map(f => [f.k, f.t === 'rows'
  ? v[f.k].filter(r => String(r[f.cols[0].k]).trim() !== '').map(r => Object.fromEntries(f.cols.map(c => [c.k, c.t === 'num' ? +r[c.k] || 0 : r[c.k]])))
  : f.t === 'num' ? +v[f.k] || 0 : v[f.k]]));

/* ---------- pages ---------- */
const TOOLS = {}, loading = {};
const T = (slug, def) => { TOOLS[slug] = def; };
const load = src => loading[src] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete loading[src]; no(new Error('Could not load ' + src)); }; document.head.append(s); });
const app = document.getElementById('app');
let leave = null, turn = 0;

function home() {
  document.title = 'Hello Mini Tools'; app.className = '';
  const cats = [...new Set(CATALOG.map(t => t.cat))]; let cat = '', q = '';
  app.innerHTML = html`<a class="back" href="../">‹ Hello apps</a><h1>Hello Mini Tools</h1>
    <p class="lead">${CATALOG.length} small tools for problems that are just arriving. They run in your browser and need no account. What you type stays on your device, unless you press a button that opens a web search.</p>
    <label class="lab">Find a tool<input type="search" id="q" placeholder="for example: voice, heat, bill, neighbour"></label>
    <div class="chips" role="group" aria-label="Kinds of tools"><button type="button" data-cat="" aria-pressed="true">All</button>${cats.map(c => html`<button type="button" data-cat="${c}" aria-pressed="false">${c}</button>`)}</div>
    <p class="note" id="count" role="status"></p><div id="list"></div>
    <p class="note about">General help only, not medical, legal or financial advice. What you type can be kept in this browser so that it is there next time. “Clear everything I typed” on a tool page removes it.</p>`.s;
  const draw = () => {
    const w = words(q), hit = CATALOG.filter(t => (!cat || t.cat === cat) && w.every(x => (t.name + ' ' + t.what + ' ' + t.why + ' ' + t.cat).toLowerCase().includes(x)));
    app.querySelector('#count').textContent = hit.length === CATALOG.length ? '' : hit.length ? pl(hit.length, 'tool') : 'No tool matches. Try a shorter word.';
    app.querySelector('#list').innerHTML = cats.map(c => { const a = hit.filter(t => t.cat === c); return a.length ? html`<h2>${c}</h2><div class="grid">${a.map(t => html`<a class="tool" href="#/${t.slug}"><b>${t.name}</b><span>${t.what}</span></a>`)}</div>`.s : ''; }).join('');
  };
  app.querySelector('#q').oninput = e => { q = e.target.value; draw(); };
  app.querySelector('.chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.cat; app.querySelectorAll('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  draw();
}

async function open(slug) {
  const meta = CATALOG.find(t => t.slug === slug), mine = turn; if (!meta) { location.hash = ''; return; }
  document.title = meta.name + ' · Hello Mini Tools'; app.className = 'one';
  app.innerHTML = html`<a class="back" href="#">‹ All tools</a><h1>${meta.name}</h1><p class="lead">${meta.what}</p><div id="body"></div><div id="out"></div>
    <section class="about"><h3>Why this tool</h3><p>${meta.why}</p><p class="note">${meta.like ? 'Closest existing things: ' + meta.like : 'A web search on 24 December 2026 found advice on this but no ready-made tool.'}</p></section>`.s;
  scrollTo(0, 0);
  const body = app.querySelector('#body'), out = app.querySelector('#out');
  try { await load('tools/' + slug + '.js'); for (const x of TOOLS[slug].needs || []) await load('lib/' + x + '.js'); }
  catch (e) { if (mine === turn) body.textContent = e.message + '. Check your connection and reload the page.'; return; }
  if (mine !== turn) return;
  const def = TOOLS[slug];
  if (def.mount) { out.remove(); leave = def.mount(body, slug) || null; return; }
  const saved = def.nosave ? null : store.get('v:' + slug, null);
  let state = Object.fromEntries(def.fields.map(f => [f.k, saved && Object.hasOwn(saved, f.k) && f.t !== 'files' ? saved[f.k] : f.v]));
  body.innerHTML = html`<form class="form" onsubmit="return false"></form><div class="bar"><button type="button" class="main" id="see">See the result</button><button type="button" id="blank">Clear everything I typed</button><button type="button" id="again">Show the example</button>${def.money && html`<label class="note">Currency <select id="cur" style="width:auto">${['€', '$', '£', '₹', 'CHF '].map(c => html`<option value="${c}" ${c === cur() ? new Safe('selected') : ''}>${c.trim()}</option>`)}</select></label>`}<span class="note" id="ex">${saved ? '' : 'Filled in with an example. Type over it.'}</span></div>`.s;
  const form = body.querySelector('form'); let timer, runs = 0;
  const fill = () => { form.innerHTML = def.fields.map(f => input(f, state[f.k]).s).join(''); };
  const show = async () => {
    const id = ++runs; let v, blocks;
    try { v = clean(def.fields, collect(def.fields, form)); payloads = []; blocks = await def.run(v); } catch (e) { console.error(e); blocks = [note('Something in the boxes above could not be read. Check them and try again.')]; }
    if (id !== runs || mine !== turn) return;
    out.innerHTML = raw(blocks || []); if (def.after) def.after(out, v);
  };
  const changed = () => { app.querySelector('#ex').textContent = ''; state = collect(def.fields, form); if (!def.nosave) store.set('v:' + slug, Object.fromEntries(def.fields.filter(f => !['files', 'geo'].includes(f.t)).map(f => [f.k, state[f.k]]))); clearTimeout(timer); timer = setTimeout(show, 150); };
  form.addEventListener('input', changed); form.addEventListener('change', changed);
  form.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.add) { const f = def.fields.find(x => x.k === b.dataset.add), box = b.previousElementSibling; box.insertAdjacentHTML('beforeend', rowHtml(f, Object.fromEntries(f.cols.map(c => [c.k, c.t === 'sel' ? c.o[0][0] : '']))).s); box.lastElementChild.querySelector('input,select').focus(); changed(); }
    if ('del' in b.dataset) { b.closest('.row').remove(); changed(); }
    if ('geo' in b.dataset) { const msg = form.querySelector('[data-geomsg]'); msg.textContent = 'Asking your device…'; if (!navigator.geolocation) { msg.textContent = 'This browser cannot share a location. Type it in.'; return; }
      navigator.geolocation.getCurrentPosition(q => { form.querySelector('[data-k=lat]').value = q.coords.latitude.toFixed(5); form.querySelector('[data-k=lon]').value = q.coords.longitude.toFixed(5); const a = form.querySelector('[data-k=acc]'); if (a) a.value = Math.round(q.coords.accuracy); msg.textContent = 'Filled in, accurate to about ' + Math.round(q.coords.accuracy) + ' m.'; changed(); }, () => { msg.textContent = 'No location. Allow it in the browser, or type it in.'; }, { enableHighAccuracy: true, timeout: 15000 }); }
  });
  body.querySelector('#see').onclick = () => out.scrollIntoView({ behavior: 'smooth' });
  body.querySelector('#blank').onclick = () => { store.del('v:' + slug); state = Object.fromEntries(def.fields.map(f => [f.k, f.t === 'rows' ? [Object.fromEntries(f.cols.map(c => [c.k, c.t === 'sel' ? c.o[0][0] : '']))] : f.t === 'tick' ? false : f.t === 'sel' ? f.o[0][0] : f.t === 'files' ? [] : ''])); fill(); app.querySelector('#ex').textContent = ''; show(); };
  body.querySelector('#again').onclick = () => { store.del('v:' + slug); state = Object.fromEntries(def.fields.map(f => [f.k, f.v])); fill(); app.querySelector('#ex').textContent = 'Filled in with an example. Type over it.'; show(); };
  const c = body.querySelector('#cur'); if (c) c.onchange = () => { store.set('currency', c.value); show(); };
  fill(); await show(); if (def.live) { const i = setInterval(show, def.live); leave = () => clearInterval(i); }
}

const save = (name, data, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
app.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.copy) { const t = payloads[b.dataset.copy]; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { const s = getSelection(), r = document.createRange(), pre = b.closest('.bar').previousElementSibling; r.selectNodeContents(pre); s.removeAllRanges(); s.addRange(r); b.textContent = 'Selected, now copy it'; } setTimeout(() => { b.textContent = 'Copy'; }, 2500); }
  if (b.dataset.save) save(...payloads[b.dataset.save]);
  if ('print' in b.dataset) print();
});

/* a page of tap buttons with a clock and a report, kept on this device until it is cleared */
function tapLog(el, slug, { start, buttons, minutes, report, noteLabel }) {
  let log = store.get('log:' + slug, { t0: 0, end: 0, taps: [], name: '', text: '' }), i;
  el.innerHTML = html`<label class="lab">${start}<input id="nm" value="${log.name}"></label><div class="bar"><button type="button" class="main" id="go"></button><button type="button" id="undo">Undo last tap</button><button type="button" id="wipe">Clear</button></div><p class="timer" id="clock" role="timer">0:00</p><div class="pad">${buttons.map(([k, l]) => html`<button type="button" data-tap="${k}">${l} <b data-c="${k}"></b></button>`)}</div>${noteLabel && html`<label class="lab">${noteLabel}<textarea id="tx" rows="3">${log.text}</textarea></label>`}<div id="rep"></div>`.s;
  const $ = s => el.querySelector(s), secs = () => log.t0 ? Math.round(((log.end || Date.now()) - log.t0) / 1000) : 0;
  const clock = () => { const s = secs(); $('#clock').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const draw = () => { store.set('log:' + slug, log); clock(); $('#clock').hidden = !minutes; $('#go').hidden = !minutes; $('#go').textContent = !log.t0 ? 'Start the clock' : log.end ? 'Clock stopped' : 'Stop the clock'; $('#go').disabled = !!log.end; $('#undo').disabled = !log.taps.length; const count = Object.fromEntries(buttons.map(([k]) => [k, log.taps.filter(t => t.k === k).length])); buttons.forEach(([k]) => { $(`[data-c="${k}"]`).textContent = count[k] || ''; }); payloads = []; $('#rep').innerHTML = raw(report({ count, total: log.taps.length, secs: secs(), log, start: log.t0 ? new Date(log.t0) : null })); };
  $('#go').onclick = () => { if (!log.t0) log.t0 = Date.now(); else log.end = Date.now(); draw(); };
  $('#undo').onclick = () => { log.taps.pop(); draw(); };
  $('#wipe').onclick = () => { log = { t0: 0, end: 0, taps: [], name: '', text: '' }; $('#nm').value = ''; if ($('#tx')) $('#tx').value = ''; draw(); };
  $('.pad').onclick = e => { const b = e.target.closest('[data-tap]'); if (!b || log.end) return; if (minutes && !log.t0) log.t0 = Date.now(); log.taps.push({ k: b.dataset.tap, at: Date.now() }); draw(); };
  $('#nm').onchange = e => { log.name = e.target.value; draw(); }; if ($('#tx')) $('#tx').onchange = e => { log.text = e.target.value; draw(); };
  draw(); i = setInterval(clock, 1000); return () => clearInterval(i);
}

const route = () => { turn++; if (leave) { leave(); leave = null; } payloads = []; const q = /^#\/([\w-]+)/.exec(location.hash); if (q) open(q[1]); else home(); };
addEventListener('hashchange', route); route();

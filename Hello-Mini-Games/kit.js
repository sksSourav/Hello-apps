'use strict';
/* Shared parts of the mini games. Each game is G(slug, async u => { ...; u.done(points, text); }), with points from 0 to 100.
   u.key always holds the right move while there is one, so that tests/run.js can play the game well. */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = a => a.reduce((x, y) => x + y, 0), avg = a => a.length ? sum(a) / a.length : 0;
const R = n => Math.floor(Math.random() * n), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[R(a.length)];
const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = R(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = n => [...Array(n).keys()], hyp = Math.hypot, now = () => performance.now(), sec = ms => (ms / 1000).toFixed(1) + ' s', pl = (k, w, many) => k + ' ' + (k === 1 ? w : many || w + 's');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (body, w = 100, h = 100) => ({ html: `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>` });
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('games:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('games:' + k, JSON.stringify(v)); } catch { /* private mode: best scores are not kept */ } } };

/* ---------- drawing on a 360 x 420 board ---------- */
let g; const BW = 360, BH = 420, BLUE = '#3d8bff', GOOD = '#4cc38a', WARN = '#f5b942', BAD = '#ff7b80', DIM = '#8a93a3', TXT = '#ededed';
const circ = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); };
const ring = (x, y, r, c, w = 3) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.stroke(); };
const line = (x, y, a, b, c = TXT, w = 3) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); };
const path = (p, c = TXT, w = 4) => { if (p.length < 2) return; g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
const box = (x, y, w, h, c, r = 6) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), r); g.fill(); };
const text = (t, x, y, s = 18, c = TXT, al = 'center') => { g.fillStyle = c; g.font = `600 ${s}px system-ui, sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const meter = (x, y, w, v, c, label) => { box(x, y, w, 12, '#23262e'); box(x, y, w * clamp(v, 0, 1), 12, c); if (label) text(label, x, y - 11, 13, DIM, 'left'); };

/* ---------- sound ---------- */
let AC = null; const audio = () => { try { AC ??= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch { AC = null; } return AC; };
const tone = (f = 440, ms = 140, vol = 0.2, type = 'sine', pan = 0) => { const a = audio(); if (!a) return; const o = a.createOscillator(), v = a.createGain(), t = a.currentTime; o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.01); v.gain.setValueAtTime(vol, t + Math.max(0.01, ms / 1000 - 0.03)); v.gain.linearRampToValueAtTime(0, t + ms / 1000); o.connect(v); if (pan && a.createStereoPanner) { const s = a.createStereoPanner(); s.pan.value = pan; v.connect(s).connect(a.destination); } else v.connect(a.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); };
const yes = () => tone(760, 110), no = () => tone(150, 220, 0.2, 'triangle');

/* ---------- one running game ---------- */
const GAMES = {}, G = (slug, run) => { GAMES[slug] = run; };
const app = document.getElementById('app'); let live = null;
class Game {
  constructor(meta, root) { this.meta = meta; this.on = true; this.off = []; this.key = null; root.innerHTML = '<div id="hud"><span></span><span></span></div><p id="say" role="status"></p><div id="stage"></div><div id="ctl"></div>'; this.q = s => root.querySelector(s); this.stageEl = this.q('#stage'); this.ctl = this.q('#ctl'); }
  quit() { this.on = false; this.off.forEach(f => f()); this.off = []; }
  /* a promise that never settles after the player has left */
  p(f) { return new Promise(ok => f(x => { if (this.on) ok(x); })); }
  after(ms, f) { const i = setTimeout(() => this.on && f(), ms); this.off.push(() => clearTimeout(i)); return i; }
  wait(ms) { return this.p(ok => this.after(ms, ok)); }
  say(t) { this.q('#say').textContent = t; }
  hud(a, b = '') { const s = this.q('#hud').children; s[0].textContent = a; s[1].textContent = b; }
  show(t, cls = '') { this.stageEl.innerHTML = `<div class="show ${cls}">${t?.html ?? (cls.includes('raw') ? t : esc(t))}</div>`; }
  clear() { this.stageEl.innerHTML = this.ctl.innerHTML = ''; this.key = null; }
  /* buttons; right = index (or list of indexes) of the good answer. Resolves to the index, or -1 when time is up */
  ask(q, opts, right = null, { ms = 0, n = opts.length > 6 ? 4 : opts.length === 3 ? 3 : 2, big = false, mark = false } = {}) {
    if (q != null) this.say(q); this.key = right;
    return this.p(ok => {
      this.ctl.innerHTML = `<div class="opts ${big ? 'big' : ''}" style="--n:${n}">${opts.map((o, i) => `<button type="button" data-i="${i}" ${o?.html ? `aria-label="Choice ${i + 1}"` : ''}>${o?.html ?? esc(o)}</button>`).join('')}</div>`;
      let over = false; const end = i => { if (over) return; over = true; this.key = null; clearTimeout(t); const b = this.ctl.querySelectorAll('button'), good = [right].flat(); if (mark && right != null) { b.forEach(x => { x.disabled = true; }); b[good[0]]?.classList.add('right'); if (i >= 0 && !good.includes(i)) b[i].classList.add('wrong'); (good.includes(i) ? yes : no)(); this.after(650, () => { this.ctl.innerHTML = ''; ok(i); }); } else { this.ctl.innerHTML = ''; ok(i); } };
      const t = ms ? this.after(ms, () => end(-1)) : 0; this.ctl.onclick = e => { const b = e.target.closest('[data-i]'); if (b) end(+b.dataset.i); };
    });
  }
  /* tap everything in the right order */
  async order(q, opts, right, o) { const got = []; this.say(q); this.key = right; return this.p(ok => { this.ctl.innerHTML = `<div class="opts ${o?.big ? 'big' : ''}" style="--n:${o?.n || 2}">${opts.map((x, i) => `<button type="button" data-i="${i}" ${x?.html ? `aria-label="Choice ${i + 1}"` : ''}>${x?.html ?? esc(x)}</button>`).join('')}</div>`; this.ctl.onclick = e => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; b.disabled = true; got.push(+b.dataset.i); b.insertAdjacentHTML('beforeend', ` <b>${got.length}</b>`); if (got.length === opts.length) { this.key = null; this.after(300, () => { this.ctl.innerHTML = ''; ok(got); }); } }; }); }
  /* tap some, then Done */
  some(q, opts, right, { n = 3, max = 0, done = 'Done' } = {}) { this.say(q); this.key = { some: right }; return this.p(ok => { this.ctl.innerHTML = `<div class="opts" style="--n:${n}">${opts.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="false">${esc(x)}</button>`).join('')}</div><p><button type="button" class="main" data-done>${done}</button></p>`; const on = () => [...this.ctl.querySelectorAll('[aria-pressed=true]')]; this.ctl.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { if (max && b.ariaPressed !== 'true' && on().length >= max) on()[0].ariaPressed = 'false'; b.ariaPressed = String(b.ariaPressed !== 'true'); } if (e.target.closest('[data-done]')) { const r = on().map(x => +x.dataset.i); this.key = null; this.ctl.innerHTML = ''; ok(r); } }; }); }
  slide(q, lo, hi, val, right, { unit = '', button = 'That is it' } = {}) { this.say(q); this.key = { slide: right }; return this.p(ok => { this.ctl.innerHTML = `<label class="lab"><output class="points" style="font-size:36px;display:block;color:var(--txt)"></output><input type="range" min="${lo}" max="${hi}" value="${val}" step="any" aria-label="Your answer"></label><p><button type="button" class="main">${button}</button></p>`; const i = this.ctl.querySelector('input'), o = this.ctl.querySelector('output'), f = () => { o.textContent = Math.round(i.value) + unit; }; i.oninput = f; f(); this.ctl.onclick = e => { if (e.target.closest('button')) { this.key = null; const v = Math.round(i.value); this.ctl.innerHTML = ''; ok(v); } }; }); }
  /* hold a big button; resolves to the time in ms */
  hold(label, { tick, key = null } = {}) { this.key = { hold: key }; return this.p(ok => { this.ctl.innerHTML = `<button type="button" class="hold">${esc(label)}</button>`; const b = this.ctl.querySelector('button'); let t = 0; const loop = () => { if (t && this.on) { tick?.(now() - t, b); requestAnimationFrame(loop); } }, dn = e => { if (t || e.repeat || (e.key && e.key !== ' ' && e.key !== 'Enter')) return; e.preventDefault(); if (e.pointerId != null) try { b.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } t = now(); b.classList.add('on'); loop(); }, up = e => { if (!t || (e.key && e.key !== ' ' && e.key !== 'Enter')) return; const d = now() - t; t = 0; this.key = null; this.ctl.innerHTML = ''; ok(d); }; b.onpointerdown = b.onkeydown = dn; b.onpointerup = b.onpointercancel = b.onkeyup = up; b.oncontextmenu = e => e.preventDefault(); }); }
  /* tap a button k times; resolves to the times */
  taps(k, label, { each, key = null } = {}) { this.key = { taps: key }; return this.p(ok => { this.ctl.innerHTML = `<button type="button" class="hold">${esc(label)}</button>`; const b = this.ctl.querySelector('button'), t = [], hit = e => { if (e.repeat || (e.key && e.key !== ' ' && e.key !== 'Enter')) return; e.preventDefault(); t.push(now()); tone(520, 60); each?.(t.length, t); b.classList.toggle('on'); if (t.length === k) { this.key = null; this.ctl.innerHTML = ''; ok(t); } }; b.onpointerdown = b.onkeydown = hit; }); }
  /* a moving board. frame(dt, t) returns something to end it. P is the pointer; ids holds every finger */
  play(frame, { down, move, up, cursor = [BW / 2, BH / 2] } = {}) {
    this.stageEl.innerHTML = `<canvas class="play" tabindex="0" aria-label="${esc(this.meta.name)}, playing board"></canvas>`; const c = this.stageEl.firstChild, d = Math.min(3, devicePixelRatio || 1); c.width = BW * d; c.height = BH * d; const ctx = c.getContext('2d'), P = this.P = { x: cursor[0], y: cursor[1], down: false, ids: new Map() }; this.key ??= null;
    const at = e => { const b = c.getBoundingClientRect(), s = Math.min(b.width / BW, b.height / BH); return [clamp((e.clientX - b.left - (b.width - BW * s) / 2) / s, 0, BW), clamp((e.clientY - b.top - (b.height - BH * s) / 2) / s, 0, BH)]; };
    c.onpointerdown = e => { e.preventDefault(); c.focus({ preventScroll: true }); try { c.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } [P.x, P.y] = at(e); P.down = true; P.ids.set(e.pointerId, [P.x, P.y]); down?.(P.x, P.y, e.pointerId); };
    c.onpointermove = e => { [P.x, P.y] = at(e); if (P.ids.has(e.pointerId)) P.ids.set(e.pointerId, [P.x, P.y]); move?.(P.x, P.y, e.pointerId); };
    c.onpointerup = c.onpointercancel = e => { if (!P.ids.has(e.pointerId)) return; P.ids.delete(e.pointerId); P.down = P.ids.size > 0; up?.(P.x, P.y, e.pointerId); }; c.oncontextmenu = e => e.preventDefault();
    c.onkeydown = e => { const k = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, -9], ArrowDown: [0, 9] }[e.key]; if (k) { e.preventDefault(); P.x = clamp(P.x + k[0], 0, BW); P.y = clamp(P.y + k[1], 0, BH); if (P.ids.has('k')) P.ids.set('k', [P.x, P.y]); move?.(P.x, P.y, 'k'); } if (e.key === ' ' && !e.repeat) { e.preventDefault(); P.down = true; P.ids.set('k', [P.x, P.y]); down?.(P.x, P.y, 'k'); } };
    c.onkeyup = e => { if (e.key === ' ' && P.ids.has('k')) { P.ids.delete('k'); P.down = P.ids.size > 0; up?.(P.x, P.y, 'k'); } };
    return this.p(ok => { let last = now(), t0 = last; const loop = () => { if (!this.on || !c.isConnected) return; const t = now(), dt = Math.min(0.05, (t - last) / 1000); last = t; g = ctx; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, BW, BH); const r = frame(dt, (t - t0) / 1000, P); if (r !== undefined) { c.onpointerdown = c.onpointermove = c.onkeydown = null; ok(r); } else requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  }
  /* draw freely; resolves to strokes in board units */
  async draw(q, { strokes = 1, ms = 12000, ghost } = {}) { this.say(q); const S = []; let end = false, dead = 0; this.key = { draw: 1 }; await this.play((dt, t) => { ghost?.(); S.forEach(s => path(s, BLUE, 5)); text(`${pl(Math.max(0, strokes - S.length + (this.P.down ? 1 : 0)), 'line')} left`, 180, 405, 13, DIM); dead = ms / 1000 - t; this.hud('', Math.ceil(dead) + ' s'); if (end || dead <= 0 && S.length) return 1; }, { down: (x, y) => { if (S.length < strokes) S.push([[x, y]]); }, move: (x, y) => { if (this.P.down && S.length) S.at(-1).push([x, y]); }, up: () => { if (S.length >= strokes) end = true; } }); this.key = null; this.hud(''); return S.filter(s => s.length > 1); }
  done(points, textOut) { if (!this.on) return; this.quit(); points = Math.round(clamp(points || 0, 0, 100)); const k = 'best:' + this.meta.slug, old = store.get(k, null), best = Math.max(old ?? 0, points); store.set(k, best); this.stageEl.innerHTML = ''; this.hud(''); this.say(textOut); this.ctl.innerHTML = `<p class="points" data-points="${points}">${points} <small>of 100</small></p><p class="note">${old == null ? 'Your first score.' : points > old ? `New best. It was ${old}.` : `Your best is ${best}.`}</p><div class="opts" style="--n:2"><button type="button" class="main" data-go>Play again</button><button type="button" data-next>Another game</button></div>`; tone(points > 60 ? 880 : 440, 200); }
}

/* ---------- pages ---------- */
const start = (meta, root) => { live?.quit(); audio(); const u = live = new Game(meta, root); root.onclick = e => { if (e.target.closest('[data-go]')) start(meta, root); if (e.target.closest('[data-next]')) location.hash = '#/' + pick(CATALOG.filter(x => x.slug !== meta.slug && x.players === meta.players)).slug; }; GAMES[meta.slug](u).catch(e => { console.error(e); if (u.on) u.say('This game stopped working. Reload the page to try again.'); }); };
function open(slug) {
  const m = CATALOG.find(x => x.slug === slug); if (!m) { location.hash = ''; return; } document.title = m.name + ' · Hello Mini Games'; app.className = 'one';
  const best = store.get('best:' + slug, null);
  app.innerHTML = `<a class="back" href="#">‹ All games</a><h1>${esc(m.name)}</h1><div id="root"><p>${esc(m.how)}</p>${m.players > 1 ? '<p class="note">For two or more people on one phone or tablet. With a keyboard: keys A and L.</p>' : ''}${best == null ? '' : `<p class="note">Your best is ${best} of 100.</p>`}<p><button type="button" class="main" data-go style="width:100%">Start</button></p></div><section class="about"><h3>Why it is different</h3><p>${esc(m.twist)}</p><p class="note">${esc(m.near ? 'Closest relatives: ' + m.near + '.' : 'We know no close relative.')} ${m.searched ? 'We searched the web for it on 24 December 2026.' : 'This one was not searched for on the web.'}</p></section>`;
  scrollTo(0, 0); const root = app.querySelector('#root'); root.onclick = e => { if (e.target.closest('[data-go]')) start(m, root); };
}
function home() {
  document.title = 'Hello Mini Games'; app.className = ''; const cats = [...new Set(CATALOG.map(x => x.cat))]; let cat = '', q = '';
  app.innerHTML = `<a class="back" href="../">‹ Hello apps</a><h1>Hello Mini Games</h1><p class="lead">${CATALOG.length} short games about being human: lying clocks, awkward silences, polite faces and shared blankets. Most take a minute or two. No account, and only your best scores are kept, on this device.</p><p><button type="button" class="main" id="any">Surprise me</button></p><label class="lab">Find a game<input type="search" id="q" placeholder="for example: cat, memory, robot"></label><div class="chips" role="group" aria-label="Kinds of games"><button type="button" data-c="" aria-pressed="true">All</button>${cats.map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div><p class="note" id="none" role="status"></p><div id="list"></div>`;
  const draw = () => { const hit = CATALOG.filter(x => (!cat || x.cat === cat) && (x.name + ' ' + x.how + ' ' + x.cat).toLowerCase().includes(q)); app.querySelector('#none').textContent = hit.length ? '' : 'No game matches. Try a shorter word.'; app.querySelector('#list').innerHTML = cats.map(c => { const a = hit.filter(x => x.cat === c); return a.length ? `<h2>${esc(c)}</h2><div class="grid">${a.map(x => { const b = store.get('best:' + x.slug, null); return `<a class="game" href="#/${x.slug}">${b == null ? '' : `<i>best ${b}</i>`}<b>${esc(x.name)}</b><span>${esc(x.line)}</span></a>`; }).join('')}</div>` : ''; }).join(''); };
  app.querySelector('#q').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); }; app.querySelector('#any').onclick = () => { location.hash = '#/' + pick(CATALOG.filter(x => x.players === 1)).slug; };
  app.querySelector('.chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; app.querySelectorAll('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }; draw();
}
const route = () => { live?.quit(); live = null; const m = /^#\/([\w-]+)/.exec(location.hash); if (m) open(m[1]); else home(); };
addEventListener('hashchange', route);

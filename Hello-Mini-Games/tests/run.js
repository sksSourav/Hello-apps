'use strict';
/* A robot plays every game in Chromium: once well (it follows live.key) and once badly (it taps at random).
   Time is simulated, so an hour of play takes about a minute. Run: npm i playwright && node tests/run.js [slug ...] */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = (() => { try { return require('playwright'); } catch { return require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright')); } })();
const ROOT = path.join(__dirname, '..'), PORT = 8126, U = `http://localhost:${PORT}/`;
const CATALOG = new Function(fs.readFileSync(path.join(ROOT, 'catalog.js'), 'utf8') + ';return CATALOG')();
/* luck or drawing skill limits the good robot here; everywhere else it must reach 80 */
const MIN = { 'last-guest': 60, 'first-to-let-go': 40, 'favour-bank': 45, 'parking-gambler': 40, 'your-own-hand': 70, 'back-to-back': 0, 'nearly-perfect': 0, 'suspicious-coin': 45, 'liars-village': 80, 'low-tide': 60, 'find-the-chord': 0 };

/* runs inside the page */
const robot = good => {
  let T = 0, raf = [], id = 1, timers = new Map(); const RT = window.__real = { setTimeout: window.setTimeout.bind(window) };
  performance.now = () => T; const D0 = Date.now(); Date.now = () => D0 + T; window.requestAnimationFrame = f => { raf.push(f); return id++; }; window.setTimeout = (f, ms = 0) => { timers.set(id, { t: T + Math.max(0, ms), f }); return id++; }; window.clearTimeout = i => timers.delete(i);
  const micro = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const ev = (el, type, x, y, pid = 1) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: pid, cancelable: true }));
  window.__bot = async max => {
    let wait = 0, down = {}, hold = null, tapN = 0, tapAt = 0, rnd = 0, seen = null, drawn = 0, board = null; const root = document.getElementById('root');
    while (T < max) {
      T += 1000 / 60; for (const [i, x] of [...timers].sort((a, b) => a[1].t - b[1].t)) if (x.t <= T && timers.delete(i)) { x.f(); await micro(); } const q = raf; raf = []; q.forEach(f => f(T)); await micro();
      const fin = root.querySelector('[data-points]'); if (fin) return { points: +fin.dataset.points, text: document.getElementById('say').textContent, secs: Math.round(T / 1000) }; if (!live) return { dead: 1 };
      const k = live.key, cv = root.querySelector('canvas.play'), ctl = document.getElementById('ctl'), xy = (x, y) => { const b = cv.getBoundingClientRect(), s = Math.min(b.width / 360, b.height / 420); return [b.left + (b.width - 360 * s) / 2 + x * s, b.top + (b.height - 420 * s) / 2 + y * s]; }, pd = (p, x, y) => { const [a, b] = xy(x, y); if (!down[p]) { down[p] = 1; ev(cv, 'pointerdown', a, b, p); } else ev(cv, 'pointermove', a, b, p); }, pu = p => { if (down[p]) { down[p] = 0; if (cv) ev(cv, 'pointerup', 0, 0, p); } };
      if (cv !== board) { down = {}; board = cv; } const hb = ctl.querySelector('.hold'), btn = [...ctl.querySelectorAll('[data-i]:not(:disabled)')], rg = ctl.querySelector('input[type=range]');
      if (!good) { /* careless player */ if (++rnd % 23 === 0) { const b = [...ctl.querySelectorAll('button:not(:disabled)')]; if (b.length) { const c = b[Math.floor(Math.random() * b.length)]; if (c.classList.contains('hold')) { ev(c, 'pointerdown', 9, 9); RT.up = c; } else c.click(); } if (rg) { rg.value = Math.random() * 100; rg.dispatchEvent(new Event('input')); } } if (rnd % 23 === 9 && RT.up) { ev(RT.up, 'pointerup', 9, 9); RT.up = null; } if (cv && rnd % 11 === 0) { const p = 1 + (rnd / 11 | 0) % 2; if (down[p]) pu(p); else pd(p, Math.random() * 360, Math.random() * 420); } if (cv && rnd % 3 === 0 && down[1]) pd(1, Math.random() * 360, Math.random() * 420); continue; }
      if (hb && k) { if (k.hold != null) { if (!hold) { hold = { b: hb, t: T }; ev(hb, 'pointerdown', 9, 9); } else if (T - hold.t >= k.hold - 9) { ev(hold.b, 'pointerup', 9, 9); hold = null; } } else if (k.taps) { if (seen !== hb) { seen = hb; tapN = 0; tapAt = T + 300; } if (T >= tapAt - 8) { ev(hb, 'pointerdown', 9, 9); tapAt += k.taps[tapN++] ?? 1e9; } } continue; }
      hold = null;
      if (cv && k?.at && !Array.isArray(k)) { if (k.up) pu(1); else pd(1, ...k.at); } if (cv && k?.tap && T > wait) { pd(1, ...k.tap); pu(1); wait = T + 60; } if (cv && k?.both != null) { if (k.both) { pd(1, 180, 320); pd(2, 180, 100); } else { pu(1); pu(2); } } if (cv && k?.fn) { k.fn(); if (!btn.length) continue; } if (cv && k?.race != null && T > wait) { const i = k.race + 1; pd(i, 180, i === 1 ? 320 : 100); pu(i); wait = T + 90; }
      if (cv && k?.draw) { drawn++; const a = drawn / 9; if (drawn % 80 < 72) pd(1, 180 + 90 * Math.cos(a), 200 + 90 * Math.sin(a)); else pu(1); continue; }
      if (T < wait) continue; if (live.fix) live.fix();
      if (k?.some && !Array.isArray(k)) { btn.forEach(b => { if (k.some.includes(+b.dataset.i) !== (b.getAttribute('aria-pressed') === 'true')) b.click(); }); ctl.querySelector('[data-done]').click(); wait = T + 250; continue; }
      if (k && k.slide != null && rg) { rg.value = k.slide; rg.dispatchEvent(new Event('input')); ctl.querySelector('button').click(); wait = T + 250; continue; }
      if (btn.length && k !== 'wait' && !(k?.tap)) { const left = btn.map(b => +b.dataset.i), i = Array.isArray(k) ? k.find(x => left.includes(x)) : typeof k === 'number' ? k : btn.length === 1 ? 0 : null; if (i != null) { ctl.querySelector(`[data-i="${i}"]`)?.click(); wait = T + 250; } }
    }
    return { stuck: document.getElementById('say').textContent, key: JSON.stringify(live?.key) };
  };
};
(async () => {
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, server = http.createServer((q, r) => fs.readFile(path.join(ROOT, q.url === '/' ? 'index.html' : q.url.split('?')[0]), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(q.url)] || 'text/html' }); r.end(e ? '' : b); })).listen(PORT), browser = await chromium.launch();
  const fail = []; let checks = 0; const ok = (c, m) => { checks++; if (!c) fail.push(m); }, only = process.argv.slice(2).filter(x => x[0] !== '-'), show = process.argv.includes('-v');
  const page = async init => { const c = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); p.on('request', r => { if (!r.url().startsWith(U)) p.errs.push('contacted ' + r.url()); }); if (init != null) await p.addInitScript(robot, init); return p; };
  const jobs = CATALOG.filter(x => !only.length || only.includes(x.slug)).flatMap(m => [[m, true], [m, false]]), res = {};
  await Promise.all(range(4).map(async () => { for (let j; (j = jobs.shift());) { const [m, good] = j, p = await page(good), say = x => `${m.slug} (${good ? 'good' : 'careless'}): ${x}`; try { await p.goto(U + '#/' + m.slug); await p.click('[data-go]'); const wide = [], r = await Promise.race([p.evaluate(() => window.__bot(900000)), new Promise((_, no) => setTimeout(() => no(new Error('no end after 60 real seconds')), 60000))]); if (await p.evaluate(() => document.documentElement.scrollWidth) > 390) wide.push(1); ok(r.points != null, say(`did not end: ${r.stuck} ${r.key}`)); if (r.points != null) { ok(r.points >= 0 && r.points <= 100 && !/NaN|undefined|Infinity/.test(r.text), say('bad result ' + r.points + ' ' + r.text)); if (good) ok(r.points >= (MIN[m.slug] ?? 80), say(`only ${r.points} points: ${r.text}`)); (res[m.slug] ??= [])[good ? 0 : 1] = r.points; } ok(!wide.length, say('scrolls sideways')); ok(!p.errs.length, say(p.errs[0])); if (show) console.log(m.slug, good ? 'good' : 'careless', JSON.stringify(r)); } catch (e) { ok(false, say(e.message.split('\n')[0] + ' ' + (p.errs[0] || ''))); } await p.context().close(); } }));
  if (!only.length) { ok(CATALOG.length === 100 && new Set(CATALOG.map(x => x.slug)).size === 100, 'not 100 games'); const p = await page(); await p.goto(U); ok(await p.locator('a.game').count() === 100, 'home: not 100 cards'); await p.fill('#q', 'umbrella'); ok(await p.locator('a.game').count() >= 1, 'home: search'); await p.fill('#q', ''); await p.click('[data-c="Machines"]'); ok(await p.locator('a.game').count() === 8, 'home: filter'); await p.goto(U + '#/in-step'); await p.click('[data-go]'); await p.waitForTimeout(300); await p.evaluate(() => live.done(64, 'x')); await p.waitForTimeout(100); await p.goto(U + '#/shy-bird'); await p.click('[data-go]'); await p.waitForTimeout(300); await p.evaluate(() => { window.old = live; location.hash = '#/in-step'; }); await p.waitForTimeout(300); ok(await p.evaluate(() => !old.on), 'leaving a game does not stop it'); ok(/64/.test(await p.textContent('body')), 'best score is not kept'); ok(!p.errs.length, 'home: ' + p.errs[0]); }
  const hard = Object.entries(res).filter(([s, [a, b]]) => b >= a && a != null && !(s in MIN)).map(x => x[0]); if (hard.length) console.log('Careless play scored as well as good play in:', hard.join(', '));
  await browser.close(); server.close(); console.log(fail.length ? fail.join('\n') + `\n\n${fail.length} of ${checks} checks failed` : `All ${checks} checks passed`); process.exit(fail.length ? 1 : 0);
})();
function range(n) { return [...Array(n).keys()]; }

'use strict';
/* Shared by Hello Quantum Games and Hello AI Games. Loaded after kit.js, it swaps in a catalogue that is written next to the
   games, pages that explain the idea behind a game, and a grid for board games. PAGE is set in each index.html. */
const CATALOG = [], CAT = { name: '' };
const kind = name => { CAT.name = name; };
/* one game: its address, name, one line for the list, the rules, the idea behind it, and the game itself */
const N = (slug, name, line, how, idea, run) => { if (GAMES[slug]) throw Error('two games are called ' + slug); CATALOG.push({ slug, name, line, how, idea, cat: CAT.name, players: 1 }); G(slug, run); };

/* a board of buttons. cells: text, or { t, html, cls, label }. more: buttons under the board, numbered from 1000 */
const cellsHTML = (cells, n, ok, more = []) => `<div class="opts cells" style="--n:${n}">${cells.map((c, i) => { const o = typeof c === 'object' && c ? c : { t: c }; return `<button type="button" data-i="${i}" class="${o.cls || ''}" ${ok(i) ? '' : 'disabled'} aria-label="${esc(`Row ${(i / n | 0) + 1}, column ${i % n + 1}: ${o.label ?? (o.t || 'empty')}`)}">${o.html ?? esc(o.t ?? '')}</button>`; }).join('')}</div>${more.length ? `<div class="opts" style="--n:${more.length};margin-top:8px">${more.map((m, i) => `<button type="button" data-i="${1000 + i}">${esc(m)}</button>`).join('')}</div>` : ''}`;
Game.prototype.grid = function (q, cells, n, right, ok = () => true, more = []) { if (q != null) this.say(q); this.key = right; return this.p(end => { this.ctl.innerHTML = cellsHTML(cells, n, ok, more); this.ctl.onclick = e => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; this.key = null; this.ctl.onclick = null; end(+b.dataset.i); }; }); };
Game.prototype.view = function (cells, n) { this.key = null; this.ctl.innerHTML = cellsHTML(cells, n, () => false); };
const disc = c => ({ html: `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="${c}"/></svg>` });

function open(slug) {
  const m = CATALOG.find(x => x.slug === slug); if (!m) { location.hash = ''; return; } document.title = `${m.name} · ${PAGE.name}`; app.className = 'one'; const best = store.get('best:' + slug, null);
  app.innerHTML = `<a class="back" href="#">‹ All games</a><h1>${esc(m.name)}</h1><div id="root"><p>${esc(m.how)}</p>${best == null ? '' : `<p class="note">Your best is ${best} of 100.</p>`}<p><button type="button" class="main" data-go style="width:100%">Start</button></p></div><section class="about"><h3>${esc(PAGE.about)}</h3><p>${esc(m.idea)}</p></section>`;
  scrollTo(0, 0); const root = app.querySelector('#root'); root.onclick = e => { if (e.target.closest('[data-go]')) start(m, root); };
}
function home() {
  document.title = PAGE.name; app.className = ''; const cats = [...new Set(CATALOG.map(x => x.cat))]; let cat = '', q = '';
  app.innerHTML = `<a class="back" href="../">‹ Hello apps</a><h1>${esc(PAGE.name)}</h1><p class="lead">${CATALOG.length} ${esc(PAGE.lead)}</p><p><button type="button" class="main" id="any">Surprise me</button></p><label class="lab">Find a game<input type="search" id="q" placeholder="${esc(PAGE.hint)}"></label><div class="chips" role="group" aria-label="Kinds of games"><button type="button" data-c="" aria-pressed="true">All</button>${cats.map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div><p class="note" id="none" role="status"></p><div id="list"></div><p class="note" style="margin-top:30px">${esc(PAGE.foot)}</p>`;
  const draw = () => { const hit = CATALOG.filter(x => (!cat || x.cat === cat) && [x.name, x.line, x.how, x.idea, x.cat].join(' ').toLowerCase().includes(q)); app.querySelector('#none').textContent = hit.length ? '' : 'No game matches. Try a shorter word.'; app.querySelector('#list').innerHTML = cats.map(c => { const a = hit.filter(x => x.cat === c); return a.length ? `<h2>${esc(c)}</h2><div class="grid">${a.map(x => { const b = store.get('best:' + x.slug, null); return `<a class="game" href="#/${x.slug}">${b == null ? '' : `<i>best ${b}</i>`}<b>${esc(x.name)}</b><span>${esc(x.line)}</span></a>`; }).join('')}</div>` : ''; }).join(''); };
  app.querySelector('#q').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); }; app.querySelector('#any').onclick = () => { location.hash = '#/' + pick(CATALOG).slug; };
  app.querySelector('.chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; app.querySelectorAll('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }; draw();
}

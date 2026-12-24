'use strict';
T('think-first', { mount(el, slug) {
  let log = store.get('log:' + slug, []);
  const draw = () => {
    store.set('log:' + slug, log); const done = log.filter(x => x.r != null), openQ = log.filter(x => x.r == null);
    const band = [50, 70, 90].map(c => { const a = done.filter(x => x.c === c); return [c === 50 ? 'Just a guess' : c === 70 ? 'Fairly sure' : 'Very sure', a.length, a.length ? n(sum(a.map(x => x.r)) / a.length * 100) + '%' : 'none yet']; });
    el.innerHTML = html`<form id="f"><label class="lab">What do you want to ask the AI?<input id="q" required maxlength="300"></label><label class="lab" style="margin-top:12px">Your own answer first, in one or two sentences<textarea id="g" rows="3" required></textarea></label><div class="bar">${[[50, 'Just a guess'], [70, 'Fairly sure'], [90, 'Very sure']].map(([c, l]) => html`<button class="${c === 70 ? 'main' : ''}" data-c="${c}">${l}</button>`)}</div><p class="note">Pick how sure you are. Then go and ask the AI, and come back.</p></form>
      ${openQ.length > 0 && html`<h2>How did your answer hold up?</h2>`}${openQ.map(x => html`<div class="row" style="padding-right:12px"><div><p><b>${x.q}</b></p><p>You said: ${x.g}</p><div class="bar"><button data-r="1" data-id="${x.id}">I was right</button><button data-r="0.5" data-id="${x.id}">Partly</button><button data-r="0" data-id="${x.id}">I was wrong</button></div></div></div>`)}
      ${done.length > 0 && html`<h2>Your record</h2><p class="big">${n(sum(done.map(x => x.r)) / done.length * 100)}% right on ${pl(done.length, 'question')}</p>${table(['When you were', 'Questions', 'Right'], band)}<p class="note">If “very sure” is right less often than about 90%, check those answers more. If “just a guess” is often right, you need the AI less than you think.</p><button id="wipe">Clear my record</button>`}`.s;
    el.querySelector('#f').onsubmit = e => { e.preventDefault(); log.push({ id: Date.now(), q: el.querySelector('#q').value, g: el.querySelector('#g').value, c: +(e.submitter?.dataset.c || 70), r: null }); draw(); };
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { log.find(x => x.id === +b.dataset.id).r = +b.dataset.r; draw(); });
    const w = el.querySelector('#wipe'); if (w) w.onclick = () => { log = []; draw(); };
  }; draw();
} });

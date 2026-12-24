'use strict';
T('people-or-bots', { mount(el, slug) {
  let log = store.get('log:' + slug, {});
  const add = (k, x) => { const d = today(); log[d] ??= { p: 0, b: 0 }; log[d][k] = Math.max(0, log[d][k] + x); draw(); };
  const draw = () => {
    store.set('log:' + slug, log); const days = [...Array(7)].map((_, i) => today(i - 6)), get = d => log[d] || { p: 0, b: 0 }, P = sum(days.map(d => get(d).p)), B = sum(days.map(d => get(d).b)), t = get(today());
    el.innerHTML = html`<p>Tap after a real conversation. Voice, video, chat and face to face all count.</p><div class="pad"><button data-k="p" data-x="10">10 min with a person</button><button data-k="p" data-x="30">30 min with a person</button><button data-k="b" data-x="10">10 min with a chatbot</button><button data-k="b" data-x="30">30 min with a chatbot</button></div><div class="bar"><button data-k="p" data-x="-10">Take 10 off people</button><button data-k="b" data-x="-10">Take 10 off chatbots</button></div>
      <p class="big">Today: ${dur(t.p)} with people, ${dur(t.b)} with chatbots</p>${P + B > 0 ? html`<h2>Last 7 days</h2>${table(['Day', 'People', 'Chatbots'], days.map(d => [fd(D(d)), dur(get(d).p), dur(get(d).b)]))}${bars([{ l: 'People', v: P, t: dur(P), c: 'good' }, { l: 'Chatbots', v: B, t: dur(B) }])}<p>${B > P ? 'More of your talking went to chatbots than to people this week. Is there someone you could call today?' : 'Most of your talking was with people this week.'}</p><button id="wipe">Clear everything</button>` : html`<p class="note">The week appears here after your first tap.</p>`}`.s;
    el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => add(b.dataset.k, +b.dataset.x)); const w = el.querySelector('#wipe'); if (w) w.onclick = () => { log = {}; draw(); };
  }; draw();
} });

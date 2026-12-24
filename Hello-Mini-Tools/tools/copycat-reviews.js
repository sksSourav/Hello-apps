'use strict';
T('copycat-reviews', {
  fields: [A('r', 'Paste reviews, with an empty line between them', 'Great product, works exactly as described and arrived quickly. My whole family loves it!\n\nThe lid started to leak after two weeks, but the shop sent a new one.\n\nI bought this last month. It works exactly as described and arrived quickly. Highly recommend to everyone.\n\nMy whole family loves it! Highly recommend to everyone.', { rows: 12 })],
  run(v) {
    const rv = v.r.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean), K = 4, idx = new Map(); if (rv.length < 2) return [note('Paste at least two reviews.')];
    const W = rv.map(words); W.forEach((w, i) => { for (let a = 0; a + K <= w.length; a++) { const g = w.slice(a, a + K).join(' '); (idx.get(g) || idx.set(g, new Set()).get(g)).add(i); } });
    const share = W.map((w, i) => { const cov = new Set(); for (let a = 0; a + K <= w.length; a++) if (idx.get(w.slice(a, a + K).join(' ')).size > 1) for (let b = a; b < a + K; b++) cov.add(b); return { i, cov, s: w.length ? cov.size / w.length : 0 }; });
    const ph = new Map(); share.forEach(({ i, cov }) => { const w = W[i]; for (let a = 0; a < w.length; a++) if (cov.has(a) && !cov.has(a - 1)) { let b = a; while (cov.has(b + 1)) b++; const t = w.slice(a, b + 1).join(' '); ph.set(t, (ph.get(t) || new Set()).add(i)); } }); const susp = share.filter(x => x.s > 0.35), rate = susp.length / rv.length;
    const mark = i => { let k = -1; return rv[i].split(/([\p{L}\p{N}'’]+)/gu).map(t => /[\p{L}\p{N}]/u.test(t) ? (k++, share[i].cov.has(k) ? html`<mark>${t}</mark>` : t) : t); };
    return [big(susp.length ? `${susp.length} of ${rv.length} reviews repeat each other` : 'These reviews use their own words', rate > 0.3 ? 'bad' : susp.length ? 'warn' : 'good'), share.map(x => html`<div class="row" style="padding-right:12px"><p>${mark(x.i)}<br><span class="note">${n(x.s * 100)}% also appears in another review</span></p></div>`), note('Short phrases such as “highly recommend” are normal. Whole sentences that return under different names are not. Read the 3-star reviews first, because nobody buys those.')];
  } });

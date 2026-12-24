'use strict';
T('quote-check', {
  fields: [X('q', 'The quote', 'We will never raise prices for loyal customers', { wide: 1 }), A('src', 'The source: speech, transcript, article or email', 'Thank you all for coming. As I said last year, we will try not to raise prices for our loyal customers in 2027. That is our aim, not a promise.', { rows: 8 })],
  run(v) {
    const parts = v.q.split(/…|\.{3}|\[\.{3}\]/).map(x => words(x)).filter(x => x.length), src = [...v.src.matchAll(/[\p{L}\p{N}'’]+/gu)].map(q => ({ w: q[0].toLowerCase().replace(/’/g, "'"), i: q.index, e: q.index + q[0].length }));
    if (!parts.length || !src.length) return [note('Paste a quote and the text it should come from.')];
    const res = parts.map(q => {
      let best = { score: -1 };
      for (let i = 0; i < src.length; i++) for (const len of new Set([q.length, Math.ceil(q.length * 1.25), Math.ceil(q.length * 1.6), q.length + 1, Math.max(1, q.length - 1)])) {
        const win = src.slice(i, i + len), L = Array.from({ length: q.length + 1 }, () => new Uint16Array(win.length + 1));
        for (let a = 1; a <= q.length; a++) for (let b = 1; b <= win.length; b++) L[a][b] = q[a - 1] === win[b - 1].w ? L[a - 1][b - 1] + 1 : Math.max(L[a - 1][b], L[a][b - 1]);
        const s = 2 * L[q.length][win.length] / (q.length + win.length); if (s > best.score) best = { score: s, win, L };
      }
      const diff = []; for (let a = q.length, b = best.win.length; a || b;) { if (a && b && q[a - 1] === best.win[b - 1].w) { diff.unshift(html`${q[a - 1]} `); a--; b--; } else if (b && (!a || best.L[a][b - 1] >= best.L[a - 1][b])) { diff.unshift(html`<ins>${best.win[b - 1].w}</ins> `); b--; } else { diff.unshift(html`<del>${q[a - 1]}</del> `); a--; } }
      const s0 = best.win[0].i, e0 = best.win.at(-1).e; return { ...best, diff, ctx: html`…${v.src.slice(Math.max(0, s0 - 90), s0)}<mark>${v.src.slice(s0, e0)}</mark>${v.src.slice(e0, e0 + 90)}…` };
    });
    const low = Math.min(...res.map(r => r.score));
    return [big(low === 1 ? 'Word for word' : low > 0.55 ? 'Close, but changed' : 'Not found in this text', low === 1 ? 'good' : low > 0.55 ? 'warn' : 'bad', low === 1 && parts.length > 1 ? 'Every part is there. Read what was cut out at the dots.' : ''), res.map(r => [h('In the source'), p(r.ctx), r.score < 1 && r.score > 0.4 && [h('What changed'), p(r.diff), note('Red and struck through: only in the quote. Green: only in the source.')]])];
  } });

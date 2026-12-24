'use strict';
/* OTHER PEOPLE */
G('i-cut-you-choose', async u => {
  const E = ['🍓', '🍫', '🥜', '🍋'], pts = [];
  for (let k = 0; k < 5; k++) {
    let cake, kid, you, best; do { cake = range(9).map(() => R(4)); kid = shuf([0, 1, 3, 5]); you = shuf([0, 1, 3, 5]); const val = c => { const a = cake.slice(0, c), b = cake.slice(c), v = (x, w) => sum(x.map(i => w[i])), kidA = v(a, kid) >= v(b, kid); return v(kidA ? b : a, you); }; cake.val = range(8).map(i => val(i + 1)); best = Math.max(...cake.val); } while (cake.val.filter(x => x === best).length > 2 || best < 8);
    u.hud(`Cake ${k + 1} of 5`); u.show({ html: `<div><div style="font-size:26px;letter-spacing:2px">${cake.map(i => E[i]).join('')}</div><table><tr><th></th>${E.map(e => `<th>${e}</th>`).join('')}</tr><tr><td>Your sister likes</td>${kid.map(x => `<td>${x}</td>`).join('')}</tr><tr><td>You like</td>${you.map(x => `<td>${x}</td>`).join('')}</tr></table></div>` });
    const a = await u.ask('Cut after which piece? Your sister picks the side she likes more. You get the rest.', range(8).map(i => i + 1), cake.val.indexOf(best), { n: 8 }); pts.push(Math.max(0, 100 - (1 - cake.val[a] / best) * 250)); u.say(cake.val[a] === best ? 'The best cut there is.' : `You got ${cake.val[a]}. Cutting after ${cake.val.indexOf(best) + 1} gives ${best}.`); (cake.val[a] === best ? yes : no)(); await u.wait(1700);
  }
  u.done(avg(pts), 'The one who cuts must think like the one who picks.');
});
G('reverse-rumour', async u => {
  const S = ['🐟', '🐻', '🌹', '🎩', '🔔'], P = [['swaps the first two', a => [a[1], a[0], ...a.slice(2)]], ['tells it backwards', a => [...a].reverse()], ['puts the last one first', a => [a[3], ...a.slice(0, 3)]], ['swaps the last two', a => [a[0], a[1], a[3], a[2]]], ['turns every 🐟 into 🐻', a => a.map(x => x === '🐟' ? '🐻' : x)], ['swaps the middle two', a => [a[0], a[2], a[1], a[3]]]]; let ok = 0;
  for (let k = 0; k < 5; k++) {
    let ppl, src, end, O; const run = a => ppl.reduce((x, q) => q[1](x), a); do { ppl = shuf(P).slice(0, 2 + Math.floor(k / 2)); src = shuf(S).slice(0, 4); end = run(src); O = [src]; for (let i = 0; i < 200 && O.length < 4; i++) { const x = [...src]; const a = R(4), b = R(4); [x[a], x[b]] = [x[b], x[a]]; const y = R(3) ? x : shuf(src); if (run(y).join() !== end.join() && !O.some(o => o.join() === y.join())) O.push(y); } } while (O.length < 4); O = shuf(O);
    u.hud(`Rumour ${k + 1} of 5`, `${ok} right`); u.show({ html: `<div>${ppl.map((q, i) => `${i + 1}. ${['Aunt May', 'Bruno', 'Cleo', 'Uncle Dan'][i]} ${q[0]}.`).join('<br>')}<br><br>Grandpa must hear: <b style="font-size:26px">${end.join('')}</b></div>` }, 'text'); if (await u.ask('What do you tell the first person?', O.map(o => o.join('')), O.indexOf(src), { mark: true }) === O.indexOf(src)) ok++;
  }
  u.done(ok * 20, `Grandpa heard the truth ${ok} of 5 times.`);
});
G('share-umbrella', async u => {
  const wet = [0, 0], X = [150, 210]; let ang = 0, to = 0, nx = 2, T = 40; u.say('One umbrella, two people, turning wind. Move it so that nobody gets wetter than the other.');
  const D = range(70).map(() => [rr(-60, 420), rr(0, 420)]); await u.play((dt, t) => { if (t > nx) { to = rr(-0.85, 0.85); nx = t + rr(1.6, 3.4) - Math.min(1, t / 40); } ang += (to - ang) * dt * 1.6; const ux = u.P.x, uy = 175, reach = 62; D.forEach(d => { d[1] += 420 * dt; d[0] += 420 * ang * dt; if (d[1] > 420) { d[1] = 0; d[0] = rr(-150, 510); } const cx = d[0] - (d[1] - uy) * ang; if (d[1] > uy && Math.abs(cx - ux) < reach) return; line(d[0], d[1], d[0] - ang * 12, d[1] - 12, '#4a6fa5', 2); });
    X.forEach((x, i) => { let n = 0; for (let k = -2; k <= 2; k++) { const sx = x + k * 10 - (265 - uy) * ang; if (Math.abs(sx - ux) >= reach) n++; } wet[i] += n / 5 * dt * 12; text(i ? '🧍‍♀️' : '🧍', x, 295, 62); meter(i ? 230 : 30, 390, 100, wet[i] / 100, '#4a8fe5', i ? 'Your friend' : 'You'); }); g.fillStyle = BAD; g.beginPath(); g.arc(ux, uy, reach, Math.PI, 0); g.fill(); line(ux, uy, 180, 285, '#999', 3); u.hud(`Wind ${ang < -0.15 ? '←' : ang > 0.15 ? '→' : '·'}`, Math.ceil(T - t) + ' s'); u.key = { at: [180 - 90 * ang, 175] }; if (t > T || Math.max(...wet) >= 100) return 1; }, { cursor: [180, 175] });
  u.done(104 - Math.max(...wet), `You are ${Math.round(wet[0])}% wet, your friend ${Math.round(wet[1])}%. The wetter one counts.`);
});
G('favour-bank', async u => {
  const N = ['Ana', 'Ben', 'Chen', 'Dee', 'Eli'], p = shuf([0.15, 0.35, 0.55, 0.75, 0.95]), log = N.map(() => ''); let got = 0;
  for (let d = 0; d < 16; d++) { const w = d > 11 ? 3 : 1; u.hud(`Day ${d + 1} of 16`, `${got} points`); u.show({ html: `<table>${N.map((x, i) => `<tr><td>${x}</td><td style="letter-spacing:3px">${log[i] || '<span class="note">you never helped</span>'}</td></tr>`).join('')}</table>` }); const i = await u.ask(w > 1 ? 'Now you really need help. Worth 3 points each. Who do you count on?' : 'Whose cat do you feed today? Some people return a favour, some do not.', N, p.indexOf(0.95), { n: 3 }), back = Math.random() < p[i]; log[i] += back ? '🟢' : '⚪'; if (back) got += w; u.say(back ? `${N[i]} helped you back.` : `${N[i]} “forgot”.`); (back ? yes : no)(); await u.wait(750); }
  u.done(got / 21 * 100, `You got ${got} of 24 points. ${N[p.indexOf(0.95)]} was the one to trust, ${N[p.indexOf(0.15)]} never was.`);
});
G('right-gossip', async u => {
  const N = ['Ana', 'Ben', 'Chen', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal'], pts = [];
  for (let k = 0; k < 4; k++) {
    let next, good, all; const reach = s => { let on = new Set([s]); for (let d = 0; d < 3; d++) on = new Set([...on, ...[...on].flatMap(i => next[i])]); return on; }; do { next = N.map((_, i) => shuf(range(8).filter(j => j !== i)).slice(0, 1 + (Math.random() < 0.3 + k * 0.1 ? 1 : 0))); all = range(8).slice(2); good = all.filter(i => { const r = reach(i); return r.has(0) && !r.has(1); }); } while (good.length !== 1); let choice = -1;
    u.hud(`Secret ${k + 1} of 4`); u.say('Tell one person. In 3 days the secret must reach Ana, and never Ben. Arrows show who tells whom.'); const at = i => [180 + 135 * Math.sin(i * Math.PI / 4), 205 - 145 * Math.cos(i * Math.PI / 4)];
    const board = u.play(() => { next.forEach((q, i) => q.forEach(j => { const [x, y] = at(i), [a, b] = at(j), l = hyp(a - x, b - y), ux = (a - x) / l, uy = (b - y) / l, sx = -uy * 5, sy = ux * 5; line(x + ux * 27 + sx, y + uy * 27 + sy, a - ux * 32 + sx, b - uy * 32 + sy, '#56627a', 2); const hx = a - ux * 30 + sx, hy = b - uy * 30 + sy; line(hx, hy, hx - ux * 9 - uy * 6, hy - uy * 9 + ux * 6, '#8fa0c0', 3); line(hx, hy, hx - ux * 9 + uy * 6, hy - uy * 9 - ux * 6, '#8fa0c0', 3); })); N.forEach((n, i) => { const [x, y] = at(i), r = choice >= 0 && reach(choice).has(i); circ(x, y, 25, i === 0 ? '#1f5a3c' : i === 1 ? '#6b2329' : r ? '#22406f' : '#1c1f27'); if (r) ring(x, y, 27, WARN, 3); text(n, x, y, 14); }); if (choice >= 0 && now() > choice2 + 2000) return 1; }); let choice2 = 0;
    const a = await u.ask(null, N.slice(2), all.indexOf(good[0]), { n: 3 }); choice = all[a]; choice2 = now(); const r = reach(choice), ok = choice === good[0]; pts.push(ok ? 100 : r.has(0) !== r.has(1) && r.has(0) ? 100 : 0); u.say(ok ? 'Ana knows. Ben has no idea.' : r.has(1) ? 'Ben knows. Run.' : 'It never reached Ana.'); (ok ? yes : no)(); await board;
  }
  u.done(avg(pts), 'A secret is only as safe as the third person.');
});
G('somebody-should', async u => {
  const N = shuf(['Ana', 'Ben', 'Chen', 'Dee']), pat = [2.5, 5, 9, 14], hist = []; let cost = 0, opt = 0;
  for (let k = 0; k < 8; k++) {
    const home = shuf(range(4)).slice(0, 2), T = home.map(i => pat[i] * rr(0.85, 1.15)), first = Math.min(...T), who = home[T.indexOf(first)], wait0 = Math.min(...home.map(i => pat[i])) < 7; let done = 0; opt += wait0 ? first : 7; u.hud(`Bin ${k + 1} of 8`, `Cost ${cost.toFixed(0)}`); u.say(`The bin smells. At home: you, ${home.map(i => N[i]).join(' and ')}. Smell costs 1 a second. Doing it costs 7.`); const t0 = now(); let stop; const end = new Promise(ok => { stop = ok; }); u.ask(null, ['Fine, I will do it'], 0, { n: 1 }).then(() => { if (!done) { done = 1; stop(); } }); u.key = wait0 ? 'wait' : 0;
    const tick = async () => { while (!done && u.on) { const t = (now() - t0) / 1000; u.show(`🗑️ ${'💨'.repeat(Math.min(8, 1 + Math.floor(t / 1.5)))}`); if (t > first) { done = 2; stop(); return; } await u.wait(80); } }; tick(); await end; if (!u.on) return; u.ctl.innerHTML = ''; u.key = null; const t = (now() - t0) / 1000; cost += t + (done === 1 ? 7 : 0); if (done === 2) hist.push(N[who]); u.show(done === 1 ? 'You did it. Nobody noticed.' : `${N[who]} sighed and did it after ${t.toFixed(0)} seconds.`, 'text'); await u.wait(1300);
  }
  u.done(108 - Math.max(0, cost - opt) * 1.6, `${N[0]} always gives in first. ${N[3]} would rather move out.`);
});
G('liars-village', async u => {
  const D = ['North', 'East', 'South', 'West'], pts = [];
  for (let k = 0; k < 3; k++) {
    const N = shuf(['🧔 The baker', '👵 The widow', '👮 The guard']), F = shuf([d => d, d => (d + 2) % 4, d => d % 2 ? 4 - d : d]), gold = R(4), log = [];
    for (let q = 0; q < 4; q++) { u.hud(`Village ${k + 1} of 3`, `Question ${q + 1} of 4`); u.show({ html: `<div>One tells the truth. One always says the opposite. One mixes up east and west.<br><span class="note">You know that the sun rises in the east, and that the snow is in the north.</span>${log.map(l => `<br>${esc(l)}`).join('')}</div>` }, 'text'); const i = await u.ask('Whom do you ask?', N, 0, { n: 3 }), w = await u.ask(`What do you ask ${N[i].slice(3).toLowerCase()}?`, ['Where is the sunrise?', 'Where is the snow?', 'Where is the gold?'], 2, { n: 1 }); log.push(`${N[i]}: ${['sunrise', 'snow', 'gold'][w]} is ${D[F[i]([1, 0, gold][w])].toLowerCase()}.`); }
    u.show({ html: `<div>${log.map(esc).join('<br>')}</div>` }, 'text'); const a = await u.ask('Which way do you walk to the gold?', D, gold, { mark: true }); pts.push(a === gold ? 100 : 0); u.say(a === gold ? 'Gold.' : `It was ${D[gold].toLowerCase()}. ${N[F.findIndex(f => f(1) === 1 && f(0) === 0)].slice(3)} told the truth.`); await u.wait(1500);
  }
  u.done(avg(pts), 'You do not need honest people. You need to know how they are wrong.');
});
G('nobody-envies', async u => {
  const E = ['🪑', '🖼️', '🎸', '🕰️', '🐶', '🚲'], N = ['Ana', 'Ben', 'Chen'], pts = [];
  for (let k = 0; k < 3; k++) {
    let V, sol; const free = a => N.every((_, p) => { const s = q => sum(a.map((o, i) => o === q ? V[p][i] : 0)); return N.every((_, q) => s(p) >= s(q)); }); do { V = N.map(() => E.map(() => R(9))); sol = []; for (let c = 0; c < 729; c++) { const a = range(6).map(i => Math.floor(c / 3 ** i) % 3); if (free(a)) sol.push(a); } } while (sol.length < 1 || sol.length > 24 - k * 7);
    const own = Array(6).fill(0); let bad = 0, fin = false; u.hud(`Family ${k + 1} of 3`); while (!fin) { u.show({ html: `<table><tr><th></th>${E.map(e => `<th>${e}</th>`).join('')}</tr>${N.map((n, p) => `<tr><td>${n}</td>${V[p].map((v, i) => `<td${own[i] === p ? ' style="color:var(--good);font-weight:700"' : ''}>${v}</td>`).join('')}</tr>`).join('')}</table>` }); const wrong = own.findIndex((o, i) => o !== sol[0][i]), i = await u.ask('Share the things so that nobody would rather have someone else’s pile. Tap to pass one on.', [...E.map((e, i) => `${e} ${N[own[i]]}`), 'It is fair'], wrong < 0 ? 6 : wrong, { n: 3 }); if (i < 6) own[i] = (own[i] + 1) % 3; else if (free(own)) { yes(); fin = true; } else { bad++; no(); const p = N.findIndex((_, p) => { const s = q => sum(own.map((o, i) => o === q ? V[p][i] : 0)); return N.some((_, q) => s(q) > s(p)); }); u.say(`${N[p]} is jealous.`); await u.wait(1200); if (bad >= 5) fin = true; } }
    pts.push(bad >= 5 ? 0 : 100 - bad * 18); u.say(bad >= 5 ? 'The family no longer speaks.' : 'Everyone is happy with their own pile.'); await u.wait(1300);
  }
  u.done(avg(pts), 'Fair does not mean equal. It means nobody wants to swap.');
});
G('who-says-sorry', async u => {
  const N = ['Ana', 'Ben', 'Chen', 'Dee', 'Eli', 'Fay', 'Gus'], pts = [];
  for (let k = 0; k < 4; k++) {
    let W, sol; const run = s => { const on = new Set(s); for (let c = true; c;) { c = false; W.forEach((w, i) => { if (!on.has(i) && w.f.filter(x => on.has(x)).length >= w.n) { on.add(i); c = true; } }); } return on; }, all = []; for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) all.push([i, j]); do { W = N.map((_, i) => { const f = shuf(range(7).filter(j => j !== i)).slice(0, 2 + R(2)); return { f, n: Math.min(f.length, 1 + (Math.random() < 0.72 ? 1 : 0)) }; }); sol = all.filter(p => run(p).size === 7); } while (sol.length < 1 || sol.length > 2);
    let tries = 0, fin = false; while (!fin) { u.hud(`Quarrel ${k + 1} of 4`, `Try ${tries + 1} of 4`); u.show({ html: `<div>${W.map((w, i) => `<b>${N[i]}</b> says sorry after ${w.n === w.f.length ? '' : `${w.n} of `}${w.f.map(j => N[j]).join(w.n === w.f.length ? ' and ' : ', ')}.`).join('<br>')}</div>` }, 'text'); const s = await u.some('Talk to two people. They go first. Who starts, so that everyone says sorry?', N, sol[0], { max: 2 }); const r = run(s); tries++; if (r.size === 7) { fin = true; pts.push(110 - tries * 20 + 10); yes(); u.say('All seven said sorry.'); } else { no(); u.say(`It stopped at ${r.size}. ${N.filter((_, i) => !r.has(i)).join(', ')} ${7 - r.size > 1 ? 'are' : 'is'} still angry.`); if (tries >= 4) { fin = true; pts.push(0); } } await u.wait(1700); }
  }
  u.done(avg(pts.map(p => Math.min(100, p))), 'Somebody has to be first. It matters who.');
});
G('unwritten-rules', async u => {
  const A = shuf(['🥢 Pick up the sticks', '🙇 Bow', '🍵 Sip the tea', '👏 Clap once', '🥣 Turn the bowl', '🧣 Fold the cloth']), rule = shuf(range(6)), odd = [2 + R(3), 0]; let bad = 0; const n = [0, 0, 0];
  for (let k = 0; k < 3; k++) { const ord = [...rule]; if (k === 2) { const i = odd[0]; [ord[i - 1], ord[i]] = [ord[i], ord[i - 1]]; } u.show(k === 2 ? 'Dinner 3. Grandmother is here. With her, two things next to each other are the other way round.' : `Dinner ${k + 1} of 3. Nobody tells you the rules.`, 'text'); await u.wait(k === 2 ? 3000 : 1400); let i = 0; const did = []; while (i < 6) { u.hud(`Dinner ${k + 1} of 3`, pl(bad, 'gasp')); u.show(did.length ? did.join(' ') : '🤫 Everyone is watching you.'); const a = await u.ask('What do you do next?', A, ord[i], { n: 2 }); if (a === ord[i]) { did.push(A[a].slice(0, 2)); i++; tone(500 + i * 40, 80); } else { bad++; n[k]++; no(); u.show('😱 The whole table gasps.'); await u.wait(650); } } yes(); }
  u.done(110 - Math.max(0, n[0] - 6) * 3 - n[1] * 10 - Math.max(0, n[2] - 1) * 10, `Gasps: ${n.join(', ')}. The first dinner is free, more or less.`);
});
G('last-biscuit', async u => {
  const G0 = [['👴 Uncle', 'takes 2 while 5 or more are left, else 1 if more than 2 are left', n => n >= 5 ? 2 : n > 2 ? 1 : 0], ['👩 Aunt', 'takes 1 if the number is even and more than 1', n => n > 1 && n % 2 === 0 ? 1 : 0], ['🧒 Cousin', 'takes 1 while 4 or more are left', n => n >= 4 ? 1 : 0]], pts = [];
  for (let k = 0; k < 3; k++) {
    const start = 13 + k * 2 + R(2), P = shuf(G0), turn = n => P.reduce((x, p) => x - p[2](x), n), memo = {}, best = (n, r, d = 0) => { if (d > 12) return 0; const m = `${n},${r},${d}`; if (memo[m] != null) return memo[m]; let b = 0; for (const t of [0, 1, 2]) if (n - t >= 1 && !(t === 2 && r)) b = Math.max(b, t + (turn(n - t) === n && !t ? 0 : best(turn(n - t), t === 2, d + 1))); return memo[m] = b; }; const goal = best(start, false); let n = start, mine = 0, r = false, d = 0, end = '';
    while (!end) { u.hud(`Tea ${k + 1} of 3`, `You ate ${mine}`); u.show({ html: `<div style="font-size:24px">${'🍪'.repeat(n)}</div><div class="note" style="text-align:left">${P.map(p => `${p[0]} ${p[1]}.`).join('<br>')}</div>` }); const O = [0, 1, 2].filter(t => t <= n && !(t === 2 && r)), val = t => n - t < 1 ? -9 : t + (turn(n - t) === n && !t ? 0 : best(turn(n - t), t === 2, d + 1)), right = O.reduce((a, t, i) => val(t) > val(O[a]) ? i : a, 0); const t = O[await u.ask(r ? 'You took two last time, so now at most one. Never take the last biscuit.' : 'Your turn. Never take the last biscuit.', O.map(t => t ? `Take ${t}` : 'No, thank you'), right, { n: 3 })]; mine += t; n -= t; d++; if (n < 1) { mine = 0; end = 'You took the last biscuit. Silence. You get no points for this tea.'; break; } for (const p of P) { const q = p[2](n); u.say(`${p[0]} ${q ? `takes ${q}` : 'says no, thank you'}.`); n -= q; await u.wait(520); } if (d > 12 || (!t && P.every(p => !p[2](n))) || (n === 1)) end = 'One biscuit is left. Nobody will ever eat it.'; r = t === 2; }
    pts.push(mine / goal * 100); u.show(`${end} You ate ${mine}, the best possible was ${goal}.`, 'text'); await u.wait(2200);
  }
  u.done(avg(pts), 'Every family has a last biscuit.');
});

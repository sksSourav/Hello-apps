'use strict';
/* AWKWARD MOMENTS */
G('awkward-silence', async u => {
  const T = shuf([['So I went to the doctor…', 'and he looked at me…', 'and said: you are the doctor.'], ['My sister called…', 'she never calls…', 'she wanted my password.'], ['I have thought about it…', 'for a long time…', 'I am getting a parrot.'], ['The thing about boats is…', 'and I mean all boats…', 'they are wet.'], ['You know what I like?', 'Soup.'], ['I once met a famous actor…', 'well, I saw him…', 'on television.'], ['Yesterday I nearly…', 'no, wait…', 'it was Tuesday…', 'I nearly bought a tent.'], ['My neighbour is strange…', 'he smiles.'], ['When I was young…', 'we had one shoe…', 'and we were happy.']]).slice(0, 7), pts = [];
  u.say('Say “Mm, really?” when they have really finished. Not in the middle, and not too late.');
  for (const [k, L] of T.entries()) {
    let end = 0, hit = 0, stop; const got = new Promise(ok => { stop = ok; }); u.hud(`Talk ${k + 1} of ${T.length}`); u.show('…', 'text'); u.ask(null, ['Mm, really?'], null, { n: 1 }).then(() => { hit = now(); stop(); }); u.key = 'wait';
    const talk = async () => { await u.wait(700); let s = ''; for (const [i, x] of L.entries()) { s += (s ? ' ' : '') + x; u.show(s, 'text'); if (hit) return; await u.wait(500 + x.length * 32 + (i < L.length - 1 ? rr(500, 1700) : 0)); if (hit) return; } end = now(); u.key = 0; await u.wait(3200); stop(); }; talk(); await got; if (!u.on) return; u.ctl.innerHTML = ''; u.key = null;
    const d = hit && end ? (hit - end) / 1000 : 9, p = !hit ? 0 : !end ? 0 : clamp(120 - Math.max(0, d - 0.5) * 70, 10, 100); pts.push(p); u.say(!hit ? 'The silence was so long that a cough could be heard.' : !end ? 'You interrupted. They have forgotten the ending.' : p > 75 ? 'Perfect. They like you.' : 'A little late. It got awkward.'); (p > 50 ? yes : no)(); await u.wait(1300); u.say('Next one.');
  }
  u.done(avg(pts), 'Real listeners know when a sentence is over.');
});
G('goodbye-loop', async u => {
  const pts = []; u.say('Hang up when both goodbyes come right after each other. A breath in between means there is more.');
  for (let k = 0; k < 4; k++) {
    const Q = []; for (let i = 0; i < 1 + R(3); i++) Q.push(...pick([['Okay, bye!', '…(breath)…', 'Oh, one more thing.', pick(['Did you see the cat video?', 'My knee is better.', 'It is raining here.'])], ['Well, I must go.', '…(breath)…', 'So how is your mother?'], ['Bye now.', '…(breath)…', 'Bye. No wait!', 'Do you still have my ladder?']])); Q.push('Okay. Bye.', 'Bye bye.'); let end = 0, hit = 0, stop; const got = new Promise(ok => { stop = ok; }); u.hud(`Call ${k + 1} of 4`); u.show('📞', 'text'); u.ask(null, ['Hang up'], null, { n: 1 }).then(() => { hit = now(); stop(); }); u.key = 'wait';
    const talk = async () => { await u.wait(600); for (const [i, x] of Q.entries()) { if (hit) return; u.show('📞 ' + x, 'text'); tone(/ye/.test(x) ? 330 - 60 * (i === Q.length - 1) : 420, 90, 0.12); if (i === Q.length - 1) { end = now(); u.key = 0; } await u.wait(i === Q.length - 1 ? 3500 : 1350); } stop(); }; talk(); await got; if (!u.on) return; u.ctl.innerHTML = ''; u.key = null;
    const d = (hit - end) / 1000, p = !hit ? 0 : !end ? 10 : clamp(115 - Math.max(0, d - 0.6) * 35, 20, 100); pts.push(p); u.show(!hit ? '“Hello? Are you still there?” Now you must talk for another hour.' : !end ? 'You hung up in the middle of a sentence.' : 'Click. A clean goodbye.', 'text'); (p > 50 ? yes : no)(); await u.wait(1600);
  }
  u.done(avg(pts), 'Four calls ended.');
});
G('hold-the-door', async u => {
  let ok = 0, res;
  for (let k = 0; k < 9; k++) {
    const v = rr(32, 95), close = Math.random() < 0.5, T = close ? rr(1.6, 3.1) : rr(4.9, 8), x0 = clamp(60 + v * (T + 1.1), 100, 345), real = (x0 - v * 1.1 - 60) / v, right = real <= 4 ? 0 : 1; let go = 0, face = '🚶'; u.hud(`Person ${k + 1} of 9`, `${ok} good`); u.say('Will they reach the door within 4 seconds? You only see their first steps.');
    const board = u.play((dt, t) => { box(24, 130, 14, 170, '#7a5230'); line(0, 300, 360, 300, '#333', 4); text('🙂', 58, 280, 34); const x = Math.max(66, x0 - v * t); if (t < 1.1 || go) text(face, go ? x : x0 - v * 1.1, 278 + Math.abs(Math.sin(t * v / 9)) * -4, 36); else { box(90, 110, 270, 188, '#12151c', 0); text('?', 225, 210, 40, DIM); } if (go && t > go + 1.2) return 1; res = t; });
    await u.wait(1100); const a = await u.ask(null, ['Hold it', 'Let it close'], right, { ms: 3000 }); go = res; if (a === right) ok++; (a === right ? yes : no)(); u.say(a < 0 ? 'You stood there, half holding it.' : a === right ? 'Good manners.' : a ? `They were only ${real.toFixed(1)} seconds away. The door hit their nose.` : `They were ${real.toFixed(1)} seconds away, and now they have to run.`); await board; await u.wait(900);
  }
  u.done(ok / 9 * 100, `${ok} of 9 people think you are polite.`);
});
G('sidewalk-shuffle', async u => {
  const H = shuf(['🎩', '🧢', '👒', '⛑️']), type = ['copy', 'switch', 'stay', 'pair']; let extra = 0; u.say('You both step aside, to the same side. Each hat has its own habit. Learn it.');
  const next = (t, s) => t === 'copy' ? s.me : t === 'switch' ? 1 - s.you : t === 'stay' ? s.you : s.n % 2 ? s.you : 1 - s.you;
  for (let k = 0; k < 12; k++) {
    const i = k < 4 ? k : R(4), s = { me: R(2), n: 1 }; s.you = s.me; let done = false; u.hud(`Person ${k + 1} of 12`, `${extra} dances`);
    while (!done) { u.show({ html: `<div>${H[i]}<br>${s.you ? '&emsp;&emsp;🧍' : '🧍&emsp;&emsp;'}<br><span class="note">Both on the ${s.me ? 'right' : 'left'} side of the screen</span><br>${s.me ? '&emsp;&emsp;🫵' : '🫵&emsp;&emsp;'}</div>` }); const y = next(type[i], s), a = await u.ask(null, ['← Left', 'Right →'], 1 - y); done = a !== y; if (done) { yes(); u.show(`${H[i]} “Thank you!”`); } else { extra++; no(); s.me = s.you = y; s.n++; if (s.n > 6) done = true; else u.show(`${H[i]} “Oh, sorry…”`); } await u.wait(done ? 650 : 750); }
  }
  u.done(120 - extra * 9, `Twelve people passed, with ${pl(extra, 'extra dance')}.`);
});
G('funeral-giggle', async u => {
  let G0 = 25, p = 0, ev = 4, msg = '', dead = '', snort = 0; const M = ['The priest has your teacher’s voice.', 'Uncle’s wig slips.', 'Somebody’s stomach growls.', 'A phone plays a disco song.', 'The flowers spell “HAPPY”.', 'Your cousin looks at you.']; u.say('Hold to bite your lip. But let it out only while the organ is loud.');
  const t = await u.play((dt, t) => { const organ = clamp(0.5 + 0.6 * Math.sin(t * 0.9) + 0.2 * Math.sin(t * 2.1), 0, 1), loud = organ > 0.6; if (t > ev) { msg = pick(M); G0 += 12; ev = t + rr(3, 5.5); tone(200, 60); } G0 += 5 * dt; if (u.P.down) { G0 -= 20 * dt; p += 26 * dt; } else if (p > 0) { const q = Math.min(p, 45 * dt); p -= q; if (!loud) { G0 += q * 1.1; snort = 0.3; } } snort -= dt; G0 = Math.max(0, G0); text(G0 > 75 ? '🫢' : u.P.down ? '😖' : G0 > 45 ? '😬' : '😐', 180, 130, 90); text(msg, 180, 215, 16, DIM); if (snort > 0) text('snort', 255, 100, 18, WARN); meter(40, 270, 280, G0 / 100, G0 > 70 ? BAD : BLUE, 'Giggle'); meter(40, 315, 280, p / 100, p > 70 ? BAD : WARN, 'Pressure'); meter(40, 360, 280, organ, loud ? GOOD : '#59657d', loud ? 'Organ: loud, let it out' : 'Organ: quiet'); u.hud('', Math.max(0, Math.ceil(45 - t)) + ' s'); u.key = { at: [180, 200], up: loud ? p > 2 : p > 88 || G0 < 12 }; if (G0 >= 100) dead = 'You laughed out loud. Everyone turned round.'; if (p >= 100) dead = 'You burst. It was louder than the organ.'; if (dead || t > 45) return t; });
  u.done(t / 45 * 100, dead || 'You kept a straight face to the end.');
});
G('polite-face', async u => {
  const A = [['red', 'blue'], ['big', 'small'], ['handmade', 'shop-bought']], E = ['•  •', '◡  •', '◡  ◡', '✧ ◡ ✧'], pts = [];
  for (let k = 0; k < 3; k++) {
    const like = A.map(() => R(2)), all = range(8).map(i => [i & 1, i >> 1 & 1, i >> 2 & 1]), fit = x => x.filter((a, i) => a === like[i]).length, name = x => `${A[1][x[1]]} ${A[0][x[0]]} scarf, ${A[2][x[2]]}`, log = []; let left = all;
    for (let r = 0; r < 4; r++) {
      u.show({ html: `<div>${log.map(l => `<p>${esc(l[0])}<br><b>${l[1]}</b> “${l[2]}”</p>`).join('') || 'Friend ' + (k + 1) + ' of 3 has a birthday soon.'}</div>` }, 'text'); const O = shuf(all.filter(x => !log.some(l => l[3] === x))).slice(0, 4), last = r === 3; if (last && !O.some(x => fit(x) === Math.max(...all.filter(x => !log.some(l => l[3] === x)).map(fit)))) O[0] = all.filter(x => !log.some(l => l[3] === x)).sort((a, b) => fit(b) - fit(a))[0]; const top = Math.max(...O.map(fit));
      const i = await u.ask(last ? 'Now the real present. What do they truly like?' : `Try small gift ${r + 1} of 3. They always say they love it. Look at the eyes.`, O.map(name), O.findIndex(x => fit(x) === top), { n: 1 }), x = O[i], f = fit(x); if (last) { pts.push(f === top ? 100 : 100 - (top - f) * 45); u.show(`${E[f]}  ${f === top ? 'A real smile.' : `They wanted a ${name(like)}.`}`, 'text'); (f === top ? yes : no)(); await u.wait(1700); } else log.push([name(x), E[f], pick(['I love it!', 'Oh, how lovely!', 'You should not have!', 'Wow. Just what I needed!']), x]); left = left.filter(y => y !== x);
    }
  }
  u.done(avg(pts), 'The mouth is polite. The eyes count.');
});
G('let-it-go', async u => {
  const W = shuf([['I said “you too” to the waiter in 2014', 1], ['The tap is dripping', 0], ['It may rain at the wedding', 1], ['I have not answered Mum', 0], ['What strangers think of my hat', 1], ['The test is on Friday', 0], ['My neighbour got a bigger car', 1], ['My friend is waiting for an apology', 0], ['The bus was late', 1], ['The milk is empty', 0], ['I will be old one day', 1], ['My bill is due tomorrow', 0], ['I should have bought that house', 1], ['The dog needs a walk', 0], ['The weather last summer', 1], ['My knee hurts and I have not called the doctor', 0], ['Someone was wrong on the internet', 1], ['The window is open and it is snowing', 0]]); let ok = 0, ms = 4200;
  for (const [i, w] of W.entries()) { u.hud(`Worry ${i + 1} of ${W.length}`, `${ok} right`); u.show('🎈 ' + w[0], 'text'); const a = await u.ask('Can you change it now? Then do it. If not, let it fly.', ['Do something', 'Let it go'], w[1], { ms, mark: false }); if (a === w[1]) { ok++; yes(); } else no(); ms = Math.max(1700, ms * 0.94); u.show(a < 0 ? 'You worried too long.' : a === w[1] ? pick(['Lighter.', 'Good.', 'Next.']) : w[1] ? 'You cannot fix that one.' : 'That one comes back at night.', 'text'); await u.wait(500); }
  u.done(ok / W.length * 100, `${ok} of ${W.length} worries are in the right place.`);
});
G('three-am-brain', async u => {
  const N = 11 + R(9), at = range(N).map(i => 2 + i * 2.1 + rr(-0.6, 0.6)), T = ['Did I lock the door?', 'Why did I wave at that man?', 'What is my cat’s real name?', 'I still have that library book', 'Is a hot dog a sandwich?', 'They remember what I said', 'What was that noise?']; let B = [], nb = 1.5, taps = 0; const end = at.at(-1) + 3; u.say('It is 3 a.m. Count the sheep. Thoughts get bigger when you touch them. Leave them alone.');
  await u.play((dt, t) => { box(0, 300, 360, 120, '#10251a', 0); line(180, 250, 180, 310, '#6b5637', 6); line(150, 270, 210, 270, '#6b5637', 6); text('🌙', 310, 50, 36); at.forEach(a => { const q = (t - a) / 1.9; if (q > 0 && q < 1) text('🐑', -20 + 400 * q, 285 - Math.sin(clamp((q - 0.25) * 2, 0, 1) * Math.PI) * 75, 38); }); if (t > nb && t < end - 3) { nb = t + rr(1.6, 3); B.push({ x: rr(100, 260), y: rr(170, 270), r: 30, t: pick(T), a: 0 }); } B.forEach(b => { b.a += dt; const r = b.r + Math.min(18, b.a * 9); g.globalAlpha = clamp(Math.min(b.a * 2, (3.6 - b.a) * 1.5), 0, 0.96); box(b.x - r * 2.4, b.y - r, r * 4.8, r * 2, '#39415a', 24); text(b.t, b.x, b.y, 14); g.globalAlpha = 1; }); B = B.filter(b => b.a < 3.6); if (t > end) return 1; }, { down: (x, y) => { const b = B.find(b => Math.abs(b.x - x) < b.r * 2.4 && Math.abs(b.y - y) < b.r); if (b) { taps++; b.r += 26; b.a = 0; no(); } } });
  const a = await u.slide('How many sheep jumped the fence?', 0, 30, 10, N); u.done(100 - Math.abs(a - N) * 18 - taps * 6, `There were ${N} sheep. You counted ${a}${taps ? `, and touched ${pl(taps, 'thought')}` : ''}.`);
});
G('two-cats', async u => {
  const C = [{ j: 55, s: 0, x: 95, e: '🐈' }, { j: 55, s: 0, x: 265, e: '🐈‍⬛' }]; let good = 0, T = 45; u.say('Keep both cats in the green. Petting one makes the other jealous. Too much, and you get bitten.');
  await u.play((dt, t) => { const h = u.P.down ? u.P.x < 180 ? 0 : 1 : -1; C.forEach((c, i) => { if (c.sulk > 0) c.sulk -= dt; if (h === i && !(c.sulk > 0)) { c.s += dt; c.j += (30 + c.s * 8) * dt; } else { c.s = 0; c.j -= (h >= 0 ? 11 + t / 9 : 5) * dt; } if (c.j > 96) { c.sulk = 2.5; c.j = 60; no(); } c.j = clamp(c.j, 0, 100); text(c.e, c.x, 235, 90); text(c.sulk > 0 ? '💢' : c.j > 75 ? '😾' : c.j > 35 ? '💚' : '🙀', c.x, 130, 34); box(c.x - 60, 330, 120, 14, '#23262e'); box(c.x - 60 + 42, 330, 48, 14, '#1f4a35'); box(c.x - 62 + c.j * 1.2, 324, 5, 26, c.j > 35 && c.j < 75 ? GOOD : BAD, 2); }); line(180, 40, 180, 380, '#222', 2); const g0 = C.every(c => c.j > 35 && c.j < 75); if (g0) good += dt; u.hud(`${Math.round(good / Math.max(0.1, t) * 100)}% happy`, Math.max(0, Math.ceil(T - t)) + ' s'); const w = C[0].j < C[1].j ? 0 : 1; u.key = { at: [C[w].x, 235], up: C[w].j > 62 }; if (t > T) return 1; });
  u.done(good / T * 104, `Both cats were happy ${Math.round(good / T * 100)}% of the time.`);
});
G('last-clap', async u => {
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const N = 40, P = range(N).map(i => ({ x: 40 + i % 8 * 40, y: 120 + Math.floor(i / 8) * 55, on: true, f: rr(0, 6) })); let left = N, out = 0, nx = rr(2.5, 4), t0 = 0, zero = 0, w = rr(0.8, 1.5); u.say(`Concert ${k + 1} of 3. Stop clapping as late as you can, but do not be the last one.`);
    await u.play((dt, t) => { t0 = t; if (t > nx) { const on = P.filter(p => p.on); if (Math.random() < 0.08 && left < 30) shuf(P.filter(p => !p.on)).slice(0, 6).forEach(p => { p.on = true; }); else shuf(on).slice(0, left > 12 ? 1 + R(3) : 1).forEach(p => { p.on = false; }); left = P.filter(p => p.on).length; nx = t + (left > 12 ? rr(0.1, 0.3) : rr(0.25, 0.75)) * w; } P.forEach(p => { const c = p.on && Math.sin(t * 13 + p.f) > 0; text(p.on ? c ? '👏' : '🙌' : '🧍', p.x, p.y, 24); }); if (R(40) < left / 3) tone(rr(900, 1800), 14, 0.04, 'square'); u.hud('You are clapping 👏'); if (!left) { zero += dt; if (zero > 0.5) return 1; } u.key = left <= 3 && left ? { tap: [180, 380] } : null; box(90, 380, 180, 36, '#1c1c1c', 12); text('Stop clapping', 180, 398, 16); if (out) return 1; }, { down: () => { if (t0 > 0.5) out = 1; } });
    const p = !left ? 0 : clamp(112 - left * 4, 0, 100); pts.push(p); u.say(!left ? 'Silence. Only you are still clapping. Everyone looks.' : `${left} others were still clapping.`); (p > 50 ? yes : no)(); await u.wait(1500);
  }
  u.done(avg(pts), 'Three concerts survived.');
});
G('it-is-fine', async u => {
  const F = [{ n: 'full stop', a: x => x.dot }, { n: 'long typing', a: x => x.slow }, { n: 'no emoji', a: x => !x.em }, { n: 'small first letter', a: x => x.low }]; let ok = 0, n = 0;
  for (const [k, f] of shuf(F).slice(0, 3).entries()) {
    const who = ['Ana', 'Ben', 'Chen'][k]; for (let i = 0; i < 6; i++) { let x; do x = { dot: R(2), slow: R(2), em: R(2), low: R(2) }; while (i < 2 && !!f.a(x) !== !i); u.hud(`${who}: message ${i + 1} of 6`, `${ok} right`); u.say(i ? 'Fine, or not fine at all?' : `This is ${who}. When angry, ${who} always does one small thing. Find out what.`); u.show(`${who} is typing`, 'text'); for (let d = 0; d < (x.slow ? 6 : 1); d++) { await u.wait(330); u.show(`${who} is typing${'.'.repeat(1 + d % 3)}`, 'text'); } await u.wait(200); const s = `${x.low ? 'fine' : 'Fine'}${x.dot ? '.' : ''}${x.em ? ' 🙂' : ''}`; u.show(`${who}: ${s}  (typed for ${x.slow ? 'a long time' : 'a moment'})`, 'text'); const r = f.a(x) ? 1 : 0, a = await u.ask(null, ['It is fine', 'It is not fine'], r, { mark: true }); if (i > 0) { n++; if (a === r) ok++; } }
    u.say(`${who} gives it away with: ${f.n}.`); await u.wait(1600);
  }
  u.done(ok / n * 100, `You read ${ok} of ${n} messages right.`);
});
G('lift-distance', async u => {
  const S = [30, 60, 300, 300], pts = [], dist = (p, O) => Math.min(...O.map(o => hyp(o.x - p.x, o.y - p.y))), bestAt = O => { let b = null; for (let x = S[0] + 15; x <= 315; x += 10) for (let y = S[1] + 15; y <= 345; y += 10) { const d = dist({ x, y }, O); if (!b || d > b.d) b = { x, y, d }; } return b; }; let O = [{ x: 180, y: 90 }], me = { x: 180, y: 330 }, n = 0, wait = 0; u.say('Someone gets in. Tap where you stand, as far from everyone as you can.');
  await u.play((dt, t) => { box(...S, '#161a22', 8); line(130, 60, 230, 60, GOOD, 5); O.forEach(o => text(o.e ??= pick(['🧍', '🧍‍♀️', '🧍‍♂️', '👵', '👨‍💼']), o.x, o.y, 34)); text('😶', me.x, me.y, 32); u.hud(pl(O.length, 'person', 'people') + ' in the lift', pts.length ? `${Math.round(avg(pts))}% of the best distance` : ''); if (wait > 0) { wait -= dt; if (wait <= 0) { if (n >= 8) return 1; const b = bestAt([...O, me]); O.push({ x: clamp(b.x + rr(-14, 14), 45, 315), y: clamp(b.y + rr(-14, 14), 75, 345) }); tone(700, 60); } u.key = null; } else { const b = bestAt(O); u.key = { tap: [b.x, b.y] }; } }, { down: (x, y) => { if (wait > 0) return; me = { x: clamp(x, 45, 315), y: clamp(y, 75, 345) }; pts.push(clamp(dist(me, O) / bestAt(O).d * 100, 0, 100)); n++; wait = 0.8; } });
  u.done(avg(pts) * 1.03, 'Nobody touched. Nobody spoke. A perfect ride.');
});

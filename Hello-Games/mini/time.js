'use strict';
/* TIME */
G('lying-clock', async u => {
  const errs = [];
  for (let k = 0; k < 3; k++) {
    const goal = 4 + R(6), speed = pick([0.45, 0.6, 1.5, 1.9]); u.show('0.0'); u.say(`Round ${k + 1} of 3. Hold the button for ${goal} real seconds. The clock lies.`);
    const ms = await u.hold('Hold', { key: goal * 1000, tick: t => { u.stageEl.firstChild.textContent = (t / 1000 * (speed + 0.25 * Math.sin(t / 900))).toFixed(1); } }), e = Math.abs(ms / 1000 - goal) / goal; errs.push(e);
    u.show(`You held for ${sec(ms)}. Goal: ${goal} s`, 'text'); await u.wait(1600);
  }
  u.done(100 - avg(errs) * 220, `You were ${Math.round(avg(errs) * 100)}% off on average.`);
});
G('all-twelve', async u => {
  const H = [[95, 110], [265, 110], [95, 300], [265, 300]].map(([x, y]) => ({ x, y, a: rr(40, 320), v: rr(45, 85), on: true })), off = c => { const d = ((c.a % 360) + 360) % 360; return Math.min(d, 360 - d); };
  u.say('Tap a clock to stop it at 12. Each stop makes the others faster.');
  await u.play(dt => { const run = H.filter(c => c.on); H.forEach(c => { if (c.on) c.a += c.v * dt; ring(c.x, c.y, 62, c.on ? BLUE : off(c) < 12 ? GOOD : WARN, 4); text('12', c.x, c.y - 48, 14, DIM); const r = (c.a - 90) * Math.PI / 180; line(c.x, c.y, c.x + Math.cos(r) * 48, c.y + Math.sin(r) * 48, TXT, 5); }); const n = run.find(c => { const d = c.a % 360; return d > 357 || d < 3; }); u.key = n ? { tap: [n.x, n.y] } : null; if (!run.length) return 1; }, { down: (x, y) => { const c = H.find(c => c.on && hyp(c.x - x, c.y - y) < 66); if (c) { c.on = false; tone(600, 80); H.forEach(o => { o.v *= 1.35; }); } } });
  await u.wait(700); const e = avg(H.map(off)); u.done(110 - e * 2.2, `Your clocks are ${Math.round(e)} degrees away from 12 on average.`);
});
G('backwards-beat', async u => {
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const gaps = range(3 + k).map(() => pick([260, 520, 900])); u.show('🥁'); u.say('Listen and watch. You will tap it backwards.'); await u.wait(900);
    for (let r = 0; r < 2; r++) { for (let i = 0; i <= gaps.length; i++) { tone(300, 90, 0.3, 'triangle'); u.show('💥'); await u.wait(110); u.show('🥁'); if (i < gaps.length) await u.wait(gaps[i] - 110); } await u.wait(1100); }
    const back = [...gaps].reverse(), t = await u.taps(gaps.length + 1, 'Tap it backwards', { key: back }); u.say('Now you: last beat first.'); const mine = t.slice(1).map((x, i) => x - t[i]), scale = sum(back) / Math.max(1, sum(mine)), e = avg(mine.map((x, i) => Math.abs(x * clamp(scale, 0.7, 1.4) - back[i]))); pts.push(clamp(110 - e / 3, 0, 100)); u.say(e < 90 ? 'Very close.' : e < 200 ? 'Not bad.' : 'That was a different song.'); await u.wait(1100);
  }
  u.done(avg(pts), 'Three rhythms, played from the end to the start.');
});
G('slowest-hand', async u => {
  let x = 30, held = false, hist = [], t0 = 0, msg = ''; u.say('Drag the snail to the lettuce as slowly as you can. Never stop, never let go, never hurry.');
  const T = await u.play((dt, t) => {
    if (held) { x = clamp(u.P.x, x - 1, x + 30); hist.push([t, x]); hist = hist.filter(q => t - q[0] < 0.8); const v = (x - hist[0][1]) / Math.max(0.3, t - hist[0][0]); t0 ||= t; if (t - t0 > 1) { if (v > 30) msg = 'Too fast. The snail is upset.'; if (hist.every(q => Math.abs(q[1] - x) < 0.4) && t - hist[0][0] > 0.7) msg = 'You stopped.'; } meter(30, 360, 300, v / 30, v > 22 ? BAD : GOOD, 'Speed'); }
    else if (t0) msg = 'You let go.';
    line(30, 230, 330, 230, '#2a2f3a', 6); text('🥬', 336, 205, 34); text('🐌', x, 212, 40); u.hud(t0 ? sec((t - t0) * 1000) : 'Hold the snail to start'); u.key = held ? { at: [x + 0.17, 215] } : t0 ? null : { at: [30, 215] };
    if (x >= 328) return t - t0; if (msg) return -1;
  }, { down: a => { if (Math.abs(a - x) < 45) held = true; }, up: () => { held = false; } });
  u.done(T < 0 ? (x - 30) / 300 * 35 : 40 + T * 2, T < 0 ? `${msg} You made it ${Math.round((x - 30) / 3)}% of the way.` : `You took ${T.toFixed(0)} seconds. 30 seconds is full marks.`);
});
G('meet-yourself', async u => {
  let rec = [], len = 0, pos = [180, 380]; u.say('First you: hold and wander over the whole board for 8 seconds. Cover a lot of ground.');
  await u.play((dt, t) => { const a = t * 1.6; u.key = { at: [180 + 120 * Math.sin(a), 210 + 150 * Math.cos(a * 0.7)] }; if (u.P.down) { len += hyp(u.P.x - pos[0], u.P.y - pos[1]); pos = [u.P.x, u.P.y]; } rec.push([...pos]); path(rec.slice(-40), '#22406f', 5); circ(...pos, 12, BLUE); u.hud(`${Math.min(99, Math.round(len / 10))} of 90 steps`, Math.ceil(8 - t) + ' s'); if (t > 8) return 1; });
  if (len < 900) return u.done(5, 'Your first self hardly moved, so there was nobody to meet.');
  rec.reverse(); let i = 0, hits = [], far = true; pos = [180, 20]; u.say('Now your first self walks backwards in time. Bump into it 5 times, and back off in between.');
  await u.play((dt, t) => { i = Math.min(rec.length - 1, Math.floor(t / 8 * rec.length)); if (u.P.down) pos = [u.P.x, u.P.y]; const r = rec[i], d = hyp(r[0] - pos[0], r[1] - pos[1]); if (d < 24 && far) { far = false; hits.push(t); tone(500 + hits.length * 90, 120); } if (d > 90) far = true; u.key = { at: far ? r : [r[0] > 180 ? r[0] - 140 : r[0] + 140, r[1]] }; circ(...r, 14, '#5b6a86'); circ(...pos, 12, far ? BLUE : WARN); u.hud(`${hits.length} of 5 meetings`, Math.ceil(8 - t) + ' s'); if (t > 8 || hits.length === 5) return 1; });
  u.done(hits.length * 20, `You met yourself ${pl(hits.length, 'time')}.`);
});
G('hidden-candles', async u => {
  const C = range(4).map(i => ({ x: 60 + i * 80, h: rr(90, 200), v: 0, end: 0 })); shuf([5, 7.5, 10, 13]).forEach((e, i) => { C[i].v = C[i].h / e; }); u.say('Watch how fast each candle burns.');
  await u.play((dt, t) => { const open = t < 3; C.forEach(c => { const left = Math.max(0, c.h - c.v * t), life = c.h / c.v; line(c.x - 26, 330, c.x + 26, 330, '#444', 4); if (open) { box(c.x - 12, 328 - left, 24, left, '#e9dcc0', 4); if (left) circ(c.x, 320 - left, 6 + Math.random() * 2, WARN); } else { box(c.x - 34, 90, 68, 236, c.end ? '#142a1e' : '#3a1620', 4); text(c.end ? '✓' : '?', c.x, 210, 30, c.end ? GOOD : DIM); } c.err = Math.abs((c.end || t) - life); }); if (!open) u.say('Tap a curtain when you think that candle goes out.'); const n = C.find(c => !c.end && t >= c.h / c.v - 0.02); u.key = !open && n ? { tap: [n.x, 200] } : null; if (C.every(c => c.end) || t > 20) return 1; C.t = t; }, { down: x => { const c = C.find(c => Math.abs(c.x - x) < 38); if (c && !c.end && C.t > 3) { c.end = C.t; tone(400, 70); } } });
  const e = avg(C.map(c => c.end ? c.err : 5)); u.done(108 - e * 38, `You were ${e.toFixed(1)} seconds off on average.`);
});
G('keep-your-beat', async u => {
  const beat = pick([520, 600, 680]), dir = pick([0.72, 1.35]); u.show('🫀'); u.say('This is your heart. Learn its beat.'); for (let i = 0; i < 7; i++) { tone(110, 110, 0.5); u.show('❤️'); await u.wait(120); u.show('🫀'); await u.wait(beat - 120); }
  u.say('Keep it going for 24 taps. A drummer will try to pull you along.'); let on = true; const drum = async () => { let k = 0; while (on && u.on) { const r = clamp(k++ / 8, 0, 1); tone(230, 60, 0.25, 'square'); u.show('🥁'); await u.wait(90); u.show('🫀'); await u.wait(beat * (1 + (dir - 1) * r) - 90); } }; drum();
  const t = await u.taps(24, 'Tap your heartbeat', { key: Array(23).fill(beat), each: k => u.hud(`${k} of 24`) }); on = false; const gaps = t.slice(1).map((x, i) => x - t[i]), late = avg(gaps.slice(-10)), off = Math.abs(late - beat) / beat; u.done(105 - off * 330, `Your heart started at ${Math.round(60000 / beat)} beats a minute and ended at ${Math.round(60000 / late)}.`);
});
G('borrowed-energy', async u => {
  const jobs = shuf(['Help a friend move', 'Finish the report', 'Cook for the family', 'Go for a run', 'Fix the bike', 'Write to grandma', 'Clean the fridge', 'Learn the song', 'Visit the neighbour']).slice(0, 7).map(name => { const need = 2 + R(9); return { name, need, joy: Math.max(1, need + R(7) - 3) }; });
  const step = (e, d, take) => { if (take) e -= d.need; return e < 0 ? Math.max(-2, 6 + Math.floor(e * 1.5)) : 6; }, can = (e, d) => e - d.need >= -4; let best = 0; for (let b = 0; b < 128; b++) { let e = 6, joy = 0, ok = true; jobs.forEach((d, i) => { const t = b >> i & 1; if (t && !can(e, d)) ok = false; if (t) joy += d.joy; e = step(e, d, t); }); if (ok && joy > best) { best = joy; jobs.plan = b; } }
  let e = 6, joy = 0; for (const [i, d] of jobs.entries()) { u.hud(`Day ${i + 1} of 7`, `Joy ${joy}`); u.show({ html: `<div><b>${esc(d.name)}</b><br>costs ${d.need} energy, brings ${d.joy} joy<br><span class="note">You have ${e} energy today.</span></div>` }, 'text'); const rest = e - d.need, r = await u.ask(rest >= 0 ? 'You have enough energy for this.' : can(e, d) ? `You must borrow ${-rest} from tomorrow, and pay back ${Math.ceil(-rest * 1.5)}.` : 'You cannot borrow that much.', can(e, d) ? ['Do it', 'Rest'] : ['Rest'], can(e, d) ? jobs.plan >> i & 1 ? 0 : 1 : 0), take = r === 0 && can(e, d); if (take) { joy += d.joy; yes(); } e = step(e, d, take); }
  u.done(100 - (1 - joy / best) * 170, `You had ${joy} joy this week. Someone who knew the future would have had ${best}.`);
});
G('last-guest', async u => {
  const pts = [];
  for (let k = 0; k < 3; k++) {
    let tired = 0, left = 0, at = 0; const T = ['🥱 yawns', '⌚ looks at the clock', '🍽️ stacks the plates', '🧥 finds your coat'], F = ['😄 laughs', '💬 starts a story', '🎵 changes the music', '😮 looks surprised', '🪟 opens a window'], U = ['🍾 opens another bottle', '☕ makes fresh coffee']; u.show('The host 😊 smiles'); u.say(`Party ${k + 1} of 3. Leave when the host is tired three times over. A new bottle wipes out one sign.`);
    let over; const go = new Promise(ok => { over = ok; }); u.ask(null, ['Say goodbye']).then(() => { if (!left) { left = 1; over(); } }); u.key = 'wait';
    const host = async () => { while (!left && u.on) { await u.wait(rr(1300, 2300)); if (left) return; const x = Math.random(); if (x < 0.42) { tired++; u.show('The host ' + pick(T)); if (tired === 3) at = now(); } else if (x < 0.56 && tired) { tired--; if (tired < 3) at = 0; u.show('The host ' + pick(U)); } else u.show('The host ' + pick(F)); if (tired >= 3) u.key = 0; if (tired >= 5) { left = 2; over(); } } }; host(); await go; if (!u.on) return; u.ctl.innerHTML = ''; u.key = null;
    const late = at ? (now() - at) / 1000 : 0, p = left === 2 ? 0 : tired < 3 ? tired * 15 : clamp(108 - late * 14, 40, 100); pts.push(p); u.show(left === 2 ? 'The host has fallen asleep on the sofa. You are still there.' : tired < 3 ? 'Already? The host was having a good time.' : late < 2.5 ? 'Perfect. The host hugs you at the door.' : 'You left, a little late.', 'text'); await u.wait(1900);
  }
  u.done(avg(pts), 'Three parties, three goodbyes.');
});
G('longest-light', async u => {
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const step = [420, 300, 200][k], T = shuf(range(4).map(i => 700 + i * step)), O = shuf(range(4)), S = shuf([14, 24, 34, 44]), col = [BLUE, GOOD, WARN, BAD]; let on = -1; u.say('Four lamps. Which one stays on the longest?'); let run = true; const board = u.play(() => { range(4).forEach(i => { const x = 60 + i * 80; ring(x, 200, 34, '#333'); if (on === i) circ(x, 200, S[i], col[i]); text('ABCD'[i], x, 260, 18, DIM); }); if (!run) return 1; });
    await u.wait(900); for (const i of O) { on = i; await u.wait(T[i]); on = -1; await u.wait(600); } run = false; await board; const right = range(4).sort((a, b) => T[b] - T[a]), got = await u.order('Tap from longest to shortest.', ['A', 'B', 'C', 'D'], right, { n: 4 }); const ok = got.filter((x, i) => x === right[i]).length; pts.push(ok * 25); u.say(ok === 4 ? 'All right.' : `The order was ${right.map(i => 'ABCD'[i]).join(', ')}.`); await u.wait(1300);
  }
  u.done(avg(pts), 'Bigger lamps feel longer. They are not.');
});

'use strict';
/* SENSES */
G('heavy-pixels', async u => {
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const W = shuf([[26, 9, 4, 1.6], [16, 8, 4.5, 2.4], [11, 7, 4.6, 3]][k]), B = W.map((w, i) => ({ x: 60 + i * 80, y: 120, w, c: [BLUE, GOOD, WARN, BAD][i] })), S = shuf([34, 44, 54, 62]); let h = null; u.say('Drag the boxes around. Feel which ones are heavy. Size means nothing.'); let fin = false;
    const board = u.play(dt => { line(0, 380, 360, 380, '#333', 4); B.forEach((b, i) => { if (b === h) { b.x += (u.P.x - b.x) * Math.min(1, dt * b.w); b.y += (u.P.y - b.y) * Math.min(1, dt * b.w); } else b.y = Math.min(378 - S[i] / 2, b.y + 500 * dt); box(b.x - S[i] / 2, b.y - S[i] / 2, S[i], S[i], b.c, 8); text('ABCD'[i], b.x, b.y, 18, '#000'); }); if (fin) return 1; }, { down: (x, y) => { h = B.find((b, i) => Math.abs(b.x - x) < S[i] / 2 + 14 && Math.abs(b.y - y) < S[i] / 2 + 14) || null; }, up: () => { h = null; } });
    const right = range(4).sort((a, b) => W[a] - W[b]); await u.ask(null, ['I have felt them all'], 0, { n: 1 }); const got = await u.order('Tap from heaviest to lightest.', ['A', 'B', 'C', 'D'], right, { n: 4 }); fin = true; await board; const ok = got.filter((x, i) => x === right[i]).length; pts.push(ok * 25); u.say(ok === 4 ? 'Your finger is a good scale.' : `The order was ${right.map(i => 'ABCD'[i]).join(', ')}.`); await u.wait(1300);
  }
  u.done(avg(pts), 'Nothing on a screen weighs anything. You felt it anyway.');
});
G('whisper-ladder', async u => {
  const how = await u.ask('Every sound must be a tiny bit louder than the last one. How do you want to play?', ['With my voice', 'With my finger'], 1); let last = 0, k = 0;
  if (how === 0) {
    let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { /* no microphone */ } if (!u.on) { st?.getTracks().forEach(t => t.stop()); return; }
    if (!st) { u.say('No microphone. Allow it in the browser, or play with your finger.'); await u.ask(null, ['Play with my finger'], 0, { n: 1 }); } else {
      u.off.push(() => st.getTracks().forEach(t => t.stop())); const a = audio(), an = a.createAnalyser(), buf = new Float32Array(an.fftSize = 2048); a.createMediaStreamSource(st).connect(an); const db = () => { an.getFloatTimeDomainData(buf); return 10 * Math.log10(avg([...buf].map(x => x * x)) + 1e-9) + 90; };
      u.say('Quiet, please. Measuring the room.'); let floor = 0; for (let i = 0; i < 15; i++) { await u.wait(60); floor = Math.max(floor, db()); } let top = 0, quiet = 0, dead = false; u.say('Start with a whisper. Make 12 steps.');
      await u.play((dt, t) => { const v = db(); if (v > floor + 5) { top = Math.max(top, v); quiet = 0; } else if (top) { quiet += dt; if (quiet > 0.35) { if (top > last + 0.3) { k++; last = top; } else dead = true; top = 0; } } range(12).forEach(i => box(20 + i * 27, 380 - i * 26, 24, 20 + i * 26, i < k ? GOOD : '#1e222b')); meter(20, 30, 320, (v - floor) / 50, BLUE, 'You now'); line(20 + 320 * clamp((last - floor) / 50, 0, 1), 24, 20 + 320 * clamp((last - floor) / 50, 0, 1), 48, WARN); if (dead || k === 12 || t > 90) return 1; });
      return u.done(k * 8.4, k === 12 ? 'Twelve steps. The neighbours heard the last one.' : `${pl(k, 'step')} up the ladder. That one was not louder.`);
    }
  }
  for (; k < 12; k++) { u.show(range(12).map(i => i < k ? '🟩' : '⬛').join('')); u.say(k ? `Step ${k + 1} of 12. A tiny bit longer than the last press. At most 3 seconds.` : 'Your presses are your voice. Start as short as you dare.'); const ms = await u.hold('Press', { key: 120 + k * 200 }); if (ms <= last || ms > 3000) { u.say(ms > 3000 ? 'Too long. You ran out of breath.' : 'That was shorter than the last one.'); await u.wait(1300); break; } last = ms; tone(250 + ms / 4, 90); }
  u.done(k * 8.4, k === 12 ? 'Twelve steps. That takes a lot of small courage.' : `${pl(k, 'step')} up the ladder.`);
});
G('colour-drift', async u => {
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const h0 = R(360), from = rr(2, 7), dir = pick([-1, 1]), v = [9, 6.5, 5, 4][k]; let t = 0, tap = 0; u.say(`Round ${k + 1} of 4. Tap when the colour is no longer the same.`);
    await u.play((dt, x) => { t = x; g.fillStyle = `hsl(${h0 + dir * v * Math.max(0, t - from)} 60% 45%)`; g.fillRect(0, 0, BW, BH); u.key = t > from + 0.4 ? { tap: [180, 200] } : null; if (tap) return 1; if (t > from + 12) { tap = t; return 1; } }, { down: () => { if (t > 0.5) tap = t; } });
    const p = tap < from ? 0 : clamp(112 - (tap - from) * v * 3, 0, 100); pts.push(p); (p ? yes : no)(); u.say(tap < from ? 'It had not changed yet.' : `You noticed after ${(tap - from).toFixed(1)} seconds.`); await u.wait(1300);
  }
  u.done(avg(pts), 'Slow changes are the ones we miss.');
});
G('soup-small-talk', async u => {
  const Q = shuf([['Lovely weather, isn’t it?', 1], ['Am I boring you?', 0], ['You remember my cousin, right?', 1], ['Is that soup too hot for you?', 0], ['Did you like my singing?', 1], ['Are you in a hurry?', 0], ['Children grow so fast, don’t they?', 1], ['Do you mind if I sit here?', 0], ['Isn’t my dog clever?', 1], ['Am I in your way?', 0]]); let x = 40, v = 0, s = 0, sv = 0, soup = 100, trip = 0, qi = 0, qt = 0, bad = 0, q = null, held = false;
  const ans = a => { if (!q) return; if (a !== q[1]) { bad++; no(); } else yes(); q = null; qt = 0; }; u.say('Carry the soup back and forth 4 times. Do not spill, and stay polite.');
  await u.play((dt, t) => { const goal = trip % 2 ? 40 : 320; if (held) { const nx = x + (clamp(u.P.x, 40, 320) - x) * Math.min(1, dt * 12), nv = (nx - x) / Math.max(dt, 0.004), a = (nv - v) / Math.max(dt, 0.004); v = nv; x = nx; sv -= a * dt * 0.012; } else { sv += v * dt * 0.02; v *= 0.8; } sv += (-s * 60 - sv * 2.2) * dt; s += sv * dt; if (Math.abs(s) > 0.42) { soup -= 60 * dt * (Math.abs(s) - 0.3); circ(x + Math.sign(s) * 48, 270 + R(40), 3, WARN); }
    qt += dt; if (!q && qt > 1.2 && qi < Q.length) { q = Q[qi++]; qt = 0; } if (q && qt > 4) { bad++; q = null; qt = 0; no(); } box(goal - 34, 300, 68, 10, GOOD); line(0, 312, 360, 312, '#333', 4); g.save(); g.translate(x, 270); box(-44, 0, 88, 30, '#d9d9e2', 14); g.rotate(clamp(s, -0.5, 0.5)); box(-40, -6, 80, 8, '#c8571f', 4); g.restore(); if (q) { box(14, 40, 332, 60, '#1b2130', 14); text(q[0], 180, 70, 16); } box(20, 340, 155, 56, '#1c1c1c', 12); box(185, 340, 155, 56, '#1c1c1c', 12); text('No, no', 97, 368, 18); text('Yes, yes', 262, 368, 18); u.hud(`Trip ${trip + 1} of 4`, `Soup ${Math.max(0, Math.round(soup))}%`); u.key = q ? { tap: [q[1] ? 262 : 97, 368] } : { at: [x + clamp(goal - x, -12, 12), 285] }; if (Math.abs(x - goal) < 6) trip++; if (trip >= 4 || soup <= 0 || t > 90) return 1; },
  { down: (a, b) => { if (b > 336) ans(a > 180 ? 1 : 0); else if (Math.abs(a - x) < 60) held = true; }, up: (a, b) => { if (b <= 336 || !u.P.ids.size) held = false; } });
  u.done(soup - bad * 10 - Math.max(0, 4 - trip) * 20, `${Math.max(0, Math.round(soup))}% of the soup arrived, with ${pl(bad, 'awkward answer')}.`);
});
G('corner-of-eye', async u => {
  const F = [0, 0, 0, 0], N = 22; let d = R(10), i = 0, next = 1.1, hit = 0, miss = 0, bad = 0, seen = false, fl = null; const C = [[45, 55], [315, 55], [45, 365], [315, 365]]; u.say('Look only at the middle. Tap at every 7, and count the stars in the corners.');
  await u.play((dt, t) => { if (t > next) { if (d === 7 && !seen) miss++; i++; if (i >= N) return 1; next = t + 1; d = Math.random() < 0.3 ? 7 : pick([0, 1, 2, 3, 4, 5, 6, 8, 9]); seen = false; if (Math.random() < 0.55) { const c = R(4); F[c]++; fl = [c, t + rr(0.15, 0.6)]; } else fl = null; } text(d, 180, 210, 70); if (fl && t > fl[1] && t < fl[1] + 0.22) text('★', ...C[fl[0]], 28, WARN); u.key = d === 7 && !seen ? { tap: [180, 210] } : null; }, { down: () => { if (d === 7 && !seen) { seen = true; hit++; yes(); } else if (d !== 7) { bad++; no(); } } });
  const c = R(4), names = ['top left', 'top right', 'bottom left', 'bottom right'], total = sum(F), a = await u.slide('How many stars were there in all four corners?', 0, 20, 6, total), b = await u.slide(`And how many in the ${names[c]} corner?`, 0, 10, 3, F[c]); u.done(100 - (miss + bad) * 9 - Math.abs(a - total) * 8 - Math.abs(b - F[c]) * 8, `${hit} sevens caught, ${miss + bad} wrong. There were ${pl(total, 'star')}, ${F[c]} of them ${names[c]}.`);
});
G('late-hand', async u => {
  let q = [], at = [180, 380], n = 0, on = 0, T = [rr(50, 310), rr(50, 330)]; u.say('Your hand arrives 0.7 seconds late. Rest it on 8 circles.');
  const t = await u.play((dt, t) => { q.push([t, u.P.x, u.P.y]); while (q.length && q[0][0] < t - 0.7) { const s = q.shift(); at = [s[1], s[2]]; } ring(...T, 26, on ? GOOD : WARN, 4); text('✋', ...at, 32); on = hyp(at[0] - T[0], at[1] - T[1]) < 28 ? on + dt : 0; if (on > 0.45) { n++; on = 0; yes(); T = [rr(50, 310), rr(50, 370)]; } u.key = { at: T }; u.hud(`${n} of 8`, sec(t * 1000)); if (n === 8 || t > 60) return t; }); u.done(n < 8 ? n * 5 : 128 - t * 2.2, n < 8 ? `${n} of 8 in a minute.` : `Eight circles in ${t.toFixed(1)} seconds.`);
});
G('crooked-house', async u => {
  const errs = [];
  for (let k = 0; k < 5; k++) {
    const tilt = pick([-1, 1]) * rr(12, 26); let a = pick([-1, 1]) * rr(18, 40), from = null, go = false; u.say(`Picture ${k + 1} of 5. Drag sideways to hang the pole truly upright. The house is crooked.`);
    const board = u.play(() => { g.save(); g.translate(180, 210); g.rotate(tilt * Math.PI / 180); g.strokeStyle = '#59657d'; g.lineWidth = 7; g.strokeRect(-125, -125, 250, 250); line(-125, 60, 125, 60, '#333b4a', 4); line(-60, -125, -60, 60, '#333b4a', 4); line(60, -125, 60, 60, '#333b4a', 4); g.restore(); const r = a * Math.PI / 180; line(180 - Math.sin(r) * 85, 210 + Math.cos(r) * 85, 180 + Math.sin(r) * 85, 210 - Math.cos(r) * 85, WARN, 7); if (go) return 1; }, { down: x => { from = [x, a]; }, move: x => { if (from && u.P.down) a = clamp(from[1] + (x - from[0]) * 0.2, -60, 60); }, up: () => { from = null; } }); u.fix = () => { a = 0; };
    await u.ask(null, ['It is upright'], 0, { n: 1 }); go = true; await board; errs.push(Math.abs(a)); u.say(`${Math.abs(a).toFixed(1)} degrees off.`); await u.wait(1000);
  }
  u.done(108 - avg(errs) * 14, `You were ${avg(errs).toFixed(1)} degrees off on average. The crooked room pulls you along.`);
});
G('stolen-note', async u => {
  let ok = 0; const S = [262, 294, 330, 392, 440, 523, 587, 659];
  for (let k = 0; k < 4; k++) {
    const n = 5 + Math.floor(k / 2), tune = []; while (tune.length < n) { const x = pick(S); if (x !== tune.at(-1)) tune.push(x); } const play = async gone => { for (let i = 0; i < n; i++) { if (i !== gone) { tone(tune[i], 260, 0.25, 'triangle'); u.show('🎵'); } else u.show(' '); await u.wait(300); u.show(' '); await u.wait(60); } };
    u.say(`Tune ${k + 1} of 4. Listen twice.`); await u.wait(600); await play(-1); await u.wait(700); await play(-1); await u.wait(700); u.say('Now a thief takes one note away.'); await u.wait(900); const gone = 1 + R(n - 2); /* the thief also hides the gap */ for (let i = 0; i < n; i++) if (i !== gone) { tone(tune[i], 260, 0.25, 'triangle'); u.show('🎵'); await u.wait(300); u.show(' '); await u.wait(60); } if (await u.ask('Which note was stolen?', range(n).map(i => i + 1), gone, { n, mark: true }) === gone) ok++;
  }
  u.done(ok * 25, `You caught the thief ${ok} of 4 times.`);
});
G('nearly-perfect', async u => {
  const pts = [], round = p => { const cx = avg(p.map(a => a[0])), cy = avg(p.map(a => a[1])), r = p.map(a => hyp(a[0] - cx, a[1] - cy)), m = avg(r), sd = Math.sqrt(avg(r.map(x => (x - m) ** 2))), turn = new Set(p.map(a => Math.floor((Math.atan2(a[1] - cy, a[0] - cx) + Math.PI) / 6.284 * 24))).size; return clamp(100 - sd / Math.max(1, m) * 230, 0, 100) * Math.min(1, turn / 22); };
  for (const [k, goal] of [92, 75, 55].entries()) { const S = await u.draw(`Circle ${k + 1} of 3. Make it exactly ${goal}% round. Not better, not worse.`, { ghost: () => ring(180, 200, 100, '#161a22', 2) }), p = S[0] || [], r = p.length > 8 ? round(p) : 0; pts.push(clamp(106 - Math.abs(r - goal) * 3, 0, 100)); u.stageEl.innerHTML = ''; u.show(`${Math.round(r)}% round. Goal: ${goal}%`, 'text'); await u.wait(1500); }
  u.done(avg(pts), 'Anyone can try to be perfect. Being wrong on purpose takes control.');
});
G('knock-wall', async u => {
  const pts = [];
  for (let k = 0; k < 3; k++) {
    const beam = rr(40, 320), fake = beam < 180 ? rr(beam + 90, 340) : rr(20, beam - 90); let n = 0, last = null, K = [], go = false; u.say(`Wall ${k + 1} of 3. Knock to find the wooden beam. High and short is wood, low is hollow. Something else sounds a bit like it.`);
    const board = u.play(() => { box(0, 0, 360, 420, '#2c2a27', 0); range(5).forEach(i => line(0, i * 100, 360, i * 100, '#35322e', 2)); K.forEach(q => { ring(q[0], q[1], q[2], q === last ? WARN : '#5f584e', 3); }); u.hud(pl(n, 'knock')); u.key = !last || Math.abs(last[0] - beam) > 2 ? { tap: [beam, 200] } : null; if (go) return 1; }, { down: (x, y) => { n++; const w = Math.exp(-(((x - beam) / 38) ** 2)), f = 0.55 * Math.exp(-(((x - fake) / 26) ** 2)), s = Math.max(w, f); tone(95 + 260 * s, 210 - 140 * s, 0.5, 'triangle'); last = [x, y, 34 - 20 * s]; K.push(last); } });
    const ask = async () => { await u.ask(null, ['Drill at my last knock'], null, { n: 1 }); if (!last) return ask(); }; await ask(); go = true; await board; const d = Math.abs(last[0] - beam); pts.push(clamp(110 - d * 3 - Math.max(0, n - 5) * 4, 0, 100)); u.say(d < 12 ? 'Solid wood.' : `Just plaster. The beam was ${Math.round(d)} dots away.`); (d < 12 ? yes : no)(); await u.wait(1300);
  }
  u.done(avg(pts), 'Three walls, very little plaster lost.');
});

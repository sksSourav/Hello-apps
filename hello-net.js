/* Hello Net: a pop-up message network for the Hello apps site.
 *
 * Every open tab is a node. A node sends what its user types and repeats what it receives.
 * Messages live only in the memory of open tabs: nothing is written to disk, cookies or browser storage.
 * Tabs cannot connect to each other directly without exposing IP addresses, so they all dial out to the
 * public Nostr boards below, which pass "ephemeral" events along and are not expected to store them.
 *
 * Someone who is here alone can chat with a small AI that runs in their own browser (see ai/README.md). Its messages
 * travel like all others, marked as AI, and it stays silent while anyone else is here.
 *
 * Use: <script src="hello-net.js" defer></script>
 */
(() => {
  "use strict";
  if (window.__helloNet) return;
  window.__helloNet = true;

  // ---------- settings ----------
  const BOARDS = [
    "wss://relay.damus.io",
    "wss://nos.lol",
    "wss://relay.primal.net",
    "wss://nostr-pub.wellorder.net",
  ];
  const TAG = "hello-apps-net-1";      // only messages carrying this tag are ours
  const KIND = 26317;                  // 20000-29999 = ephemeral: passed along, not stored
  const MAX_AGE = 24 * 3600e3;         // drop anything older
  const MAX_AHEAD = 10 * 60e3;         // tolerate clocks that run a little fast
  const MAX_CHARS = 4000;              // longer messages are refused, never cut
  const MAX_HELD = 500;                // messages one tab holds
  const MAX_BATCH = 12000;             // characters per repeated bundle
  const PRESENT = 60e3;                // each tab says it is here this often
  const GONE = 150e3;                  // not heard for this long: left
  const HOME = new URL(".", (document.currentScript && document.currentScript.src) || location.href).href;

  const now = () => Date.now();
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- signing (BIP-340 Schnorr; boards reject unsigned events) ----------
  // The key is random, made fresh on every page load and never saved, so it identifies nobody.
  const P = 2n ** 256n - 2n ** 32n - 977n;
  const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
  const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
             0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
  const mod = (a, m = P) => ((a % m) + m) % m;
  const inv = (a) => {                 // modular inverse, extended Euclid
    let [r0, r1, s0, s1] = [P, mod(a), 0n, 1n];
    while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
    return mod(s0);
  };
  const dbl = ([x, y, z]) => {
    const a = x * x % P, b = y * y % P, c = b * b % P;
    const d = mod(2n * ((x + b) * (x + b) - a - c)), e = 3n * a, f = e * e % P;
    const x3 = mod(f - 2n * d);
    return [x3, mod(e * (d - x3) - 8n * c), 2n * y * z % P];
  };
  const addG = ([x, y, z]) => {        // add the generator (affine) to a Jacobian point
    if (!z) return [G[0], G[1], 1n];
    const zz = z * z % P, h = mod(G[0] * zz - x), r = mod(G[1] * zz * z - y);
    if (!h) return r ? [0n, 1n, 0n] : dbl([x, y, z]);
    const hh = h * h % P, hhh = h * hh % P, v = x * hh % P;
    const x3 = mod(r * r - hhh - 2n * v);
    return [x3, mod(r * (v - x3) - y * hhh), z * h % P];
  };
  const mulG = (k) => {
    let q = [0n, 1n, 0n];
    for (const bit of k.toString(2)) { q = dbl(q); if (bit === "1") q = addG(q); }
    const zi = inv(q[2]), zi2 = zi * zi % P;
    return [q[0] * zi2 % P, q[1] * zi2 * zi % P];
  };
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  const unhex = (h) => Uint8Array.from(h.match(/../g) || [], (x) => parseInt(x, 16));
  const hex32 = (n) => n.toString(16).padStart(64, "0");
  const big = (b) => BigInt("0x" + hex(b));
  const join = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const utf8 = (s) => new TextEncoder().encode(s);
  const sha = async (b) => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  const tagged = async (tag, ...a) => { const t = await sha(utf8(tag)); return sha(join(t, t, ...a)); };

  async function schnorrSign(msg, d0, aux) {
    const pt = mulG(d0), d = pt[1] & 1n ? N - d0 : d0, px = unhex(hex32(pt[0]));
    const t = unhex(hex32(d ^ big(await tagged("BIP0340/aux", aux))));
    const k0 = mod(big(await tagged("BIP0340/nonce", t, px, msg)), N);
    const R = mulG(k0), k = R[1] & 1n ? N - k0 : k0, rx = unhex(hex32(R[0]));
    const e = mod(big(await tagged("BIP0340/challenge", rx, px, msg)), N);
    return hex(rx) + hex32(mod(k + e * d, N));
  }
  const secret = mod(big(crypto.getRandomValues(new Uint8Array(32))), N - 1n) + 1n;
  const pubkey = hex32(mulG(secret)[0]);

  async function makeEvent(payload) {
    const e = { pubkey, created_at: Math.floor(now() / 1000), kind: KIND, tags: [["t", TAG]], content: JSON.stringify(payload) };
    const id = await sha(utf8(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
    e.id = hex(id);
    e.sig = await schnorrSign(id, secret, crypto.getRandomValues(new Uint8Array(32)));
    return e;
  }

  // ---------- messages, held in memory only ----------
  // A message is { id, t, x, s }: id = hash of the rest, t = time in ms, x = text, s = random salt.
  const held = new Map();              // id -> message
  const seen = new Map();              // id -> t, so nothing is shown or repeated twice
  let budget = 600, budgetAt = now();  // flood limit: bursts of 600, then 5 new messages a second

  const msgId = async (t, s, x) => hex(await sha(utf8(`${t}|${s}|${x}`))).slice(0, 32);
  // Strip control characters and the invisible marks that can reverse or hide text.
  const clean = (s) => s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ufeff]+/g, " ").trim();
  const fresh = (t) => t > now() - MAX_AGE && t < now() + MAX_AHEAD;

  // An AI message has a salt that starts with "ai". The id covers the salt, so the mark cannot be dropped on the way.
  const isAi = (m) => m.s.startsWith("ai");

  // Who else is here: the keys of other tabs, and when each was last heard.
  const others = new Map();
  const alone = () => !others.size;
  function heard(key) { const isNew = !others.has(key); if (others.size < 1000 || !isNew) others.set(key, now()); if (isNew) people(); return isNew; }
  function people() { ui.people(others.size + 1); ai.people(); }

  function spend() {
    budget = Math.min(600, budget + (now() - budgetAt) / 200); budgetAt = now();
    return budget >= 1 ? (budget--, true) : false;
  }

  function hold(m) {
    if (held.size >= MAX_HELD) {
      let oldest = m;
      for (const h of held.values()) if (h.t < oldest.t) oldest = h;
      if (oldest === m) return false;
      held.delete(oldest.id); ui.drop(oldest.id);
    }
    held.set(m.id, m); seen.set(m.id, m.t);
    ui.show(m);
    return true;
  }

  async function accept(raw) {         // returns a valid message, or null
    if (!Array.isArray(raw)) return null;
    const [id, t, x, s] = raw;
    if (typeof id !== "string" || !Number.isSafeInteger(t) || typeof x !== "string" || typeof s !== "string") return null;
    if (x.length > MAX_CHARS || s.length > 32 || !fresh(t) || !clean(x)) return null;
    if (held.has(id)) return held.get(id);
    if (seen.has(id) || id !== await msgId(t, s, x) || seen.has(id) || !spend()) return held.get(id) || null;
    const m = { id, t, x, s, at: now(), on: new Set(), need: new Set(), told: {} };
    return hold(m) ? m : null;
  }

  function prune() {
    for (const [id, t] of seen) if (!fresh(t)) { seen.delete(id); if (held.delete(id)) ui.drop(id); }
    if (seen.size > 5000) for (const id of [...seen.keys()].slice(0, seen.size - 5000)) if (!held.has(id)) seen.delete(id);
  }

  const wire = (m) => [m.id, m.t, m.x, m.s];
  function bundles(list) {
    const out = []; let cur = [], size = 0;
    for (const m of list) {
      const n = JSON.stringify(wire(m)).length;
      if (cur.length && size + n > MAX_BATCH) { out.push(cur); cur = []; size = 0; }
      cur.push(m); size += n;
    }
    if (cur.length) out.push(cur);
    return out;
  }

  // ---------- the node ----------
  function createNode(onCrash) {
    let alive = true;
    const timers = new Set();
    const guard = (fn) => async (...a) => { if (!alive) return; try { await fn(...a); } catch (e) { if (alive) onCrash(e); } };
    const later = (fn, ms) => { const id = setTimeout(guard(async () => { timers.delete(id); await fn(); }), ms); timers.add(id); };

    const boards = BOARDS.map((url) => ({
      url, ws: null, ready: false, tries: 0, retryAt: 0, openedAt: 0, probeAt: 0, probeSent: 0,
      sent: new Map(), hellos: [], replyDue: false, replyAt: 0, helloAt: 0, hereAt: 0,
    }));

    function dial(b) {
      b.openedAt = now(); b.ready = false; b.probeSent = 0;
      let ws;
      try { ws = new WebSocket(b.url); } catch { return lost(b); }
      b.ws = ws;
      ws.onopen = guard(() => { if (b.ws === ws) listen(b); });
      ws.onmessage = guard((e) => { if (b.ws === ws) return incoming(b, e.data); });
      ws.onclose = guard(() => { if (b.ws === ws) lost(b); });
      ws.onerror = () => {};           // a close always follows
    }
    function lost(b) {
      const ws = b.ws;
      b.ws = null; b.ready = false; b.sent.clear(); b.hellos = [];
      if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch {} }
      b.retryAt = now() + Math.min(60e3, 1000 * 2 ** b.tries++) * rnd(0.7, 1.3);
      status();
    }
    const put = (b, frame) => { if (b.ws && b.ws.readyState === 1) b.ws.send(JSON.stringify(frame)); };
    // limit 0: no stored events, only what is broadcast from now on
    const listen = (b) => { b.probeAt = b.probeSent = now(); put(b, ["REQ", "net", { kinds: [KIND], "#t": [TAG], limit: 0 }]); };

    async function publish(b, payload, msgs = []) {
      const e = await makeEvent(payload);
      if (!alive || !b.ready) return;
      for (const m of msgs) m.told[b.url] = now();
      b.sent.set(e.id, msgs);
      if (b.sent.size > 200) b.sent.delete(b.sent.keys().next().value);
      put(b, ["EVENT", e]);
    }
    async function sendAll(b, msgs) {
      const list = bundles(msgs);
      for (let i = 0; i < list.length; i++) {
        if (i) later(() => publish(b, { m: list[i].map(wire) }, list[i]), i * 400);
        else await publish(b, { m: list[i].map(wire) }, list[i]);
      }
    }
    // "Still here", so that everyone can count who is around.
    const here = (b) => { b.hereAt = now(); return publish(b, { p: 1 }); };
    // A closing page has no time to sign anything, so a fresh "left" is always kept ready.
    let bye = null, byeAt = 0;
    async function hello(b) {          // "I'm here, and this is what I already hold"
      b.helloAt = b.hereAt = now();
      await publish(b, { h: [...held.keys()].map((id) => id.slice(0, 8)) });
    }

    async function incoming(b, data) {
      if (typeof data !== "string" || data.length > 65536) return;
      let f; try { f = JSON.parse(data); } catch { return; }
      if (!Array.isArray(f)) return;
      if (f[0] === "EOSE") {
        b.probeSent = 0;
        if (!b.ready) {
          b.ready = true; status();
          await hello(b);
          later(() => b.ready && !held.size && hello(b), 9000);   // first hello may have been missed
        }
      } else if (f[0] === "OK") {
        const msgs = b.sent.get(f[1]); b.sent.delete(f[1]);
        if (msgs && f[2] === true) { b.tries = 0; for (const m of msgs) { m.on.add(b.url); m.need.delete(b.url); if (m.mine) ui.sent(m); } }
        else if (f[2] === false) console.info("[Hello Net]", b.url, "refused:", String(f[3]).slice(0, 120));
      } else if (f[0] === "CLOSED") {  // the board ended our subscription
        console.info("[Hello Net]", b.url, "closed:", String(f[2]).slice(0, 120));
        b.tries = Math.max(b.tries, 4); lost(b);
      } else if (f[0] === "EVENT" && f[2]) {
        const e = f[2];
        if (e.kind !== KIND || e.pubkey === pubkey || typeof e.content !== "string") return;
        let p; try { p = JSON.parse(e.content); } catch { return; }
        if (!p) return;
        if (p.q) { if (others.delete(e.pubkey)) people(); return; }        // left
        if (Math.abs(now() / 1000 - e.created_at) < 120 && heard(e.pubkey)) later(() => b.ready && here(b), rnd(200, 2500));
        if (Array.isArray(p.m)) await received(b, p.m.slice(0, MAX_HELD));
        if (Array.isArray(p.h)) heardHello(b, p.h.slice(0, MAX_HELD));
      }
    }

    async function received(b, list) {
      for (const raw of list) {
        const isNew = Array.isArray(raw) && !held.has(raw[0]);
        const m = await accept(raw);
        if (!m) continue;
        m.on.add(b.url); m.need.delete(b.url); m.told[b.url] = now();
        // Repeat on every other board that stays silent about it. The random wait lets one tab do the job for all.
        if (isNew) for (const o of boards) if (o !== b && o.ready && !m.on.has(o.url)) m.need.add(o.url);
      }
      scheduleRepeat();
    }
    let repeatDue = false;
    function scheduleRepeat() {
      if (repeatDue) return;
      repeatDue = true;
      later(async () => { repeatDue = false; await repeat(); }, rnd(1200, 5000));
    }
    async function repeat() {
      const settled = (m) => now() - m.at > 1000;   // give every board time to deliver it first
      for (const b of boards) {
        if (!b.ready) continue;
        const list = [...held.values()].filter((m) => settled(m) && m.need.delete(b.url));
        if (list.length) await sendAll(b, list);
      }
      if ([...held.values()].some((m) => m.need.size && !settled(m))) scheduleRepeat();
    }

    function heardHello(b, have) {
      const theirs = new Set(have.filter((x) => typeof x === "string"));
      b.hellos.push({ theirs, at: now() });
      if (b.hellos.length > 20) b.hellos.shift();
      const mine = new Set([...held.keys(), ...seen.keys()].map((id) => id.slice(0, 8)));
      // They hold something we lack: say hello back so they send it.
      if ([...theirs].some((x) => !mine.has(x)) && now() - b.helloAt > 30e3) { b.helloAt = now(); later(() => hello(b), rnd(300, 3000)); }
      if (b.replyDue) return;
      b.replyDue = true;
      later(async () => {
        b.replyDue = false; b.replyAt = now();
        const asks = b.hellos.splice(0);
        if (!b.ready) return;
        // Skip what another tab has already sent on this board since the hello.
        const list = [...held.values()].filter((m) => !(m.told[b.url] >= asks[asks.length - 1].at)
          && asks.some((a) => !a.theirs.has(m.id.slice(0, 8))));
        if (list.length) await sendAll(b, list.sort((x, y) => y.t - x.t));
      }, Math.max(rnd(200, 2500), b.replyAt + 5000 - now()));
    }

    // Heartbeat: redial, spot dead connections, resend own messages no board has confirmed.
    let beatAt = now();
    const beat = guard(async () => {
      beatAt = now();
      for (const b of boards) {
        if (!b.ws) { if (now() >= b.retryAt) dial(b); continue; }
        if (!b.ready && now() - b.openedAt > 12e3) { lost(b); continue; }
        if (b.ready && b.probeSent && now() - b.probeSent > 12e3) { lost(b); continue; }
        if (b.ready && !b.probeSent && now() - b.probeAt > 45e3) listen(b);
        if (b.ready && now() - b.hereAt > PRESENT - 2000) await here(b);
        if (b.ready) {
          const stuck = [...held.values()].filter((m) => m.mine && !m.on.size && (m.tries || 0) < 40 && now() - (m.triedAt || 0) > 8000);
          if (stuck.length) { for (const m of stuck) { m.triedAt = now(); m.tries = (m.tries || 0) + 1; } for (const o of boards) if (o.ready) await sendAll(o, stuck); }
        }
      }
      prune();
      if (now() - byeAt > 30e3) { byeAt = now(); bye = await makeEvent({ q: 1 }); }
      let left = false;
      for (const [k, t] of others) if (now() - t > GONE) left = others.delete(k);
      if (left) people();
    });
    const pulse = setInterval(beat, 1000);
    function status() { ui.status(boards.filter((b) => b.ready).length, boards.length); }

    status(); beat();
    return {
      async send(m) { m.triedAt = now(); for (const b of boards) if (b.ready) await publish(b, { m: [wire(m)] }, [m]); },
      leave() { if (bye) for (const b of boards) if (b.ready) put(b, ["EVENT", bye]); },
      wake() { for (const b of boards) if (!b.ws) { b.retryAt = 0; } else if (b.ready && !b.probeSent) listen(b); beat(); },
      healthy: () => now() - beatAt < 90e3,   // background tabs may beat only once a minute
      stop() { alive = false; clearInterval(pulse); timers.forEach(clearTimeout); for (const b of boards) if (b.ws) { b.ws.onopen = b.ws.onmessage = b.ws.onclose = null; b.ws.close(); } },
    };
  }

  // ---------- supervisor: if the node fails, start another ----------
  let node = null, crashes = 0, startedAt = 0, restarting = false;
  function start() {
    restarting = false; startedAt = now();
    try { node = createNode(crashed); } catch (e) { crashed(e); }
  }
  function crashed(e) {
    if (restarting) return;
    restarting = true;
    console.warn("[Hello Net] node restarting:", e);
    if (node) try { node.stop(); } catch {}
    node = null;
    if (now() - startedAt > 60e3) crashes = 0;
    ui.status(0, BOARDS.length);
    setTimeout(start, Math.min(30e3, 500 * 2 ** crashes++));
  }
  setInterval(() => { if (node && !node.healthy()) crashed(new Error("node stopped responding")); }, 5000);
  const wake = () => { if (node && document.visibilityState === "visible") node.wake(); };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  window.addEventListener("pagehide", () => { if (node) node.leave(); });
  window.addEventListener("pageshow", (e) => { if (e.persisted) wake(); });

  let lastSent = 0;
  async function send(x, byAi) {
    const t = now(), s = (byAi ? "ai" : "") + hex(crypto.getRandomValues(new Uint8Array(6)));
    const m = { id: await msgId(t, s, x), t, x, s, mine: true, on: new Set(), need: new Set(), told: {} };
    hold(m);
    if (node) node.send(m).catch(crashed);
  }
  /** Returns "" when sent, otherwise what to tell the person. */
  async function say(typed) {
    const text = clean(typed);
    if (!text) return "Type a message first.";
    if (text.length > MAX_CHARS) return `Too long: ${text.length} of ${MAX_CHARS} characters. Send it in parts.`;
    if (now() - lastSent < 700) return "One moment, then send again.";
    lastSent = now();
    await send(text, false);
    ai.hear(text);
    return "";
  }

  // ---------- the AI chat partner, only while nobody else is here ----------
  const ai = (() => {
    let worker = null, state = "off", asked = 0, part = 0;   // off, loading, ready, failed
    let waiting = "";                                        // typed while the model was still loading
    const show = () => ui.ai(state, part, alone(), asked > 0);
    function tell(d) {
      if (d.part !== undefined) part = d.part;
      if (d.ready) { state = "ready"; if (waiting) ask(waiting); }
      if (d.error) { console.warn("[Hello Net] AI:", d.error); state = "failed"; asked = 0; worker.terminate(); worker = null; }
      if (d.n && d.n === asked) { asked = 0; const x = clean(d.reply || "").slice(0, MAX_CHARS); if (x && alone()) send(x, true); }
      show();
    }
    function ask(text) { waiting = ""; asked = ++count; worker.postMessage({ say: text, n: asked }); show(); }
    let count = 0;
    return {
      start() {
        if (worker) return;
        state = "loading"; part = 0;
        try {
          worker = new Worker(HOME + "ai/worker.js");
          worker.onmessage = (e) => tell(e.data);
          worker.onerror = (e) => { e.preventDefault(); if (worker) tell({ error: e.message || "worker" }); };
          worker.postMessage({ load: true });
        } catch (e) { state = "failed"; worker = null; }
        show();
      },
      stop() { if (worker) worker.terminate(); worker = null; state = "off"; asked = 0; waiting = ""; show(); },
      hear(text) { if (!worker || !alone()) return; if (state === "ready") ask(text); else waiting = text; },
      people() { if (!alone()) { waiting = ""; if (asked) { asked = 0; worker.postMessage({ stop: true }); } } show(); },
    };
  })();

  // ---------- pop-up ----------
  const ui = (() => {
    const host = document.createElement("div");
    host.id = "hello-net";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; }
  .wrap { --card:#111; --stroke:#2a2a2a; --txt:#ededed; --dim:#9a9a9a; --accent:#3d8bff;
    position:fixed; z-index:2147483000; right:max(16px, env(safe-area-inset-right)); bottom:calc(max(16px, env(safe-area-inset-bottom)) + var(--kb, 0px));
    font:16px/1.4 Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--txt); }
  button { font:inherit; color:inherit; cursor:pointer; }
  button:focus-visible, textarea:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  .open { display:flex; align-items:center; gap:8px; height:52px; padding:0 18px; border-radius:26px; background:var(--card);
    border:1px solid var(--accent); font-weight:700; box-shadow:0 6px 24px #000a; margin-left:auto; }
  .n { min-width:22px; padding:1px 6px; border-radius:11px; background:var(--accent); color:#000; font-size:13px; text-align:center; }
  .panel { display:flex; flex-direction:column; width:min(380px, calc(100vw - 32px)); height:min(540px, calc(100vh - 32px)); height:min(540px, calc(100dvh - 32px - var(--kb, 0px)));
    background:#000; border:1px solid var(--stroke); border-radius:18px; overflow:hidden; box-shadow:0 12px 40px #000c; }
  [hidden] { display:none !important; }
  header { display:flex; align-items:center; gap:10px; padding:10px 8px 10px 16px; background:var(--card); border-bottom:1px solid var(--stroke); }
  header b { display:block; font-size:17px; }
  .st { display:block; color:var(--dim); font-size:13px; }
  .x { margin-left:auto; width:44px; height:44px; border:0; background:none; font-size:26px; line-height:1; color:var(--dim); border-radius:12px; }
  .list { flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain; margin:0; padding:12px 16px; list-style:none; }
  .list li { display:grid; grid-template-columns:1fr auto; column-gap:4px; padding:8px 0; border-bottom:1px solid #1a1a1a; }
  .list time { grid-column:1; color:var(--dim); font-size:12px; }
  .list p { grid-column:1; margin:0; overflow-wrap:anywhere; white-space:pre-wrap; }
  .list .mine time { color:var(--accent); }
  .hide { grid-column:2; grid-row:1 / 3; align-self:center; min-width:44px; height:40px; border:0; background:none; color:var(--dim); font-size:12px; border-radius:10px; }
  .empty { margin:auto; padding:24px; text-align:center; color:var(--dim); font-size:14px; }
  .ai { display:flex; align-items:center; gap:10px; padding:8px 8px 8px 16px; border-top:1px solid var(--stroke); font-size:14px; color:var(--dim); }
  .ai span { flex:1; }
  .ai button { flex:none; min-height:44px; padding:0 14px; border:1px solid var(--stroke); border-radius:12px; background:var(--card); font-weight:700; }
  form { display:flex; align-items:flex-end; gap:8px; padding:10px 12px 6px; background:var(--card); border-top:1px solid var(--stroke); }
  textarea { flex:1; min-width:0; height:44px; max-height:132px; padding:10px 14px; resize:none; font:inherit; line-height:22px; color:var(--txt); background:#000; border:1px solid var(--stroke); border-radius:12px; }
  textarea::placeholder { color:var(--dim); }
  .send { height:44px; padding:0 16px; border:0; border-radius:12px; background:var(--accent); color:#000; font-weight:700; }
  .note { margin:0; padding:0 14px 10px; background:var(--card); color:var(--dim); font-size:12px; }
</style>
<div class="wrap">
  <button class="open" type="button" aria-expanded="false"><span>Messages</span><span class="n" hidden></span></button>
  <section class="panel" role="dialog" aria-label="Messages" hidden>
    <header><div><b>Messages</b><span class="st" role="status">Connecting…</span></div><button class="x" type="button" aria-label="Close messages">×</button></header>
    <div class="empty">No messages yet. Anything sent now reaches everyone who has this site open.</div>
    <ol class="list" role="log" aria-label="Messages by time" tabindex="0" hidden></ol>
    <div class="ai"><span role="status"></span><button type="button"></button></div>
    <form><textarea rows="1" placeholder="Type a message" aria-label="Type a message" autocomplete="off" enterkeyhint="send"></textarea><button class="send">Send</button></form>
    <p class="note" role="status"></p>
  </section>
</div>`;
    const $ = (s) => root.querySelector(s);
    const wrap = $(".wrap"), open = $(".open"), panel = $(".panel"), list = $(".list"), empty = $(".empty"), input = $("textarea"), badge = $(".n"), aiRow = $(".ai"), aiText = $(".ai span"), aiButton = $(".ai button"), note = $(".note");
    const NOTE = "Public and anonymous. Messages vanish when everyone leaves.";
    note.textContent = NOTE;
    const rows = new Map();
    let unread = 0;

    const count = () => { badge.hidden = !unread; badge.textContent = unread > 99 ? "99+" : unread; };
    const blank = () => { empty.hidden = rows.size > 0; list.hidden = !rows.size; };
    const bottom = () => { list.scrollTop = list.scrollHeight; };
    function toggle(on) {
      panel.hidden = !on; open.hidden = on; open.setAttribute("aria-expanded", on);
      if (on) { unread = 0; count(); bottom(); input.focus({ preventScroll: true }); } else open.focus({ preventScroll: true });
    }
    open.onclick = () => toggle(true);
    $(".x").onclick = () => toggle(false);
    // Keep typing and Escape inside the pop-up away from the page's own shortcuts.
    panel.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") toggle(false); });
    $("form").onsubmit = async (e) => {
      e.preventDefault();
      const text = input.value;
      input.value = "";
      const problem = await say(text).catch(() => "That didn't work. Try again.");
      if (problem && !input.value) input.value = text;   // keep what was typed
      note.textContent = problem || NOTE;
      grow();
    };
    const grow = () => { input.style.height = "44px"; input.style.height = Math.min(132, input.scrollHeight + 2) + "px"; };
    input.oninput = () => { grow(); note.textContent = NOTE; };
    input.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("form").requestSubmit(); } };
    aiButton.onclick = () => aiButton.dataset.on ? ai.stop() : ai.start();
    // Lift the pop-up above the on-screen keyboard.
    const vv = window.visualViewport;
    if (vv) { const fit = () => { const kb = panel.hidden || vv.scale > 1.01 ? 0 : Math.max(0, innerHeight - vv.height - vv.offsetTop); wrap.style.setProperty("--kb", (kb > 80 ? kb : 0) + "px"); }; vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }

    const stamp = (t) => {
      const d = new Date(t), hm = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return d.toDateString() === new Date().toDateString() ? hm : "Yesterday " + hm;
    };
    const label = (m) => stamp(m.t) + (isAi(m) ? " · AI" : m.mine ? (m.on.size ? " · you" : " · you · sending…") : "");
    return {
      mount() { document.body.append(host); },
      status(up, all) { this.up = up; this.all = all; this.head(); },
      people(n) { this.n = n; this.head(); },
      head() { $(".st").textContent = !this.up ? "Connecting…" : `${this.n > 1 ? this.n + " people here" : "Only you here"} · ${this.up} of ${this.all} boards`; },
      ai(state, part, alone, busy) {
        aiRow.hidden = !alone && state === "off";
        aiText.textContent = state === "loading" ? `Getting the AI, ${Math.floor(part * 100)}%`
          : state === "failed" ? "The AI couldn't start. Check your connection."
          : !alone ? "The AI is quiet while others are here."
          : state === "ready" ? (busy ? "AI is typing…" : "The AI is here. Say something.")
          : "Nobody else here? Chat with a small AI. It downloads once, 85 MB.";
        aiButton.textContent = state === "loading" ? "Cancel" : state === "ready" ? "Stop AI" : state === "failed" ? "Try again" : "Start AI";
        aiButton.dataset.on = state === "loading" || state === "ready" ? "1" : "";
      },
      show(m) {
        const li = document.createElement("li"), time = document.createElement("time"), p = document.createElement("p"), hide = document.createElement("button");
        if (m.mine && !isAi(m)) li.className = "mine";
        time.dateTime = new Date(m.t).toISOString(); time.textContent = label(m);
        p.textContent = clean(m.x); p.dir = "auto";
        hide.className = "hide"; hide.type = "button"; hide.textContent = "Hide"; hide.setAttribute("aria-label", "Hide this message");
        hide.onclick = () => { rows.delete(m.id); li.remove(); blank(); };   // still held and repeated, just not shown here
        li.append(time, p, hide); li._t = m.t; li._id = m.id;
        const stick = m.mine || list.scrollHeight - list.scrollTop - list.clientHeight < 60;
        let after = list.lastElementChild;
        while (after && (after._t > m.t || (after._t === m.t && after._id > m.id))) after = after.previousElementSibling;
        if (after) after.after(li); else list.prepend(li);
        rows.set(m.id, { li, time }); blank();
        if (panel.hidden) { unread++; count(); } else if (stick) bottom();
      },
      sent(m) { const r = rows.get(m.id); if (r) r.time.textContent = label(m); },
      drop(id) { const r = rows.get(id); if (r) { r.li.remove(); rows.delete(id); blank(); } },
    };
  })();

  const boot = () => { ui.mount(); people(); start(); };
  if (document.body) boot(); else document.addEventListener("DOMContentLoaded", boot);
})();

/* Hello Net: the Messages of the Hello apps site.
 *
 * Every open tab is a node. A node sends what its user types and repeats what it receives.
 * Messages live only in the memory of open tabs: they are never written to disk, cookies or browser storage.
 * Tabs cannot connect to each other directly without exposing IP addresses, so they all dial out to the
 * public Nostr boards below, which pass "ephemeral" events along and are not expected to store them.
 *
 * A small AI that runs in the visitor's own browser (see ai/README.md) answers every message that a person writes, with
 * the conversation so far in mind. Its messages travel like all others. The chat doesn't label them one by one: the line
 * under the text box says that some messages may come from an AI, and the AI says so when asked.
 *
 * With a key set, messages are encrypted before they leave the tab, in the format of the Hello-Message app. The key
 * comes from a QR code or a shared code and is kept for this tab only, so that it survives going to another page.
 *
 * Use: <div id="hello-messages"></div> where it goes, and <script src="../hello-net.js" defer></script>
 * Without that div it is a pop-up with a button at the bottom right.
 * <div id="hello-messages" data-fit> is for a window that the page opens and closes itself, as Hello Space does: the chat is as high as the page's
 * --chat, the page sends "hello-net-open" and "hello-net-close" on window, and hears "hello-net-new" for every new message.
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
  const MAX_LOCKED = 24000;            // the same in characters of an encrypted one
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

  // ---------- encryption, the same as in the Hello-Message app ----------
  // An encrypted message has x = base64 of the app's envelope and a salt of "enc:" and 30 random digits. That salt is
  // longer than older versions accept, so they drop what they could only show as gibberish. Envelope: flags (1 byte),
  // id (12, also the nonce), AES-256-GCM of the time in seconds (4) and the text. Flags and id are authenticated.
  const CARD = "HELLOMSG1:", ENC_SALT = /^enc:[0-9a-f]{30}$/;
  const isEnc = (m) => m.s.startsWith("enc:");
  const pack = (b) => { let o = ""; for (const x of b) o += String.fromCharCode(x); return btoa(o); };
  const unpack = (t) => { try { return Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); } catch { return null; } };
  // An AI message is marked in its salt, or in the flags of its envelope. Neither can be changed on the way.
  const isAi = (m) => isEnc(m) ? !!(unpack(m.x.slice(0, 4))[0] & 8) : m.s.startsWith("ai");

  const lock = (() => {
    let key = null, raw = null, era = 0;
    const ABC = "ABCDEFGHJKMNPQRSTVWXYZ0123456789";
    const tidy = (code) => code.toUpperCase().replace(/[\s-]/g, "");
    async function set(bytes) {
      const k = bytes && await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
      key = k; raw = bytes; era++;
      try { if (raw) sessionStorage.setItem("hello-net-key", lock.card()); else sessionStorage.removeItem("hello-net-key"); } catch {}
      await relock();
    }
    async function inflate(b) {
      const read = new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), all = [];
      for (let n = 0, v; !(v = await read.read()).done;) { all.push(v.value); if ((n += v.value.length) > MAX_LOCKED) { read.cancel(); throw new Error("too long"); } }
      return join(...all);
    }
    const lock = {
      on: () => !!key,
      /** Another number after every change of the key. */
      era: () => era,
      card: () => CARD + pack(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, ""),
      fresh: () => set(crypto.getRandomValues(new Uint8Array(32))),
      off: () => set(null),
      /** @return false if this is some other QR code */
      async read(text) {
        const b = text.startsWith(CARD) && unpack(text.slice(CARD.length).replace(/-/g, "+").replace(/_/g, "/"));
        if (!b || b.length !== 32) return false;
        await set(b);
        return true;
      },
      enough: (code) => tidy(code).length >= 8,
      randomCode: () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b, i) => (i && i % 5 === 0 ? "-" : "") + ABC[b & 31]).join(""),
      async code(code) {               // slow on purpose, so that codes are hard to guess
        const k = await crypto.subtle.importKey("raw", utf8(tidy(code)), "PBKDF2", false, ["deriveBits"]);
        await set(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: utf8("hello-message/1"), iterations: 310000 }, k, 256)));
      },
      async seal(text, t, byAi) {
        const flags = 0x60 | (byAi ? 8 : 0), id = crypto.getRandomValues(new Uint8Array(12)), at = new Uint8Array(4);
        new DataView(at.buffer).setUint32(0, t / 1000);
        const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv: id, additionalData: join([flags], id) }, key, join(at, utf8(text)));
        return pack(join([flags | 4], id, new Uint8Array(body)));   // 4 = how often the app's radios may pass it on
      },
      /** The text, or null while we lack the key. A message put back later under a new time stays shut too. */
      async open(m) {
        const w = key && unpack(m.x);
        if (!w) return null;
        try {
          const id = w.slice(1, 13);
          const b = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: id, additionalData: join([w[0] & 0xf8], id) }, key, w.slice(13)));
          if (Math.abs(new DataView(b.buffer).getUint32(0) * 1000 - m.t) > 2000) return null;
          return clean(new TextDecoder().decode(w[0] & 0x10 ? await inflate(b.slice(4)) : b.slice(4))) || null;
        } catch { return null; }
      },
    };
    return lock;
  })();
  const validEnc = (x, s) => { const w = ENC_SALT.test(s) && x.length <= MAX_LOCKED && unpack(x); return !!w && w.length >= 34 && (w[0] & 0xe0) === 0x60; };
  /** The key has changed: shows what it opens and hides what it doesn't. */
  async function relock() {
    for (const m of [...held.values()]) if (isEnc(m)) {
      const text = await lock.open(m);
      if (!held.has(m.id)) continue;
      if (text !== m.text) { if (m.text !== null) ui.drop(m.id); m.text = text; if (text !== null) ui.show(m, true); }
    }
    ui.lock();
  }
  const locked = () => { let n = 0; for (const m of held.values()) if (m.text === null) n++; return n; };

  // Who else is here: the keys of other tabs, and when each was last heard.
  const others = new Map();
  function heard(key) { const isNew = !others.has(key); if (others.size < 1000 || !isNew) others.set(key, now()); if (isNew) people(); return isNew; }
  function people() { ui.people(others.size + 1); }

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
    if (m.text !== null) ui.show(m);
    ui.head();
    return true;
  }

  async function accept(raw) {         // returns a valid message, or null
    if (!Array.isArray(raw)) return null;
    const [id, t, x, s] = raw;
    if (typeof id !== "string" || !Number.isSafeInteger(t) || typeof x !== "string" || typeof s !== "string") return null;
    if (!fresh(t) || !(s.startsWith("enc:") ? validEnc(x, s) : x.length <= MAX_CHARS && s.length <= 32 && clean(x))) return null;
    if (held.has(id)) return held.get(id);
    if (seen.has(id) || id !== await msgId(t, s, x)) return held.get(id) || null;
    const m = { id, t, x, s, at: now(), on: new Set(), need: new Set(), told: {} };
    m.text = isEnc(m) ? await lock.open(m) : clean(x);
    if (seen.has(id) || !spend()) return held.get(id) || null;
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
  let on = true;                       // the Web icon
  function start() {
    restarting = false; startedAt = now();
    if (!on || node) return;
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
  function turn(to) {
    on = to;
    if (on) start(); else { if (node) { node.leave(); node.stop(); } node = null; others.clear(); ui.status(0, BOARDS.length); people(); }
  }
  const wake = () => { if (node && document.visibilityState === "visible") node.wake(); };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  window.addEventListener("pagehide", () => { if (node) node.leave(); });
  window.addEventListener("pageshow", (e) => { if (e.persisted) wake(); });

  let lastSent = 0;
  async function send(x, byAi) {
    const t = now(), enc = lock.on(), text = x;
    if (enc) x = await lock.seal(x, t, byAi);
    const s = (enc ? "enc:" : byAi ? "ai" : "") + hex(crypto.getRandomValues(new Uint8Array(enc ? 15 : 6)));
    const m = { id: await msgId(t, s, x), t, x, s, text, mine: true, byAi: !!byAi, on: new Set(), need: new Set(), told: {} };
    hold(m);
    ui.sending();
    if (node) node.send(m).catch(crashed);
  }
  /** Returns "" when sent, otherwise what to tell the person. */
  async function say(typed) {
    const text = clean(typed);
    if (!text) return "Type a message first.";
    if (text.length > MAX_CHARS) return `Too long: ${text.length} of ${MAX_CHARS} characters. Send it in parts.`;
    if (!on) return "Web is off. Tap its icon to turn it on.";
    if (now() - lastSent < 700) return "One moment, then send again.";
    lastSent = now();
    await send(text, false);
    ai.think();
    return "";
  }

  // ---------- the AI chat partner ----------
  // Every message of a person gets one answer, not one from every tab: the tab that a message was typed in answers it.
  // If that one stays silent, because its AI is off or still downloading, another tab does after a while; the random wait
  // lets one do the job for all. AI messages are never answered, or two of them would talk forever.
  const ai = (() => {
    const SIZE = "217 MB";
    let worker = null, state = "off", asked = 0, part = 0, failures = 0;   // off, loading, ready, failed
    let count = 0, target = null, era = 0;                   // the message it is answering, and the key at that time
    const TOO_LATE = 10 * 60e3, PATIENCE = 30e3, SPREAD = 20e3, MEMORY = 40000;   // MEMORY: characters, more than the model can hold
    let wanted = true;
    try { wanted = sessionStorage.getItem("hello-net-ai") !== "off"; } catch {}
    const show = () => ui.ai(state, part, asked > 0);
    const remember = (on) => { wanted = on; try { sessionStorage.setItem("hello-net-ai", on ? "on" : "off"); } catch {} };
    function tell(d) {
      if (d.part !== undefined) part = d.part;
      if (d.ready) { state = "ready"; failures = 0; }
      if (d.error) {
        console.warn("[Hello Net] AI:", d.error);
        worker.terminate(); worker = null; state = "failed"; asked = 0; target = null;
        if (failures++ < 4) setTimeout(() => { if (wanted && state === "failed") start(); }, 15e3 * failures);   // goes on where it stopped
      }
      if (d.n && d.n === asked) {
        const m = target, x = clean(d.reply || "");
        const still = era === lock.era() && on && held.has(m.id) && open().includes(m);
        asked = 0; target = null;
        if (still) { m.answered = true; if (x && x.length <= MAX_CHARS) send(x, true); }
      }
      show(); think();
    }
    const inOrder = () => [...held.values()].filter((m) => m.text !== null).sort((a, b) => a.t - b.t);
    /** What people wrote and no AI has answered, oldest first. */
    function open() {
      const mine = [], theirs = [];
      for (const m of inOrder()) {
        if (m.mine) { if (!m.byAi) mine.push(m); }
        else if (isAi(m)) theirs.pop();                      // it doesn't say what it answers: most likely the last one
        else theirs.push(m);
      }
      return [...mine, ...theirs].filter((m) => !m.answered && now() - m.t < TOO_LATE && isEnc(m) === lock.on()).sort((a, b) => a.t - b.t);
    }
    /** The conversation that leads up to m, as the worker wants it. Without a key, nothing that was written under one. */
    function talk(m, later) {
      const before = inOrder().filter((o) => o !== m && !later.includes(o) && (lock.on() || !isEnc(o)));
      let all = "\x01" + m.text;
      for (const o of before.reverse()) {
        const line = (isAi(o) ? "\x02" : "\x01") + o.text;
        if (all.length + line.length > MEMORY) break;
        all = line + all;
      }
      return all;
    }
    /** Answers the next message, if there is one. */
    function think() {
      if (state !== "ready" || asked || !on) return;
      const list = open();
      const m = list.find((m) => m.mine || now() - m.at > (m.wait = m.wait || PATIENCE + rnd(0, SPREAD)));
      if (!m) return;
      target = m; era = lock.era(); asked = ++count;
      worker.postMessage({ talk: talk(m, list), n: asked });
      show();
    }
    setInterval(think, 2000);
    function start() {
      if (worker) return;
      state = "loading"; part = 0;
      try {
        worker = new Worker(HOME + "ai/worker.js?2");
        worker.onmessage = (e) => tell(e.data);
        worker.onerror = (e) => { e.preventDefault(); if (worker) tell({ error: e.message || "worker" }); };
        worker.postMessage({ load: true });
      } catch (e) { state = "failed"; worker = null; }
      show();
    }
    // The download starts by itself, but not where it could cost the visitor money: with data saver on, on mobile data,
    // or on a phone whose browser doesn't say which connection it uses (iPhone).
    function costly() {
      const c = navigator.connection;
      return !!c && (c.saveData || c.type === "cellular") || !(c && c.type) && matchMedia("(pointer: coarse)").matches;
    }
    async function here() { try { return !!(await caches.match("complete", { cacheName: "hello-ai-2" })); } catch { return false; } }
    let looked = false;
    return {
      /** The chat is on the screen. */
      async auto() {
        if (looked || !wanted || worker) return;
        looked = true;
        if (navigator.deviceMemory && navigator.deviceMemory < 2) return;      // it needs 300 MB of memory
        if (!costly() || await here()) start(); else ui.say(`Tap the bot icon for a small AI that answers here. It downloads once, ${SIZE}.`);
      },
      tap() {
        if (worker) { remember(false); worker.terminate(); worker = null; state = "off"; asked = 0; target = null; show(); return "AI off."; }
        remember(true); failures = 0; start();
        return `AI on. It runs in this browser and answers every message, with the ones before it in mind. It downloads once, ${SIZE}.`;
      },
      think,
    };
  })();

  // ---------- a QR code for the key: always version 4, level M, which fits up to 62 bytes ----------
  function qr(text) {
    const SIZE = 33, bytes = utf8(text), bits = [];
    const add = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
    add(4, 4); add(bytes.length, 8); bytes.forEach((b) => add(b, 8)); add(0, 4);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let pad = 0xec; data.length < 64; pad ^= 0xfd) data.push(pad);
    // Reed-Solomon: two blocks of 32, each with 18 bytes to correct errors
    const exp = [], log = [];
    for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    const mul = (a, b) => a && b ? exp[(log[a] + log[b]) % 255] : 0;
    let gen = [1];
    for (let i = 0; i < 18; i++) gen = [...gen, 0].map((c, j) => c ^ (j ? mul(gen[j - 1], exp[i]) : 0));
    const blocks = [data.slice(0, 32), data.slice(32)], ec = blocks.map((b) => {
      const rest = [...b, ...Array(18).fill(0)];
      for (let i = 0; i < 32; i++) { const f = rest[i]; for (let j = 0; j < 19; j++) rest[i + j] ^= mul(gen[j], f); }
      return rest.slice(32);
    });
    const all = [];
    for (let i = 0; i < 32; i++) for (const b of blocks) all.push(b[i]);
    for (let i = 0; i < 18; i++) for (const b of ec) all.push(b[i]);
    // squares: undefined = free for data
    const g = Array.from({ length: SIZE }, () => Array(SIZE)), at = (x, y, v) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) g[y][x] = v ? 1 : 0; };
    for (const [cx, cy] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); at(cx + x, cy + y, d !== 2 && d !== 4); }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) at(26 + x, 26 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    for (let i = 8; i < SIZE - 8; i++) { at(i, 6, i % 2 === 0); at(6, i, i % 2 === 0); }
    const FORMAT = 0x5412;             // level M, mask 0: a square flips where x + y is even
    for (let i = 0; i < 15; i++) {
      const v = FORMAT >> i & 1;
      if (i < 6) at(8, i, v); else if (i < 8) at(8, i + 1, v); else if (i === 8) at(7, 8, v); else at(14 - i, 8, v);
      if (i < 8) at(SIZE - 1 - i, 8, v); else at(8, SIZE - 15 + i, v);
    }
    at(8, SIZE - 8, 1);
    let n = 0;
    for (let right = SIZE - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right--;
      for (let i = 0; i < SIZE; i++) for (const x of [right, right - 1]) {
        const y = up ? SIZE - 1 - i : i;
        if (g[y][x] !== undefined) continue;
        g[y][x] = ((all[n >> 3] || 0) >> (7 - (n & 7)) & 1) ^ ((x + y) % 2 === 0); n++;
      }
    }
    let path = "";
    g.forEach((row, y) => row.forEach((v, x) => { if (v) path += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    return `<svg viewBox="0 0 ${SIZE + 8} ${SIZE + 8}" role="img" aria-label="QR code with the key" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${SIZE + 8}v${SIZE + 8}H0z"/><path d="${path}"/></svg>`;
  }

  // ---------- the chat ----------
  // The icons of the Hello-Message app, in its order. A browser reaches only the first three.
  const ICONS = [
    ["ai", "Bot", "M11,2h2v3h5a2,2 0 0,1 2,2v11a2,2 0 0,1 -2,2H6a2,2 0 0,1 -2,-2V7a2,2 0 0,1 2,-2h5zM8,9v3h2.5v-3zM13.5,9v3h2.5v-3zM8,15v2h8v-2zM1,10h2v5h-2zM21,10h2v5h-2z"],
    ["lock", "Encryption", "M18,8h-1V6c0,-2.76 -2.24,-5 -5,-5S7,3.24 7,6v2H6c-1.1,0 -2,0.9 -2,2v10c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V10c0,-1.1 -0.9,-2 -2,-2zM12,17a2,2 0 1,1 0,-4a2,2 0 1,1 0,4zM15.1,8H8.9V6c0,-1.71 1.39,-3.1 3.1,-3.1 1.71,0 3.1,1.39 3.1,3.1z"],
    ["web", "Web", "M12,2a10,10 0 1,0 0,20a10,10 0 1,0 0,-20zM18.92,8h-2.95c-0.32,-1.25 -0.78,-2.45 -1.38,-3.56 1.84,0.63 3.37,1.91 4.33,3.56zM12,4.04c0.83,1.2 1.48,2.53 1.91,3.96h-3.82c0.43,-1.43 1.08,-2.76 1.91,-3.96zM4.26,14C4.1,13.36 4,12.69 4,12s0.1,-1.36 0.26,-2h3.38c-0.08,0.66 -0.14,1.32 -0.14,2 0,0.68 0.06,1.34 0.14,2zM5.08,16h2.95c0.32,1.25 0.78,2.45 1.38,3.56 -1.84,-0.63 -3.37,-1.9 -4.33,-3.56zM8.03,8H5.08c0.96,-1.66 2.49,-2.93 4.33,-3.56C8.81,5.55 8.35,6.75 8.03,8zM12,19.96c-0.83,-1.2 -1.48,-2.53 -1.91,-3.96h3.82c-0.43,1.43 -1.08,2.76 -1.91,3.96zM14.34,14H9.66c-0.09,-0.66 -0.16,-1.32 -0.16,-2 0,-0.68 0.07,-1.35 0.16,-2h4.68c0.09,0.65 0.16,1.32 0.16,2 0,0.68 -0.07,1.34 -0.16,2zM14.59,19.56c0.6,-1.11 1.06,-2.31 1.38,-3.56h2.95c-0.96,1.65 -2.49,2.93 -4.33,3.56zM16.36,14c0.08,-0.66 0.14,-1.32 0.14,-2 0,-0.68 -0.06,-1.34 -0.14,-2h3.38c0.16,0.64 0.26,1.31 0.26,2s-0.1,1.36 -0.26,2z"],
    ["wifi", "Wi-Fi", "M1,9l2,2c4.97,-4.97 13.03,-4.97 18,0l2,-2C16.93,2.93 7.08,2.93 1,9zM9,17l3,3 3,-3c-1.65,-1.66 -4.34,-1.66 -6,0zM5,13l2,2c2.76,-2.76 7.24,-2.76 10,0l2,-2C15.14,9.14 8.87,9.14 5,13z"],
    ["direct", "Wi-Fi Direct", "M6.99,11L3,15l3.99,4v-3H14v-2H6.99v-3zM21,9l-3.99,-4v3H10v2h7.01v3L21,9z"],
    ["bt", "Bluetooth", "M17.71,7.71L12,2h-1v7.59L6.41,5 5,6.41 10.59,12 5,17.59 6.41,19 11,14.41V22h1l5.71,-5.71 -4.3,-4.29 4.3,-4.29zM13,5.83l1.88,1.88L13,9.59V5.83zM14.88,16.29L13,18.17v-3.76l1.88,1.88z"],
    ["sound", "Ultrasound", "M3,9v6h4l5,5V4L7,9H3zM16.5,12c0,-1.77 -1.02,-3.29 -2.5,-4.03v8.05c1.48,-0.73 2.5,-2.25 2.5,-4.02zM14,3.23v2.06c2.89,0.86 5,3.54 5,6.71s-2.11,5.85 -5,6.71v2.06c4.01,-0.91 7,-4.49 7,-8.77s-2.99,-7.86 -7,-8.77z"],
    ["nfc", "NFC", "M20,2L4,2c-1.1,0 -2,0.9 -2,2v16c0,1.1 0.9,2 2,2h16c1.1,0 2,-0.9 2,-2L22,4c0,-1.1 -0.9,-2 -2,-2zM20,20L4,20L4,4h16v16zM18,6h-5c-1.1,0 -2,0.9 -2,2v2.28c-0.6,0.35 -1,0.98 -1,1.72 0,1.1 0.9,2 2,2s2,-0.9 2,-2c0,-0.74 -0.4,-1.38 -1,-1.72L13,8h3v8L8,16L8,8h2L10,6L6,6v12h12L18,6z"],
    ["torch", "Flashlight", "M6,2h12v3H6zM6,6.5h12V8l-3,4v10H9V12L6,8z"],
    ["ir", "Infrared", "M15,9H9c-0.55,0 -1,0.45 -1,1v12c0,0.55 0.45,1 1,1h6c0.55,0 1,-0.45 1,-1V10c0,-0.55 -0.45,-1 -1,-1zM12,15c-0.83,0 -1.5,-0.67 -1.5,-1.5S11.17,12 12,12s1.5,0.67 1.5,1.5S12.83,15 12,15zM7.05,6.05l1.41,1.41C9.37,6.56 10.62,6 12,6s2.63,0.56 3.54,1.46l1.41,-1.41C15.68,4.78 13.93,4 12,4S8.32,4.78 7.05,6.05zM12,0C8.98,0 6.24,1.23 4.26,3.21l1.41,1.41C7.29,3 9.54,2 12,2s4.71,1 6.33,2.62l1.41,-1.41C17.76,1.23 15.02,0 12,0z"],
    ["camera", "Camera", "M12,8.8a3.2,3.2 0,1 0,0 6.4a3.2,3.2 0,1 0,0 -6.4zM9,2L7.17,4L4,4c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h16c1.1,0 2,-0.9 2,-2L22,6c0,-1.1 -0.9,-2 -2,-2h-3.17L15,2L9,2zM12,17c-2.76,0 -5,-2.24 -5,-5s2.24,-5 5,-5 5,2.24 5,5 -2.24,5 -5,5z"],
  ];
  const LOCK_OPEN = "M7,6c0,-2.76 2.24,-5 5,-5s5,2.24 5,5v2h1c1.1,0 2,0.9 2,2v10c0,1.1 -0.9,2 -2,2H6c-1.1,0 -2,-0.9 -2,-2V10c0,-1.1 0.9,-2 2,-2h9.1V6c0,-1.71 -1.39,-3.1 -3.1,-3.1S8.9,4.29 8.9,6zM6,10v10h12V10zM12,13a2,2 0 1,1 0,4a2,2 0 1,1 0,-4z";

  const ui = (() => {
    const host = document.createElement("div");
    host.id = "hello-net";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; }
  .wrap { --card:#111; --stroke:#2a2a2a; --txt:#ededed; --dim:#9a9a9a; --accent:#3d8bff; --off:#ff5a5a; --warn:#ffb454;
    position:fixed; z-index:2147483000; right:max(16px, env(safe-area-inset-right)); bottom:calc(max(16px, env(safe-area-inset-bottom)) + var(--kb, 0px));
    font:16px/1.4 Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--txt); }
  button { font:inherit; color:inherit; cursor:pointer; }
  button:focus-visible, textarea:focus-visible, input:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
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
  .icons { display:flex; padding:0 6px; background:var(--card); border-bottom:1px solid var(--stroke); }
  .icons button { flex:1 1 0; min-width:0; height:44px; padding:0; border:0; background:none; border-radius:10px; color:var(--off); }
  .icons svg { display:block; width:22px; height:22px; margin:auto; fill:currentColor; }
  .icons svg line { stroke:currentColor; stroke-width:2.4; stroke-linecap:round; }
  .icons svg line.gap { stroke:var(--card); stroke-width:6; }
  .icons .on { color:var(--accent); } .icons .bare { color:var(--warn); }
  .icons .on line, .icons .bare line { display:none; }
  .icons .busy { animation:busy 1.2s ease-in-out infinite; } .icons .now { animation:busy .24s steps(2, jump-none) 4; }
  @keyframes busy { 50% { opacity:.25; } }
  @media (prefers-reduced-motion: reduce) { .icons button { animation:none !important; } }
  .keys { flex:1; min-height:0; overflow-y:auto; padding:16px; font-size:14px; }
  .keys h3 { margin:0 0 6px; font-size:16px; } .keys p { margin:0 0 12px; color:var(--dim); }
  .keys button { min-height:44px; padding:0 14px; margin:0 8px 10px 0; border:1px solid var(--stroke); border-radius:12px; background:var(--card); font-weight:700; }
  .keys button:disabled { opacity:.5; } .keys .main { background:var(--accent); border-color:var(--accent); color:#000; } .keys .stop { color:var(--off); }
  .keys input { width:100%; height:44px; margin:0 0 10px; padding:0 14px; font:inherit; font-size:16px; color:var(--txt); background:#000; border:1px solid var(--stroke); border-radius:12px; }
  .keys svg, .keys video { display:block; width:min(240px, 100%); margin:0 auto 12px; border-radius:8px; }
  form { display:flex; align-items:flex-end; gap:8px; padding:10px 12px 6px; background:var(--card); border-top:1px solid var(--stroke); }
  textarea { flex:1; min-width:0; height:44px; max-height:132px; padding:10px 14px; resize:none; font:inherit; line-height:22px; color:var(--txt); background:#000; border:1px solid var(--stroke); border-radius:12px; }
  textarea::placeholder { color:var(--dim); }
  .send { height:44px; padding:0 16px; border:0; border-radius:12px; background:var(--accent); color:#000; font-weight:700; }
  /* in the page instead of a pop-up */
  .wrap.here { position:static; z-index:auto; }
  .here .panel { width:100%; height:min(620px, calc(100vh - 190px)); height:min(620px, calc(100dvh - 190px)); min-height:380px; box-shadow:none; }
  .here .open, .here .x { display:none; }
  @media (max-width:900px) { .here .panel { height:min(620px, calc(100vh - 290px)); height:min(620px, calc(100dvh - 290px)); } }   /* above the bar of hello-bar.js */
  .here header { padding-block:12px; }
  .wrap.fit .panel { height:var(--chat); min-height:0; border:0; } .fit header { padding-right:56px; }
  .note { margin:0; padding:0 14px 10px; background:var(--card); color:var(--dim); font-size:12px; }
</style>
<div class="wrap">
  <button class="open" type="button" aria-expanded="false"><span>Messages</span><span class="n" hidden></span></button>
  <section class="panel" role="dialog" aria-label="Messages" hidden>
    <header><div><b>Messages</b><span class="st" role="status">Connecting…</span></div><button class="x" type="button" aria-label="Close messages">×</button></header>
    <div class="icons" role="toolbar" aria-label="Ways to send"></div>
    <div class="empty">No messages yet. Anything sent now reaches everyone who has this page open. A small AI in your browser can answer.</div>
    <ol class="list" role="log" aria-label="Messages by time" tabindex="0" hidden></ol>
    <div class="keys" hidden></div>
    <form><textarea rows="1" placeholder="Type a message" aria-label="Type a message" autocomplete="off" enterkeyhint="send"></textarea><button class="send">Send</button></form>
    <p class="note"><span role="status"></span> <span class="got"></span></p>
  </section>
</div>`;
    const $ = (s) => root.querySelector(s);
    const place = document.getElementById("hello-messages");
    const wrap = $(".wrap"), open = $(".open"), panel = $(".panel"), list = $(".list"), empty = $(".empty"), input = $("textarea"), badge = $(".n"), keys = $(".keys"), note = $(".note span"), got = $(".got");
    const usual = () => (lock.on() ? "Encrypted: only people with your key can read this." : "Public and anonymous.") + " Some messages may come from an AI. All vanish when everyone leaves.";
    const tell = (text) => { note.textContent = text || usual(); };
    tell();
    const icon = {};
    for (const [id, name, path] of ICONS) {
      const b = icon[id] = document.createElement("button");
      b.type = "button"; b.dataset.name = name;
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${path}"/><line class="gap" x1="3" y1="3" x2="21" y2="21"/><line x1="3" y1="3" x2="21" y2="21"/></svg>`;
      b.onclick = () => tell(`${name} works in the app${["direct", "nfc", "ir"].includes(id) ? " for Android" : ""}, not on this website.`);
      $(".icons").append(b);
      mark(id, "", "only in the app");
    }
    function mark(id, look, state) { const b = icon[id]; b.className = look; b.title = `${b.dataset.name}: ${state}`; b.setAttribute("aria-label", b.title); }
    icon.ai.onclick = () => tell(ai.tap());
    icon.web.onclick = () => { turn(!on); tell(on ? "Web on." : "Web off. Nothing is sent or received."); };
    icon.lock.onclick = () => keysOpen(keys.hidden);
    let busy = false;
    const rows = new Map();
    let unread = 0;

    const count = () => { badge.hidden = !unread; badge.textContent = unread > 99 ? "99+" : unread; };
    const blank = () => { empty.hidden = rows.size > 0 || !keys.hidden; list.hidden = !rows.size || !keys.hidden; };
    const bottom = () => { list.scrollTop = list.scrollHeight; };
    function toggle(on) {
      panel.hidden = !on; open.hidden = on; open.setAttribute("aria-expanded", on);
      if (on) { unread = 0; count(); bottom(); input.focus({ preventScroll: true }); ai.auto(); } else { keysOpen(false); open.focus({ preventScroll: true }); }
    }

    // The lock icon: get a key, pass it on, or drop it.
    let camera = null, view = 0;
    function keysOpen(show) {
      view++;
      if (camera) { camera.getTracks().forEach((t) => t.stop()); camera = null; }
      keys.hidden = !show; blank();
      if (show) keysMenu(); else { keys.textContent = ""; bottom(); }
    }
    const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; keys.append(e); return e; };
    const press = (text, cls, fn) => { const b = make("button", text, cls); b.type = "button"; b.onclick = async () => { b.disabled = true; try { await fn(); } catch (e) { console.warn("[Hello Net] key:", e); tell("That didn't work. Try again."); } b.disabled = false; }; return b; };
    async function keysMenu() {
      const mine = ++view;
      keys.textContent = "";
      make("h3", lock.on() ? "Encrypted" : "Not encrypted");
      make("p", lock.on() ? "Only people with the same key can read what you write, here and in the app. This tab forgets the key when you close it."
        : "Everyone on this site can read what you write. To encrypt, use the same key as the other person: from a QR code, or from a code that you both type.");
      press("Show QR code", "", async () => { const isNew = !lock.on(); if (isNew) await lock.fresh(); keysQr(isNew); });
      const scan = press("Scan QR code", "", keysScan);
      scan.hidden = true;
      const code = make("input");
      code.type = "text"; code.placeholder = "Shared code"; code.setAttribute("aria-label", "Shared code"); code.autocomplete = "off"; code.spellcheck = false; code.autocapitalize = "characters";
      const use = press("Use code", "main", async () => {
        if (!lock.enough(code.value)) return tell("Use at least 8 letters or digits.");
        await lock.code(code.value);
        keysOpen(false); tell("Encrypted. Everyone who types the same code can read you.");
      });
      code.onkeydown = (e) => { if (e.key === "Enter") use.click(); };
      press("Make a strong code", "", () => { code.value = lock.randomCode(); });
      if (lock.on()) press("Stop encrypting", "stop", async () => { await lock.off(); keysOpen(false); tell("Not encrypted. Everyone on this site can read what you write now."); });
      press("Close", "", () => keysOpen(false));
      const can = "BarcodeDetector" in window && navigator.mediaDevices && (await BarcodeDetector.getSupportedFormats().catch(() => [])).includes("qr_code");
      if (mine === view) scan.hidden = !can;
    }
    function keysQr(isNew) {
      view++;
      keys.innerHTML = qr(lock.card());
      make("p", "In the app or on this site, tap the scan button on the other device. Do this in person: anyone who sees this code can read your messages." + (isNew ? " This tab now uses a new key." : ""));
      press("Done", "main", () => keysOpen(false));
    }
    async function keysScan() {
      const mine = ++view, cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (mine !== view) return cam.getTracks().forEach((t) => t.stop());
      camera = cam;
      keys.textContent = "";
      const v = make("video"); v.muted = true; v.playsInline = true; v.srcObject = cam;
      make("p", "Point the camera at the QR code on the other device.");
      press("Cancel", "", () => keysOpen(false));
      await v.play();
      const eye = new BarcodeDetector({ formats: ["qr_code"] });
      (async () => {
        while (mine === view) {
          for (const c of await eye.detect(v).catch(() => [])) if (mine === view && await lock.read(c.rawValue)) { keysOpen(false); return tell("Encrypted. Both devices now use the same key."); }
          await new Promise((ok) => setTimeout(ok, 200));
        }
      })();
    }
    if (place) {
      wrap.classList.add("here"); wrap.classList.toggle("fit", "fit" in place.dataset); panel.hidden = false;
      const shown = () => { bottom(); if (matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true }); };
      if ("fit" in place.dataset) { addEventListener("hello-net-open", shown); addEventListener("hello-net-close", () => keysOpen(false)); setTimeout(shown); } open.hidden = true;
      panel.setAttribute("role", "region");
    }
    open.onclick = () => toggle(true);
    $(".x").onclick = () => toggle(false);
    // Keep typing and Escape inside the pop-up away from the page's own shortcuts.
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape" && place && keys.hidden) return; e.stopPropagation(); if (e.key === "Escape") { if (!keys.hidden) keysOpen(false); else if (!place) toggle(false); } });
    $("form").onsubmit = async (e) => {
      e.preventDefault();
      const text = input.value;
      input.value = "";
      const problem = await say(text).catch(() => "That didn't work. Try again.");
      if (problem && !input.value) input.value = text;   // keep what was typed
      tell(problem);
      grow();
    };
    const grow = () => { input.style.height = "44px"; input.style.height = Math.min(132, input.scrollHeight + 2) + "px"; };
    input.oninput = () => { grow(); tell(); };
    input.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("form").requestSubmit(); } };
    // Lift the pop-up above the on-screen keyboard.
    const vv = window.visualViewport;
    if (vv && !place) { const fit = () => { const kb = panel.hidden || vv.scale > 1.01 ? 0 : Math.max(0, innerHeight - vv.height - vv.offsetTop); wrap.style.setProperty("--kb", (kb > 80 ? kb : 0) + "px"); }; vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }

    const stamp = (t) => {
      const d = new Date(t), hm = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return d.toDateString() === new Date().toDateString() ? hm : "Yesterday " + hm;
    };
    const label = (m) => stamp(m.t) + (m.mine && !isAi(m) ? (m.on.size ? " · you" : " · you · sending…") : "") + (isEnc(m) ? " · encrypted" : lock.on() ? " · not encrypted" : "");
    return {
      mount() { if (place) { place.append(host); ai.auto(); } else document.body.append(host); },
      status(up, all) { this.up = up; this.all = all; this.head(); },
      people(n) { this.n = n; this.head(); },
      head() {
        const n = locked();
        $(".st").textContent = (busy ? "Typing…" : !on ? "Web is off" : !this.up ? "Connecting…" : `${this.n > 1 ? this.n + " people here" : "Only you here"} · ${this.up} of ${this.all} boards`)
          + (n ? ` · ${n} locked with another key` : "");
        mark("web", on ? this.up ? "on" : "on busy" : "", on ? this.up ? "on" : "connecting" : "off");
      },
      ai(state, part, typing) {
        busy = typing;
        const pc = Math.floor(part * 100) + "%";
        got.textContent = state === "loading" ? `Getting the AI, ${pc}.` : "";
        mark("ai", state === "ready" ? "on" : state === "loading" ? "on busy" : "", state === "ready" ? "on" : state === "loading" ? "on, getting it, " + pc : state === "failed" ? "couldn't start, tap to try again" : "off");
        this.head();
      },
      lock() {
        icon.lock.querySelector("path").setAttribute("d", lock.on() ? ICONS[1][2] : LOCK_OPEN);
        mark("lock", lock.on() ? "on" : "bare", lock.on() ? "on" : "off, everyone can read");
        for (const [id, r] of rows) r.time.textContent = label(held.get(id));
        tell(); this.head();
      },
      say: tell,
      sending() { const c = icon.web.classList; c.remove("now"); void icon.web.offsetWidth; c.add("now"); },
      show(m, quiet) {
        const li = document.createElement("li"), time = document.createElement("time"), p = document.createElement("p"), hide = document.createElement("button");
        if (m.mine && !isAi(m)) li.className = "mine";
        time.dateTime = new Date(m.t).toISOString(); time.textContent = label(m);
        p.textContent = m.text; p.dir = "auto";
        hide.className = "hide"; hide.type = "button"; hide.textContent = "Hide"; hide.setAttribute("aria-label", "Hide this message");
        hide.onclick = () => { rows.delete(m.id); li.remove(); blank(); };   // still held and repeated, just not shown here
        li.append(time, p, hide); li._t = m.t; li._id = m.id;
        const stick = m.mine || list.scrollHeight - list.scrollTop - list.clientHeight < 60;
        let after = list.lastElementChild;
        while (after && (after._t > m.t || (after._t === m.t && after._id > m.id))) after = after.previousElementSibling;
        if (after) after.after(li); else list.prepend(li);
        rows.set(m.id, { li, time }); blank();
        if (!quiet && (!m.mine || isAi(m))) dispatchEvent(new Event("hello-net-new"));
        if (panel.hidden) { if (!quiet) { unread++; count(); } } else if (stick) bottom();
      },
      sent(m) { const r = rows.get(m.id); if (r) r.time.textContent = label(m); },
      drop(id) { const r = rows.get(id); if (r) { r.li.remove(); rows.delete(id); blank(); } },
    };
  })();

  const boot = async () => {
    ui.mount(); people(); ui.lock();
    try { await lock.read(sessionStorage.getItem("hello-net-key") || ""); } catch {}
    start();
  };
  if (document.body) boot(); else document.addEventListener("DOMContentLoaded", boot);
})();

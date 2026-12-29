/* Hello Online: counts the tabs that have the Hello apps site open right now, for the online box in hello-bar.js.
 *
 * The site has no server. Every tab says "I'm here" once a minute on the public Nostr boards below, as an "ephemeral"
 * event that they pass along and are not expected to store. It carries a random key made on page load and the name of the
 * device's time zone, such as Europe/Amsterdam, so it identifies nobody, though the boards see the visitor's IP address as
 * any website does. It counts tabs, not people.
 *
 * Hello Space shows the other tabs as small crosses, near the main city of their time zone. A browser where someone switched
 * off Visitors there sends no time zone. The page hears of changes through the event "hello-online" on window; its detail is
 * a list of [key, time zone].
 *
 * Use: count(callback) calls back with the number of open tabs, this one included, or 0 while no board is connected.
 */
const BOARDS = ["wss://relay.damus.io", "wss://nos.lol", "wss://relay.primal.net", "wss://nostr-pub.wellorder.net"];
const TAG = "hello-apps-online-1";   // its own channel: the Hello-Message app is not on it
const KIND = 26317;                  // 20000-29999 = ephemeral: passed along, not stored
const HERE = 60e3;                   // say it this often
const GONE = 150e3;                  // not heard for this long: left
const MAX = 5000;                    // tabs that one tab keeps track of
const now = () => Date.now();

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

async function makeEvent(content) {
  const e = { pubkey, created_at: Math.floor(now() / 1000), kind: KIND, tags: [["t", TAG]], content };
  const id = await sha(utf8(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
  e.id = hex(id);
  e.sig = await schnorrSign(id, secret, crypto.getRandomValues(new Uint8Array(32)));
  return JSON.stringify(["EVENT", e]);
}

const ZONE = /^here ([A-Za-z]+\/[A-Za-z0-9_+\/-]{1,40})$/;
function hello() {
  try { if (JSON.parse(localStorage.helloSpaceOff || "[]").includes("people")) return "here"; } catch {}
  const s = "here " + Intl.DateTimeFormat().resolvedOptions().timeZone;
  return ZONE.test(s) ? s : "here";
}

export function count(callback) {
  const others = new Map();          // key of another tab -> [when it was last heard, its time zone]
  const boards = BOARDS.map((url) => ({ url, ws: null, tries: 0, retryAt: 0 }));
  const open = () => boards.filter((b) => b.ws && b.ws.readyState === 1);
  let shown = -1, placed = "[]", saidAt = 0, replyDue = false, bye = "", byeAt = 0;

  function tell() {
    const n = open().length ? others.size + 1 : 0;
    if (n !== shown) callback(shown = n);
    const places = n ? [...others].filter(([, o]) => o[1]).map(([k, o]) => [k, o[1]]) : [], said = JSON.stringify(places);
    if (said !== placed) { placed = said; dispatchEvent(new CustomEvent("hello-online", { detail: places })); }
  }
  async function here(to) {
    const e = await makeEvent(hello());
    for (const b of to) if (b.ws && b.ws.readyState === 1) b.ws.send(e);
  }
  function dial(b) {
    let ws;
    try { ws = new WebSocket(b.url); } catch { b.retryAt = now() + 300e3; return; }
    b.ws = ws;
    ws.onopen = () => {
      b.tries = 0;
      ws.send(JSON.stringify(["REQ", "online", { kinds: [KIND], "#t": [TAG], since: Math.floor(now() / 1000) - 120 }]));
      here([b]); tell();
    };
    ws.onclose = () => {
      if (b.ws !== ws) return;
      b.ws = null; b.retryAt = now() + Math.min(300e3, 3000 * 2 ** b.tries++) * (0.7 + Math.random() * 0.6); tell();
    };
    ws.onmessage = ({ data }) => {
      if (typeof data !== "string" || data.length > 4096) return;
      let f; try { f = JSON.parse(data); } catch { return; }
      if (!Array.isArray(f)) return;
      if (f[0] === "CLOSED") { b.tries = Math.max(b.tries, 4); ws.close(); return; }   // the board ended our subscription
      const e = f[0] === "EVENT" && f[2];
      if (!e || e.kind !== KIND || typeof e.pubkey !== "string" || e.pubkey === pubkey || Math.abs(now() / 1000 - e.created_at) > 120) return;
      if (e.content === "left") { if (others.delete(e.pubkey)) tell(); return; }
      const isNew = !others.has(e.pubkey);
      if (isNew && others.size >= MAX) return;
      const zone = (ZONE.exec(e.content) || [])[1] || "", moved = !isNew && others.get(e.pubkey)[1] !== zone;
      others.set(e.pubkey, [now(), zone]);
      if (moved) tell();
      if (!isNew) return;
      tell();
      // Let a newcomer see this tab at once. In a crowd the minute's rhythm is enough.
      if (!replyDue && others.size < 25) {
        replyDue = true;
        setTimeout(() => { replyDue = false; here(open()); }, 500 + Math.random() * 3000);
      }
    };
  }
  async function beat() {
    for (const b of boards) if (!b.ws && now() >= b.retryAt) dial(b);
    if (now() - saidAt > HERE - 2000 && open().length) { saidAt = now(); here(open()); }
    for (const [k, [t]] of others) if (now() - t > GONE) others.delete(k);
    tell();
    if (now() - byeAt > 30e3) { byeAt = now(); bye = await makeEvent("left"); }   // signed ahead: a closing page has no time for it
  }
  beat();
  setInterval(beat, 5000);
  addEventListener("pagehide", () => { for (const b of open()) if (bye) b.ws.send(bye); });
  addEventListener("pageshow", (e) => { if (e.persisted) { saidAt = 0; for (const b of boards) b.retryAt = 0; beat(); } });
}

/* Runs the chat model away from the page, so the page stays smooth.
 * In:  {load:true} | {say:"text", n:1} | {stop:true}
 * Out: {part:0..1} while downloading | {ready:true} | {reply:"text", n:1} | {error:"why"} */
"use strict";
const MODEL = "smollm2-135m.slm", STORE = "hello-ai-1";
const WHO = "You are a friendly person chatting with a friend. Reply in one or two short sentences.";
let x = null, text = 0, job = 0;

const put = (s) => {
  const b = new TextEncoder().encode(s.replace(/\0/g, " ").slice(0, 4000) + "\0");
  new Uint8Array(x.memory.buffer, text, b.length).set(b);
  return text;
};

async function load() {
  const wasm = await fetch("slm.wasm");
  if (!wasm.ok) throw new Error("engine " + wasm.status);
  x = (await WebAssembly.instantiate(await wasm.arrayBuffer(), { m: Math })).instance.exports;
  const store = self.caches ? await caches.open(STORE).catch(() => null) : null;
  let res = store && await store.match(MODEL), kept = !!res;
  if (!res) res = await fetch(MODEL);
  if (!res.ok) throw new Error("model " + res.status);
  // The first 8 bytes of the file say how long it is; content-length may count compressed bytes.
  const read = res.body.getReader();
  let size = 0, at = 0, got = 0, first = new Uint8Array(0), told = 0;
  for (;;) {
    const { done, value } = await read.read();
    if (done) break;
    let v = value;
    if (!at) {
      const j = new Uint8Array(first.length + v.length); j.set(first); j.set(v, first.length); first = v = j;
      if (v.length < 8) continue;
      size = new DataView(v.buffer).getUint32(4, true);
      if (String.fromCharCode(...v.subarray(0, 4)) !== "SLM1" || size > 2e8 || !(at = x.malloc(size))) throw new Error("model file");
    }
    if (got + v.length > size) throw new Error("model file");
    new Uint8Array(x.memory.buffer, at + got, v.length).set(v);
    got += v.length;
    if (Date.now() - told > 200) { told = Date.now(); postMessage({ part: got / size }); }
  }
  if (got !== size || !x.slm_init(at, size)) { if (kept) await store.delete(MODEL); throw new Error("model file incomplete"); }
  if (store && !kept) await store.put(MODEL, new Response(new Blob([new Uint8Array(x.memory.buffer, at, size)]))).catch(() => {}); // no room: download again next time
  text = x.malloc(16004);
  x.slm_start(put(WHO), crypto.getRandomValues(new Uint32Array(1))[0]);
  postMessage({ ready: true });
}

const pause = () => new Promise((r) => setTimeout(r)); // lets a "stop" come in
async function say(q, n) {
  const mine = ++job, out = [];
  await pause();
  if (mine !== job) return;
  x.slm_say(put(q));
  for (let k; (k = x.slm_next(text)) >= 0;) {
    out.push(...new Uint8Array(x.memory.buffer, text, k));
    await pause();
    if (mine !== job) return;
  }
  postMessage({ reply: new TextDecoder().decode(new Uint8Array(out)).replace(/\ufffd/g, "").trim(), n });
}

let loading = null;
onmessage = async ({ data: d }) => {
  try {
    if (d.load) await (loading = loading || load());
    else if (d.stop) job++;
    else if (d.say && text) await say(d.say, d.n);
  } catch (e) { loading = null; postMessage({ error: String(e && e.message || e) }); }
};

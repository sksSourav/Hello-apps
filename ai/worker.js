/* Runs the chat model away from the page, so the page stays smooth.
 * In:  {load:true} | {talk:"the conversation, as slm_chat() in src/slm.c wants it", n:1} | {stop:true}
 * Out: {part:0..1} while downloading | {ready:true} | {reply:"text", n:1} | {error:"why"} */
"use strict";
// The model in parts, because GitHub takes no file over 100 MB; a broken download goes on at the part where it stopped.
// Installed copies of the old Hello-Message app download the same files, so a new model gets new names.
const PARTS = [
  ["smollm2-360m.0.slm", "6afa3d7e7d4886ecbbde6ee58cd4625f4560c45b29f1c88b962bd8fca8f4488c"],
  ["smollm2-360m.1.slm", "1d4cc10c5742e9ce54b5af036f3c1144324ade554edcbf9fbdbcf032296f1d2f"],
  ["smollm2-360m.2.slm", "1940b922223ed6fb6018f0bb874b072862f63dbe9a635666213e70727e7d8c02"],
  ["smollm2-360m.3.slm", "ed4497d8f143e1700c46a8879ad25d90e50b522b509a1234abfdc06c2cdfb485"],
  ["smollm2-360m.4.slm", "db122b47b0e0eefcdc72b099166827e41898645bcba703827605c67621992c07"],
];
const SIZE = 227317184, STORE = "hello-ai-2", DONE = "complete";
// After the first line come example lines, in turn from the other person and from the AI. They set the tone.
const WHO = [
  "You are a friendly person chatting with a friend. Reply in one or two short sentences.",
  "hi", "Hey! Good to hear from you. How are you doing?",
  "fine, just got home from work", "Nice, time to relax then! Was it a busy day?",
  "yes, too many meetings", "Ugh, those are the worst. Any plans for tonight?",
].join("\x01");
const TEXT = 150000;                   // bytes; hello-net.js gives less
let x = null, text = 0, job = 0;

const put = (s) => {
  const b = new TextEncoder().encode(s.replace(/\0/g, " ") + "\0");
  new Uint8Array(x.memory.buffer, text, b.length).set(b);
  return text;
};

const hex = (b) => Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, "0")).join("");

async function load() {
  // "Relaxed" SIMD makes it about a fifth faster where the browser has it (this is a tiny module that uses it).
  const relaxed = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11]));
  const wasm = await fetch(relaxed ? "slm-fast.wasm?2" : "slm.wasm?2");
  if (!wasm.ok) throw new Error("engine " + wasm.status);
  x = (await WebAssembly.instantiate(await wasm.arrayBuffer(), { m: Math })).instance.exports;
  if (self.caches) caches.delete("hello-ai-1").catch(() => {}); // the model before this one
  const store = self.caches ? await caches.open(STORE).catch(() => null) : null;
  const at = x.malloc(SIZE), all = new Uint8Array(x.memory.buffer, at, SIZE);
  if (!at) throw new Error("memory");
  let got = 0, told = 0;
  for (const [name, sum] of PARTS) {
    const from = got;
    for (let kept = store && await store.match(name); ; kept = null) {
      const res = kept || await fetch(name);
      if (!res.ok) throw new Error("model " + res.status);
      const read = res.body.getReader();
      for (got = from; ;) {
        const { done, value } = await read.read();
        if (done) break;
        if (got + value.length > SIZE) throw new Error("model file");
        all.set(value, got); got += value.length;
        if (Date.now() - told > 200) { told = Date.now(); postMessage({ part: got / SIZE }); }
      }
      const part = all.slice(from, got);
      if (hex(await crypto.subtle.digest("SHA-256", part)) === sum) {
        if (store && !kept) await store.put(name, new Response(part)).catch(() => {}); // no room: download again next time
        break;
      }
      if (!kept) throw new Error("model file incomplete");
      await store.delete(name);
    }
  }
  if (got !== SIZE || !x.slm_init(at, SIZE)) throw new Error("model file");
  if (store && (await store.keys()).length >= PARTS.length) await store.put(DONE, new Response("")).catch(() => {});
  text = x.malloc(TEXT);
  x.slm_start(put(WHO), crypto.getRandomValues(new Uint32Array(1))[0]);
  postMessage({ ready: true });
}

const pause = () => new Promise((r) => setTimeout(r)); // lets a "stop" come in
async function answer(talk, n) {
  const mine = ++job, out = [];
  await pause();
  if (mine !== job) return;
  x.slm_chat(put(talk));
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
    else if (d.talk && text) await answer(d.talk, d.n);
  } catch (e) { loading = null; postMessage({ error: String(e && e.message || e) }); }
};

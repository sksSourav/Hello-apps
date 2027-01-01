/* Hello Bar: the Home and Donate buttons and the online box, bottom right on every page of the Hello apps site.
 *
 * Donate shows an empty placeholder for now. To open donations, fill in both lines below:
 * QR is the address of the picture, for example "donate-qr.png" next to this file, and LINK is the payment page
 * behind it, for people who are on their phone and can't scan their own screen.
 *
 * The online box shows a simulated number that starts at 143 and drifts, plus the real number of open tabs counted by
 * hello-online.js. The line under it says so; keep that line for as long as part of the number is simulated.
 *
 * Use: <script src="hello-bar.js" defer></script>
 * It leaves room at the end of the page, so that it never hides the last lines. A page that fills the window and doesn't
 * scroll, like a map, adds data-no-room to the tag. Another script can put an extra button first with
 * helloBar.add(label, svgPath, onclick).
 */
(() => {
  "use strict";
  const QR = "";
  const LINK = "";
  const START = 143, LOW = 120, HIGH = 170;   // the simulated part

  if (window.helloBar) return;
  // In a window of Hello Space, which has its own bar and close button: no second one, and no second count of the same visitor.
  if (self !== top) { document.documentElement.classList.add("inside"); return; }
  const me = document.currentScript;
  const roomy = !(me && me.hasAttribute("data-no-room"));
  const HOME = new URL(".", (me && me.src) || location.href).href;
  const atHome = location.href.split(/[?#]/)[0].replace(/index\.html$/, "") === HOME;

  const host = document.createElement("div");
  host.id = "hello-bar";
  if (roomy) host.style.cssText = "display:block;height:136px";
  const root = host.attachShadow({ mode: "open" });
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; }
  button, a, dialog, .online { font:16px/1.4 Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; color:#ededed; }
  button, a { cursor:pointer; }
  button:focus-visible, a:focus-visible { outline:2px solid #3d8bff; outline-offset:2px; }
  .bar { position:fixed; z-index:2147482000; right:max(16px, env(safe-area-inset-right)); bottom:max(16px, env(safe-area-inset-bottom));
    display:flex; flex-direction:column; align-items:flex-end; gap:8px; }
  .buttons { display:flex; gap:8px; }
  .pill { display:flex; align-items:center; gap:8px; height:48px; padding:0 16px; border-radius:24px; background:#111; border:1px solid #2a2a2a;
    font-weight:700; text-decoration:none; box-shadow:0 6px 24px #000a; }
  .pill:hover { border-color:#3d8bff; }
  .pill svg { width:18px; height:18px; fill:#3d8bff; flex:none; }
  .online { padding:5px 12px 6px; border-radius:12px; background:#111; border:1px solid #2a2a2a; box-shadow:0 6px 24px #000a; text-align:right; }
  .online div { font-size:14px; line-height:1.3; font-variant-numeric:tabular-nums; }
  .online div::before { content:""; display:inline-block; width:8px; height:8px; margin-right:6px; border-radius:50%; background:#30a46c; }
  .online small { display:block; font-size:12px; line-height:1.3; color:#9a9a9a; }
  @media (max-width:560px) {   /* smaller on phones, where it covers more of the page */
    .bar, .buttons { gap:6px; }
    .pill { height:42px; padding:0 12px; gap:6px; font-size:14px; }
    .online { padding:3px 10px 4px; } .online div { font-size:13px; } .online small { font-size:11px; }
  }
  dialog { width:min(340px, calc(100vw - 32px)); max-height:calc(100dvh - 32px); overflow-y:auto; padding:20px; background:#000; border:1px solid #2a2a2a; border-radius:18px; text-align:center; }
  dialog::backdrop { background:#000b; }
  h2 { margin:0 0 4px; font-size:20px; }
  p { margin:0 0 16px; color:#9a9a9a; font-size:14px; }
  .qr { display:grid; place-items:center; width:220px; max-width:100%; aspect-ratio:1; margin:0 auto 16px; border-radius:12px; }
  .soon { border:2px dashed #4a4a4a; color:#9a9a9a; padding:20px; }
  img.qr { padding:12px; background:#fff; image-rendering:pixelated; }
  .row { display:flex; gap:8px; }
  .row > * { flex:1; min-height:44px; display:grid; place-items:center; border-radius:12px; border:1px solid #2a2a2a; background:#111; font-weight:700; text-decoration:none; }
  .pay { background:#3d8bff; border-color:#3d8bff; color:#000; }
</style>
<div class="bar">
  <div class="buttons">
    <a class="pill home" href="${HOME}">${icon("M12 3 2.500 11.200l1.300 1.500L5 11.700V21h5.500v-6h3v6H19v-9.300l1.200 1 1.300-1.500z")}<span>Home</span></a>
    <button class="pill donate" type="button" aria-haspopup="dialog">${icon("M12 21.4 10.6 20C5.400 15.400 2 12.300 2 8.500A5.500 5.500 0 0 1 7.500 3c1.700 0 3.400.8 4.500 2.100A6 6 0 0 1 16.500 3 5.500 5.500 0 0 1 22 8.500c0 3.800-3.400 6.900-8.600 11.500z")}<span>Donate</span></button>
  </div>
  <div class="online"><div><b>${START}</b> online</div><small>includes simulated visitors</small></div>
</div>
<dialog aria-labelledby="t"><h2 id="t">Support the Hello apps</h2><p></p><div class="row"><button class="close" type="button">Close</button></div></dialog>`;
  const $ = (s) => root.querySelector(s);

  // ---------- buttons ----------
  if (atHome) $(".home").onclick = (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  window.helloBar = {
    add(label, path, onclick) {
      const b = document.createElement("button");
      b.className = "pill"; b.type = "button"; b.title = label; b.setAttribute("aria-label", label); b.innerHTML = icon(path); b.onclick = onclick;
      $(".buttons").prepend(b);
    },
  };

  // ---------- donate ----------
  const box = $("dialog"), text = $("p");
  let qr;
  if (QR) {
    qr = document.createElement("img");
    qr.className = "qr"; qr.alt = "QR code for donations"; qr.src = new URL(QR, HOME).href;
    text.textContent = "The apps are free. If you like them, scan this code to donate.";
  } else {
    qr = document.createElement("div");
    qr.className = "qr soon"; qr.textContent = "The QR code will be here";
    text.textContent = "The apps are free. Donations aren't open yet.";
  }
  text.after(qr);
  if (LINK) {
    const a = document.createElement("a");
    a.className = "pay"; a.href = LINK; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = "Open payment page";
    $(".row").append(a);
  }
  $(".donate").onclick = () => box.showModal();
  $(".close").onclick = () => box.close();
  box.onclick = (e) => { if (e.target === box) box.close(); };   // a click beside the box
  box.addEventListener("keydown", (e) => e.stopPropagation());   // keep the page's own shortcuts out of it

  // ---------- online box ----------
  // The simulated part is kept for this tab, so that it goes on from where it was on the next page.
  const store = { get() { try { return +sessionStorage.getItem("hello.sim"); } catch { return 0; } }, set(v) { try { sessionStorage.setItem("hello.sim", v); } catch {} } };
  let sim = store.get(), real = 0;
  if (!(sim >= LOW && sim <= HIGH)) sim = START;
  const show = () => { $(".online b").textContent = sim + real; };
  const drift = () => {
    // 1 to 3 up or down, with a light pull back to the middle
    const up = Math.random() < 0.5 - (sim - START) / 80;
    sim = Math.min(HIGH, Math.max(LOW, sim + (up ? 1 : -1) * (1 + Math.floor(Math.random() * 3))));
    store.set(sim); show();
    setTimeout(drift, 3000 + Math.random() * 4000);
  };
  show();
  setTimeout(drift, 4000);
  import(HOME + "hello-online.js").then((m) => m.count((n) => { real = n; show(); })).catch(() => {});   // without it, only the simulated part

  document.body.append(host);
})();

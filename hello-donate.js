/* Hello Donate: a small Donate button with a pop-up for a QR code, on every page of the Hello apps site.
 *
 * For now the pop-up shows an empty placeholder. To open donations, fill in both lines below:
 * QR is the address of the picture, for example "donate-qr.png" next to this file, and LINK is the payment page
 * behind it, for people who are on their phone and can't scan their own screen.
 *
 * Use: <script src="hello-donate.js" defer></script>
 * It leaves room at the end of the page, so that the button never hides the last lines. A page that fills the window
 * and doesn't scroll, like a map, adds data-no-room to the tag.
 */
(() => {
  "use strict";
  const QR = "";
  const LINK = "";

  if (window.__helloDonate) return;
  window.__helloDonate = true;
  const roomy = !(document.currentScript && document.currentScript.hasAttribute("data-no-room"));
  const HOME = new URL(".", (document.currentScript && document.currentScript.src) || location.href).href;

  const host = document.createElement("div");
  host.id = "hello-donate";
  if (roomy) host.style.cssText = "display:block;height:84px";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; }
  button, a, dialog { font:16px/1.4 Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; color:#ededed; }
  button { cursor:pointer; }
  button:focus-visible, a:focus-visible { outline:2px solid #3d8bff; outline-offset:2px; }
  .open { position:fixed; z-index:2147482000; left:max(16px, env(safe-area-inset-left)); bottom:max(16px, env(safe-area-inset-bottom));
    display:flex; align-items:center; gap:8px; height:52px; padding:0 18px; border-radius:26px; background:#111; border:1px solid #2a2a2a; font-weight:700; box-shadow:0 6px 24px #000a; }
  .open svg { width:18px; height:18px; fill:#3d8bff; }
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
<button class="open" type="button" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5A5.5 5.5 0 0 1 7.5 3c1.7 0 3.4.8 4.5 2.1A6 6 0 0 1 16.5 3 5.5 5.5 0 0 1 22 8.5c0 3.8-3.4 6.9-8.6 11.500z"/></svg><span>Donate</span></button>
<dialog aria-labelledby="t"><h2 id="t">Support the Hello apps</h2><p></p><div class="row"><button class="close" type="button">Close</button></div></dialog>`;
  const $ = (s) => root.querySelector(s);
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
  $(".open").onclick = () => box.showModal();
  $(".close").onclick = () => box.close();
  box.onclick = (e) => { if (e.target === box) box.close(); };   // a click beside the box
  box.addEventListener("keydown", (e) => e.stopPropagation());   // keep the page's own shortcuts out of it
  document.body.append(host);
})();

/* Hello Download: the download block on every app's own page.
 *
 * Use: <div id="hello-download"></div> where it goes, and
 *      <script src="../hello-download.js" data-app="remote" defer></script>
 * On a page that fills the window, like the railway map, leave the div out and load it after hello-bar.js: it then adds
 * a Download button to the bar and opens as a pop-up.
 *
 * File names, sizes and checksums come from download/files.json. A new version is one edit there (and in
 * download/files/SHA256SUMS.txt); this script picks the files by their name.
 */
(() => {
  "use strict";
  const me = document.currentScript;
  const HOME = new URL(".", me.src).href;
  const PLATFORMS = [["android", "Android"], ["ios", "iPhone"], ["windows", "Windows"], ["mac", "macOS"], ["linux", "Linux"]];
  const DESKTOP = ["windows", "mac", "linux"];
  // on: the systems the app is made for (the others are not shown); apk: Android file prefix;
  // desk: [Windows/macOS file prefix, Linux package prefix]
  const APPS = {
    railways: { name: "Hello Railways", on: ["android", "ios"], apk: "Hello-Railways-", web: true },
    remote: { name: "Hello Remote", on: ["android", "ios"], apk: "Hello-Remote-" },
    swissmeter: { name: "Hello Swiss Meter", on: ["android", "ios"], apk: "Hello-Swiss-Meter-", iosName: "iPhone / iPad" },
    wifi: { name: "Hello WiFi", on: ["android", ...DESKTOP], apk: "Hello-WiFi-", desk: ["HelloWiFi-", "hello-wifi-"] },
    debloat: { name: "Hello Debloat", on: ["android", ...DESKTOP], apk: "Hello-Debloat-", desk: ["HelloDebloat-", "hello-debloat-"] },
    keyboard: { name: "Hello Keyboard", on: ["android"], apk: "Hello-Keyboard-" },
    message: { name: "Hello-Message", on: ["android", "ios", ...DESKTOP], apk: "Hello-Message-", iosName: "iPhone / iPad", web: true, desk: ["HelloMessage-", "hello-message-"], apkNote: "Its small AI (217 MB) downloads later, on Wi-Fi." },
    echo: { name: "Hello Echo Test", on: ["android", "ios", ...DESKTOP], apk: "Hello-Echo-Test-", desk: ["HelloEchoTest-", "hello-echo-"], iosName: "iPhone / iPad", web: true },
    tv: { name: "Hello TV", on: ["android"], androidName: "Android TV", apk: "Hello-TV-", apkNote: "Install it with a USB stick or adb." },
  };
  const app = APPS[me.dataset.app];
  const SYSTEMS = PLATFORMS.filter(([p]) => app.on.includes(p)).map(([p, n]) => [p, app[p + "Name"] || n]);

  const place = document.getElementById("hello-download");
  const host = place || document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const body = `<h2 id="h">Download ${esc(app.name)}</h2>
  <div class="chips" role="group" aria-label="System">${SYSTEMS.map(([p, n]) => `<button type="button" data-p="${p}" aria-pressed="false">${n}</button>`).join("")}</div>
  <div class="files" aria-live="polite"><p class="meta">Loading…</p></div>
  <p class="note"></p>
  <p class="foot">Free. Check a download against its SHA-256 (all in <a href="${HOME}download/files/SHA256SUMS.txt">SHA256SUMS.txt</a>). The apps are not signed by Apple,
  Microsoft or Google Play, so your system may warn you the first time.</p>`;
  root.innerHTML = `
<style>
  :host { all: initial; display:block; }
  * { box-sizing: border-box; }
  section, dialog { background:#111; border:1px solid #2a2a2a; border-radius:18px; padding:16px; color:#ededed; text-align:left;
    font:16px/1.45 Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; }
  dialog { width:min(560px, calc(100vw - 32px)); max-height:calc(100dvh - 32px); overflow-y:auto; }
  dialog::backdrop { background:#000b; }
  h2 { font-size:21px; margin:0 0 10px; }
  p { margin:10px 0 0; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px; }
  button { font:inherit; font-size:15px; color:#ededed; background:#1c1c1c; border:1px solid #2a2a2a; border-radius:999px; padding:8px 16px; cursor:pointer; }
  .chips button[aria-pressed="true"] { background:#3d8bff; border-color:#3d8bff; color:#000; font-weight:600; }
  :is(a, button, summary):focus-visible { outline:2px solid #3d8bff; outline-offset:2px; }
  .files { display:flex; flex-direction:column; gap:8px; }
  .files p { margin:0; }
  .file { display:flex; flex-wrap:wrap; align-items:center; gap:6px 10px; }
  a.dl { display:inline-block; background:#3d8bff; color:#000; text-decoration:none; border-radius:12px; padding:10px 16px; font-size:15px; font-weight:700; }
  a.dl.alt { background:#1c1c1c; border:1px solid #2a2a2a; color:#ededed; font-weight:400; }
  a { color:#3d8bff; }
  .meta, .note, .foot, summary { color:#9a9a9a; font-size:14px; }
  .note b { color:#ededed; }
  .foot { font-size:13px; }
  summary { font-size:13px; cursor:pointer; }
  code { font:12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; color:#9a9a9a; word-break:break-all; }
  .close { display:block; margin:16px 0 0 auto; }
</style>
${place ? `<section aria-labelledby="h">${body}</section>` : `<dialog aria-labelledby="h">${body}<button type="button" class="close">Close</button></dialog>`}`;
  const $ = (s) => root.querySelector(s);
  const mb = (n) => n < 1048576 ? Math.round(n / 1024) + " kB" : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
  let DATA = null;

  function guess() {
    const ua = navigator.userAgent || "", p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    if (/android/i.test(ua)) return "android";
    if (/iphone|ipad|ipod/i.test(ua) || (/mac/i.test(p) && navigator.maxTouchPoints > 1)) return "ios";
    if (/win/i.test(p) || /windows/i.test(ua)) return "windows";
    if (/mac/i.test(p) || /mac os/i.test(ua)) return "mac";
    if (/linux|x11|cros/i.test(p + ua)) return "linux";
    return "android";
  }
  const isArm = () => /arm|aarch64/i.test(navigator.userAgent) ||
    (navigator.userAgentData && navigator.userAgentData.architecture === "arm"); // only some browsers say so

  // "here": the file is in this site, under download/files/; all others are in the GitHub release
  const url = (f) => (DATA.files[f].here ? HOME + "download/files/" : "https://github.com/sksSourav/Hello-apps/releases/download/" + DATA.tag + "/") + encodeURIComponent(f);
  const pick = (prefix, re) => Object.keys(DATA.files).filter((f) => f.startsWith(prefix) && re.test(f));
  const version = (f, prefix) => f.slice(prefix.length).replace(/(\.apk|-(windows|macos|linux).*)$/, "");

  function fileRow(f, label, main) {
    const d = DATA.files[f];
    return `<div class="file"><a class="dl${main ? "" : " alt"}" href="${url(f)}">${esc(label)}</a>
      <span class="meta">${mb(d.size)}</span>
      <details><summary>SHA-256</summary><code>${esc(f)}<br>${esc(d.sha256)}</code></details></div>`;
  }

  function filesFor(app, plat) {
    const arm = isArm();
    if (plat === "android" && app.apk) {
      const f = pick(app.apk, /\.apk$/).sort().pop();
      return f ? { ver: version(f, app.apk), rows: [fileRow(f, "Download APK", true)] } : null;
    }
    if (!app.desk || !DESKTOP.includes(plat)) return null;
    const [W, L] = app.desk;
    let rows = [], any = null;
    const add = (re, prefix, label, main) => { const f = pick(prefix, re)[0]; if (f) { any = any || [f, prefix]; rows.push(fileRow(f, label, main)); } };
    if (plat === "mac") add(/macos-universal\.dmg$/, W, "Download for Mac (.dmg)", true);
    if (plat === "windows") {
      const a = arm ? ["arm64", "x64"] : ["x64", "arm64"];
      add(new RegExp("windows-" + a[0] + "\\.msi$"), W, "Windows installer (" + a[0] + ")", true);
      add(new RegExp("windows-" + a[1] + "\\.msi$"), W, "Windows installer (" + a[1] + ")", false);
      add(new RegExp("windows-" + a[0] + "\\.zip$"), W, "Portable .zip (" + a[0] + ")", false);
    }
    if (plat === "linux") {
      const a = arm ? ["arm64", "x64"] : ["x64", "arm64"];
      for (const x of a) {
        add(new RegExp("linux-" + x + "\\.deb$"), L, "Debian / Ubuntu .deb (" + x + ")", x === a[0]);
        add(new RegExp("linux-" + x + "\\.rpm$"), L, "Fedora / openSUSE .rpm (" + x + ")", false);
        add(new RegExp("linux-" + x + "\\.tar\\.gz$"), W, "Any Linux .tar.gz (" + x + ")", false);
      }
    }
    return any ? { ver: version(any[0], any[1]), rows } : null;
  }

  const NOTES = {
    android: "<b>Installing an APK:</b> open the downloaded file and allow your browser or file manager to install apps when Android asks (Settings › Install unknown apps). Updates install over the old version.",
    ios: "<b>Not available to download yet.</b> The app is built, but Apple only lets people install apps from the App Store or TestFlight, which needs a paid Apple developer account.",
    windows: "<b>Windows 10 / 11:</b> run the .msi. If SmartScreen warns, choose More info › Run anyway. The .zip runs without installing.",
    mac: "<b>macOS 13 or later</b> (Apple silicon and Intel): open the .dmg and drag the app to Applications. The first time, right-click the app and choose Open.",
    linux: "<b>Linux:</b> <code>sudo apt install ./hello-….deb</code> or <code>sudo dnf install ./hello-….rpm</code>, or unpack the .tar.gz and run the program. x64 is most PCs; arm64 is for ARM boards and laptops."
  };

  function render(plat) {
    root.querySelectorAll(".chips button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.p === plat));
    const r = plat === "ios" ? null : filesFor(app, plat);
    let html, note = "";
    if (r) {
      html = `<p class="meta">Version ${esc(r.ver)}${plat === "android" && app.apkNote ? ". " + esc(app.apkNote) : ""}</p>` + r.rows.join("");
      note = NOTES[plat];
    } else if (plat === "ios") {
      html = `<p>${NOTES.ios}${app.web ? " Until then, use it in your browser on this page." : ""}</p>`;
    } else {
      html = "<p>No file for this system yet.</p>";
    }
    $(".files").innerHTML = html;
    $(".note").innerHTML = note; $(".note").hidden = !note;
  }

  let plat = guess();
  if (!app.on.includes(plat)) plat = app.on[0];
  $(".chips").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && DATA) render(plat = b.dataset.p); });
  let asked = false;
  function load() {
    if (asked) return;
    asked = true;
    fetch(HOME + "download/files.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => { DATA = d; render(plat); }).catch(() => {
      asked = false;
      $(".files").innerHTML = '<p>Could not load the file list. <a href="https://github.com/sksSourav/Hello-apps/releases">Open the downloads on GitHub</a></p>';
    });
  }
  if (place) load();
  else {
    const box = $("dialog");
    $(".close").onclick = () => box.close();
    box.onclick = (e) => { if (e.target === box) box.close(); };
    box.addEventListener("keydown", (e) => e.stopPropagation());   // keep the page's own shortcuts out of it
    document.body.append(host);
    window.helloBar.add("Download the app", "M11 3h2v9.200l3.300-3.300 1.400 1.400L12 16l-5.700-5.700 1.400-1.400L11 12.200zM5 18h14v2H5z", () => { load(); box.showModal(); });
  }
})();

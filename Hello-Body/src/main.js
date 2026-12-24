/* Hello Body: a 3D body to turn, move, zoom, cut open and take apart.
   Each layer is one mesh. Every vertex knows the number of its part, and a small texture says for each part
   where it sits, its colour, and whether it is shown. So 2,000 parts cost only a few draw calls. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fact } from './facts.js';

const $ = s => document.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const LAYERS = { skin: ['Skin', 0xd9a07c], muscles: ['Muscles', 0xb2453c], joints: ['Joints and ligaments', 0xb9b48f], bones: ['Bones', 0xe9dfc4], brain: ['Brain, eyes, ears', 0xdcaa92], nerves: ['Nerves', 0xf0c95a], heart: ['Heart', 0xc8323a], arteries: ['Arteries', 0xe5342f], veins: ['Veins', 0x3f74d8], lungs: ['Lungs and airways', 0xe59aa0], digestion: ['Digestion', 0xd98a4e], glands: ['Kidneys, glands, reproduction', 0x9c6bc9], lymph: ['Lymph and spleen', 0x7fae52] };
const NAMES = Object.keys(LAYERS), OFF = 0, GLASS = 1, SOLID = 2;
const PRESETS = {
  Inside: { skin: GLASS, bones: SOLID, heart: SOLID, arteries: SOLID, veins: SOLID, lungs: SOLID, digestion: SOLID, glands: SOLID, brain: SOLID },
  Skin: { skin: SOLID, brain: SOLID }, Muscles: { muscles: SOLID, bones: SOLID, brain: SOLID }, Bones: { bones: SOLID },
  Organs: { skin: GLASS, bones: GLASS, heart: SOLID, lungs: SOLID, digestion: SOLID, glands: SOLID, lymph: SOLID }, Blood: { skin: GLASS, heart: SOLID, arteries: SOLID, veins: SOLID },
  Nerves: { skin: GLASS, brain: SOLID, nerves: SOLID }, Brain: { skin: GLASS, bones: GLASS, brain: SOLID },
};
/* the clear, inner layers are drawn before the outer ones */
const ORDER = ['brain', 'heart', 'glands', 'digestion', 'lymph', 'arteries', 'veins', 'nerves', 'lungs', 'bones', 'joints', 'muscles', 'skin'];

/* ---- scene ---- */
const canvas = $('#view');
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { $('#load').textContent = 'This browser can’t show 3D. Please try another one, or turn on WebGL.'; throw new Error('no WebGL'); }
renderer.setClearColor(0x000000); renderer.autoClear = false;
const scene = new THREE.Scene(), pickScene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.01, 30), controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 0.04, maxDistance: 9, zoomToCursor: true, screenSpacePanning: true, rotateSpeed: 0.9, zoomSpeed: 1.4 });
controls.listenToKeyEvents(canvas); controls.keyPanSpeed = 20;

const shared = { cut: { value: new THREE.Vector4(0, 0, 0, 9) }, spread: { value: 0 } };
const TW = 128, HEAD = `
  uniform sampler2D parts; uniform vec4 cut; uniform float spread; uniform vec3 lo; uniform float size;
  in uvec4 data; `, MOVE = `
  ivec2 at = ivec2(int(data.w) % 64 * 2, int(data.w) / 64); vec4 place = texelFetch(parts, at, 0), look = texelFetch(parts, at + ivec2(1, 0), 0);
  vec3 p = vec3(data.xyz) / 65535.0 * size + lo + place.xyz * spread;
  vec4 world = vec4(p, 1.0);
  gl_Position = place.w < 0.5 ? vec4(0.0, 0.0, 9.0, 1.0) : projectionMatrix * viewMatrix * world; `;
const vertexShader = `${HEAD} in vec3 nrm; out vec3 n, v, col; out float side, hot;
  void main() { ${MOVE} n = mat3(viewMatrix) * nrm; v = (viewMatrix * world).xyz; side = dot(p, cut.xyz) - cut.w; col = look.rgb; hot = look.a; }`;
const fragmentShader = `uniform float glass; uniform vec4 cut; in vec3 n, v, col; in float side, hot; out vec4 colour;
  void main() { if (side > 0.0) discard; vec3 N = normalize(n), V = normalize(-v); float face = dot(N, V); vec3 c = mix(col, vec3(0.16, 0.5, 1.0), hot * 0.75);
    if (!gl_FrontFacing) { colour = vec4(pow(c * 0.62, vec3(1.0 / 2.2)), 1.0); if (glass > 0.0) discard; return; }
    N = face < 0.0 ? -N : N; vec3 key = normalize(vec3(0.45, 0.65, 0.75)); float d = max(dot(N, key), 0.0), f = max(dot(N, V), 0.0);
    vec3 light = vec3(0.13, 0.14, 0.18) + vec3(0.28) * (N.y * 0.5 + 0.5) + vec3(0.78, 0.75, 0.70) * d + vec3(0.22) * f;
    float shine = pow(max(dot(N, normalize(key + V)), 0.0), 38.0) * 0.16, rim = pow(1.0 - f, 3.0);
    vec3 o = c * light + shine + hot * vec3(0.02, 0.08, 0.2); float a = 1.0;
    if (glass > 0.0) { a = clamp(0.05 + rim * 0.75, 0.0, 0.8) + hot * 0.4; o = c * 0.8 + 0.12; }
    colour = vec4(pow(o, vec3(1.0 / 2.2)), a); }`;
const pickVertex = `${HEAD} flat out uint id; out float side; void main() { ${MOVE} side = dot(p, cut.xyz) - cut.w; id = data.w + 1u; }`;
const pickFragment = 'flat in uint id; in float side; out vec4 colour; void main() { if (side > 0.0) discard; colour = vec4(float(id & 255u) / 255.0, float(id >> 8) / 255.0, 0.0, 1.0); }';

/* ---- loading ---- */
let body = null, who = 'man', info = null, token = 0, dirty = true; const cache = {};
const bytes = async file => { if (window.BODY_FILES) { const s = atob(window.BODY_FILES[file]), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b; } const r = await fetch('model/' + file); if (!r.ok) throw new Error(file + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
function makeBody(name) {
  const M = info[name], n = M.parts.length, tex = new Float32Array(TW * Math.ceil(n / 64) * 4), parts = M.parts.map(([nm, side, l, ...b], i) => {
    const f = fact(nm, NAMES[l]), box = new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5])), c = box.getCenter(new THREE.Vector3()), o = i * 8, away = l === 0 ? [0, 0, 0] : [c.x * 1.6, (c.y - 0.95) * 0.55, c.z * 2.4], col = new THREE.Color(LAYERS[NAMES[l]][1]), t = (i * 0.618) % 1;
    tex.set(away, o); tex[o + 3] = 1; const La = NAMES[l]; if (!['skin', 'arteries', 'veins', 'nerves'].includes(La)) col.offsetHSL((t - 0.5) * (['brain', 'digestion', 'glands'].includes(La) ? 0.06 : 0.02), 0, (t - 0.5) * 0.09); if (La === 'brain' && /optic|lacrimal/i.test(nm)) col.set(0xf0c95a); if (/^hair|eyebrow|eyelash/i.test(nm)) col.set(0x2c1d14); if (/sclera|tooth|teeth|molar|incisor|canine|segment of eyeball/i.test(nm)) col.set(0xf2efe6); if (/^iris/i.test(nm)) col.set(0x4d6b3f); if (La === 'muscles' && /tendon|linea alba|ligament|membrane|iliotibial|raphe|aponeurosis|tarsus|retinac/i.test(nm)) col.set(0xd8c7ae); if (/gingiva|^lip$|tongue/i.test(nm)) col.set(0xc46a64); if (/gallbladder|bile|biliary|cystic duct|hepatic duct/i.test(nm)) col.set(0x5f8f3e); if (/liver/i.test(nm)) col.offsetHSL(-0.03, -0.05, -0.17); if (/^spleen/i.test(nm)) col.set(0x8a3047); if (/cartilage|intervertebral dis/i.test(nm)) col.set(0xa9c3cf);
    tex.set([col.r, col.g, col.b, 0], o + 4); return { i, name: nm, side, layer: NAMES[l], plain: f.plain, text: f.text, box, hidden: false, away: new THREE.Vector3(...away), low: (nm + ' ' + f.plain + (side === 'l' ? ' left' : side === 'r' ? ' right' : '')).toLowerCase() }; });
  const map = new THREE.DataTexture(tex, TW, tex.length / TW / 4, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
  return { name, M, parts, tex, map, layers: {}, wait: {} };
}
function loadLayer(b, layer) {
  return b.wait[layer] ??= (async () => {
    const L = b.M.layers.find(x => x.name === layer); if (!L) { b.layers[layer] = null; return; } const raw = await bytes(`${b.name}-${layer}.bin`); await MeshoptDecoder.ready; const [a1, a2, a3] = L.bytes, dec = (n, s, from, len, mode) => { const o = new Uint8Array(n * s); MeshoptDecoder.decodeGltfBuffer(o, n, s, raw.subarray(from, from + len), mode); return o.buffer; };
    const geo = new THREE.BufferGeometry(); const pos = new THREE.BufferAttribute(new Uint16Array(dec(L.vertices, 8, 0, a1, 'ATTRIBUTES')), 4); pos.gpuType = THREE.IntType; geo.setAttribute('data', pos); geo.setAttribute('nrm', new THREE.BufferAttribute(new Int8Array(dec(L.vertices, 4, a1, a2, 'ATTRIBUTES')), 4, true)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(dec(L.indices, 4, a1 + a2, a3, 'TRIANGLES')), 1));
    const u = { parts: { value: b.map }, lo: { value: new THREE.Vector3(...info.lo) }, size: { value: info.size }, glass: { value: 0 }, ...shared }, mat = (o, v = vertexShader, f = fragmentShader) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, ...o }), add = (s, m) => { const x = new THREE.Mesh(geo, m); x.frustumCulled = false; x.visible = false; s.add(x); return x; };
    b.layers[layer] = { u, solid: add(scene, mat({})), pre: add(scene, mat({ colorWrite: false, side: THREE.FrontSide })), glass: add(scene, mat({ transparent: true, depthFunc: THREE.LessEqualDepth, side: THREE.FrontSide })), pick: add(pickScene, mat({}, pickVertex, pickFragment)) };
    const k = 10 + ORDER.indexOf(layer) * 2; b.layers[layer].pre.renderOrder = k; b.layers[layer].glass.renderOrder = k + 1; b.layers[layer].pre.material.transparent = true; show();
  })().catch(e => { delete b.wait[layer]; throw e; });
}
const mode = Object.fromEntries(NAMES.map(n => [n, OFF])); let preset = 'Inside';
function show() {
  for (const [n, b] of Object.entries(cache)) for (const [l, L] of Object.entries(b.layers)) { if (!L) continue; const m = n === who ? mode[l] : OFF; L.u.glass.value = m === GLASS ? 1 : 0; L.solid.visible = m === SOLID; L.pre.visible = L.glass.visible = m === GLASS; L.pick.visible = m === SOLID; }
  dirty = true;
}
async function load() {
  const my = ++token, want = NAMES.filter(n => mode[n]), note = $('#load'), todo = want.filter(l => !(l in body.layers)); let left = todo.length; show(); if (!left) { note.hidden = true; return; }
  const say = () => { note.textContent = `Loading the body, ${left} ${left === 1 ? 'layer' : 'layers'} to go…`; }; note.hidden = false; say();
  try { await Promise.all(todo.map(async l => { await loadLayer(body, l); left--; if (my === token) say(); })); if (my === token) note.hidden = true; } catch { if (my === token) { note.innerHTML = 'Part of the body could not be loaded. <button type="button">Try again</button>'; note.querySelector('button').onclick = load; } }
}

/* ---- camera ---- */
let fly = null;
const homeDist = () => { const w = camera.aspect, h = who === 'man' ? 1.72 : 1.62, t = Math.tan(camera.fov * Math.PI / 360); return Math.max(h * 0.57 / t, 0.38 / (t * w)); };
const goTo = (target, dir, dist, quick) => { const p = target.clone().addScaledVector(dir.clone().normalize(), dist); if (quick || matchMedia('(prefers-reduced-motion: reduce)').matches) { controls.target.copy(target); camera.position.copy(p); fly = null; dirty = true; } else fly = { t: 0, a: controls.target.clone(), b: target, pa: camera.position.clone().sub(controls.target), pb: p.sub(target) }; };
const middle = () => new THREE.Vector3(0, who === 'man' ? 0.83 : 0.78, 0);
const view = (x, y, z, quick) => goTo(middle(), new THREE.Vector3(x, y, z), homeDist(), quick);
const centre = p => p.box.getCenter(new THREE.Vector3()).addScaledVector(p.away, shared.spread.value);
const zoomTo = p => { const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), r = Math.max(0.012, p.box.getSize(new THREE.Vector3()).length() / 2); const d = clamp(r / Math.sin(camera.fov * Math.PI / 360) * (camera.aspect < 1 ? 1.6 / camera.aspect ** 0.5 : 1.6), 0.12, 8); /* on a phone the card covers the lower part, so the part goes a little higher */ goTo(centre(p).addScaledVector(up, camera.aspect < 1 ? -d * 0.11 : 0), camera.position.clone().sub(controls.target), d); };
const zoomBy = k => goTo(controls.target.clone(), camera.position.clone().sub(controls.target), clamp(camera.position.distanceTo(controls.target) * k, 0.05, 8.5));
function resize() { const r = $('#stage').getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; }
let last = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (fly) { fly.t = Math.min(1, fly.t + dt / 0.7); const e = fly.t * fly.t * (3 - 2 * fly.t), la = fly.pa.length(), lb = fly.pb.length(); controls.target.lerpVectors(fly.a, fly.b, e); const a = new THREE.Spherical().setFromVector3(fly.pa), b = new THREE.Spherical().setFromVector3(fly.pb); let d = b.theta - a.theta; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; camera.position.setFromSpherical(new THREE.Spherical(la * (lb / la) ** e, clamp(a.phi + (b.phi - a.phi) * e, 0.001, 3.14), a.theta + d * e)).add(controls.target); if (fly.t === 1) fly = null; dirty = true; }
  if (spin && !fly) { const o = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.45); camera.position.copy(controls.target).add(o); dirty = true; }
  if (controls.update()) dirty = true; if (!dirty) return; dirty = false;
  const d = camera.position.distanceTo(controls.target); camera.near = Math.max(0.002, d * 0.03); camera.far = d + 6; camera.updateProjectionMatrix(); renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera);
}

/* ---- touching a part ---- */
const PX = 13, target = new THREE.WebGLRenderTarget(PX, PX), pixels = new Uint8Array(PX * PX * 4);
function pickAt(x, y) {
  if (!body) return null; const r = canvas.getBoundingClientRect(); camera.setViewOffset(r.width, r.height, x - r.left - PX / 2, y - r.top - PX / 2, PX, PX); renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(pickScene, camera); renderer.readRenderTargetPixels(target, 0, 0, PX, PX, pixels); renderer.setRenderTarget(null); renderer.setClearColor(0, 1); camera.clearViewOffset(); dirty = true;
  let best = null, bd = 99; for (let i = 0; i < PX * PX; i++) { const id = pixels[i * 4] + pixels[i * 4 + 1] * 256; if (!id) continue; const d = Math.hypot(i % PX - 6, Math.floor(i / PX) - 6); if (d < bd) { bd = d; best = id - 1; } } return best == null ? null : body.parts[best];
}
let chosen = null, solo = false; const put = () => { body.map.needsUpdate = true; dirty = true; };
const sideWord = p => p.side === 'l' ? 'left' : p.side === 'r' ? 'right' : '';
function hiddenNote() { const n = body.parts.filter(p => p.hidden).length; $('#back').hidden = !n && !solo; $('#back').textContent = solo ? 'Show everything again' : `Show ${n} hidden ${n === 1 ? 'part' : 'parts'}`; }
function choose(p, zoom) {
  if (chosen) body.tex[chosen.i * 8 + 7] = 0; chosen = p; const c = $('#card'); if (!p) { c.hidden = true; put(); return; }
  body.tex[p.i * 8 + 7] = 1; put(); c.hidden = false; $('#name').textContent = p.plain || p.name; const s = sideWord(p); $('#latin').textContent = [p.plain && p.plain.toLowerCase() !== p.name.toLowerCase() ? p.name : '', s && `${s} side`, LAYERS[p.layer][0]].filter(Boolean).join(' · '); $('#text').textContent = p.text; if (zoom) zoomTo(p);
}
function apply() { body.parts.forEach(p => { body.tex[p.i * 8 + 3] = p.hidden || solo && p !== chosen && p.layer !== 'skin' ? 0 : 1; }); put(); hiddenNote(); }
let press = null, lastTap = 0; canvas.addEventListener('pointerdown', e => { fly = null; press = press ? { many: true } : { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (spin) setSpin(false); });
canvas.addEventListener('pointerup', e => { const p = press; press = null; if (!p || p.many || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8 || e.timeStamp - p.t > 600) return; const hit = pickAt(e.clientX, e.clientY), twice = e.timeStamp - lastTap < 350; lastTap = e.timeStamp; if (solo && !hit) return; if (hit !== chosen || !twice) { if (solo && hit !== chosen) return; choose(hit); } if (hit && twice) zoomTo(hit); });
canvas.addEventListener('pointercancel', () => { press = null; }); canvas.addEventListener('wheel', () => { fly = null; }, { passive: true });
canvas.addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') zoomBy(0.8); else if (e.key === '-') zoomBy(1.25); else if (e.key === 'Escape') choose(null); });

/* ---- buttons ---- */
let spin = false; function setSpin(on) { spin = on; $('#spin').setAttribute('aria-pressed', on); }
function drawPresets() { $('#presets').innerHTML = Object.keys(PRESETS).map(n => `<button type="button" data-p="${n}" aria-pressed="${n === preset}">${n}</button>`).join(''); }
function drawLayers() { $('#layers').innerHTML = NAMES.filter(n => body.M.layers.some(x => x.name === n)).map(n => `<div class="row" role="group" aria-label="${LAYERS[n][0]}"><i style="background:#${LAYERS[n][1].toString(16).padStart(6, '0')}"></i><span>${LAYERS[n][0]}</span>${['Off', 'Glass', 'Solid'].map((t, m) => `<button type="button" data-l="${n}" data-m="${m}" aria-pressed="${mode[n] === m}">${t}</button>`).join('')}</div>`).join(''); }
function setPreset(n) { preset = n; NAMES.forEach(l => { mode[l] = PRESETS[n][l] || OFF; }); if (chosen && mode[chosen.layer] !== SOLID) { solo = false; choose(null); apply(); } drawPresets(); drawLayers(); return load(); }
$('#presets').onclick = e => { const n = e.target.dataset?.p; if (n) { setPreset(n); if (n === 'Brain') goTo(new THREE.Vector3(0, who === 'man' ? 1.6 : 1.515, 0), camera.position.clone().sub(controls.target), camera.aspect < 0.8 ? 1.05 : 0.75); else if (camera.position.distanceTo(controls.target) < 1.3) view(...camera.position.clone().sub(controls.target).toArray()); } };
$('#layers').onclick = e => { const d = e.target.dataset; if (d?.l) { mode[d.l] = +d.m; preset = ''; drawPresets(); drawLayers(); $(`#layers [data-l="${d.l}"][data-m="${d.m}"]`).focus(); load(); } };
$('#in').onclick = () => zoomBy(0.7); $('#out').onclick = () => zoomBy(1.43); $('#spin').onclick = () => setSpin(!spin);
$('#reset').onclick = () => { solo = false; body.parts.forEach(p => { p.hidden = false; }); choose(null); apply(); $('#cut').value = 0; $('#spread').value = 0; slice(); setSpin(false); view(0, 0, 1); };
document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => view(...b.dataset.view.split(',').map(Number)); });
const sheet = $('#sheet'); const openSheet = on => { sheet.hidden = !on; $('#more').setAttribute('aria-expanded', on); }; $('#more').onclick = () => openSheet(sheet.hidden); $('#shut').onclick = () => { openSheet(false); $('#more').focus(); };
function slice() { const k = +$('#cut').value / 100, how = $('#how').value, c = { front: [0, 0, 1, 0.16, -0.16], side: [1, 0, 0, 0.34, -0.34], top: [0, 1, 0, 1.75, 0] }[how]; if (k) shared.cut.value.set(c[0], c[1], c[2], c[3] + (c[4] - c[3]) * k); else shared.cut.value.set(0, 0, 0, 9); shared.spread.value = +$('#spread').value / 100; dirty = true; }
$('#cut').oninput = $('#spread').oninput = $('#how').onchange = slice;
$('#close').onclick = () => { if (solo) { solo = false; apply(); } choose(null); }; $('#zoom').onclick = () => chosen && zoomTo(chosen); $('#hide').onclick = () => { const p = chosen; if (!p) return; p.hidden = true; solo = false; choose(null); apply(); }; $('#only').onclick = () => { if (!chosen) return; solo = !solo; apply(); if (solo) zoomTo(chosen); };
$('#back').onclick = () => { solo = false; body.parts.forEach(p => { p.hidden = false; }); apply(); };
/* search */
const q = $('#q'), found = $('#found'); let hits = [];
q.oninput = () => { const w = q.value.toLowerCase().split(/\s+/).filter(Boolean); hits = !w.length ? [] : body.parts.filter(p => w.every(x => p.low.includes(x))).sort((a, b) => (b.plain.toLowerCase().startsWith(w[0]) || b.name.toLowerCase().startsWith(w[0])) - (a.plain.toLowerCase().startsWith(w[0]) || a.name.toLowerCase().startsWith(w[0])) || a.name.length - b.name.length).slice(0, 30); found.hidden = !w.length; found.innerHTML = hits.map((p, i) => `<button type="button" data-i="${i}"><b></b><span></span></button>`).join('') || '<p>Nothing found. Try an English word, for example “knee” or “heart”.</p>'; found.querySelectorAll('button').forEach((b, i) => { const p = hits[i]; b.firstChild.textContent = p.plain || p.name; b.lastChild.textContent = [p.plain && p.name, sideWord(p)].filter(Boolean).join(', '); }); };
found.onclick = async e => { const p = hits[e.target.closest('button')?.dataset.i]; if (!p) return; q.value = ''; found.hidden = true; q.blur(); p.hidden = false; solo = false; if (mode[p.layer] !== SOLID) { mode[p.layer] = SOLID; preset = ''; drawPresets(); drawLayers(); } if (p.layer !== 'skin' && mode.skin === SOLID) mode.skin = GLASS; if (!['skin', 'muscles'].includes(p.layer) && mode.muscles === SOLID) mode.muscles = GLASS; drawLayers(); apply(); choose(p, true); await load(); };
/* man and woman */
async function setWho(w) { who = w; choose(null); solo = false; document.querySelectorAll('[data-who]').forEach(b => b.setAttribute('aria-pressed', b.dataset.who === w)); body = cache[w] ??= makeBody(w); q.value = ''; found.hidden = true; $('#count').textContent = w === 'man' ? `This body has ${body.parts.length.toLocaleString('en')} parts with a name.` : `This body has ${body.parts.length} larger parts, because the open model of the woman is less detailed.`; apply(); await setPreset(preset || 'Inside'); }
document.querySelectorAll('[data-who]').forEach(b => { b.onclick = () => { if (b.dataset.who === who) return; if (chosen) { body.tex[chosen.i * 8 + 7] = 0; body.map.needsUpdate = true; chosen = null; } setWho(b.dataset.who); view(...camera.position.clone().sub(controls.target).toArray()); }; });

(async () => {
  try { info = JSON.parse(new TextDecoder().decode(await bytes('bodies.json'))); } catch { $('#load').innerHTML = 'The body could not be loaded. Check your connection and <button type="button" onclick="location.reload()">try again</button>'; return; }
  body = cache.man = makeBody('man'); resize(); new ResizeObserver(resize).observe($('#stage')); view(0.35, 0.05, 1, true); requestAnimationFrame(frame); await setWho('man');
})();
window.helloBody = { get body() { return body; }, camera, controls, pickAt, mode, choose, zoomTo, get chosen() { return chosen; }, screen: v => { const p = v.clone().project(camera), r = canvas.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; }, centre };

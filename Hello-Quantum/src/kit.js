/* The stage that every experiment stands on: scene, glowing dots, labels, buttons and small charts. */
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
export const C = { blue: 0x4d9aff, gold: 0xffc04d, green: 0x4fe0a0, red: 0xff6b6b, violet: 0xb58cff, white: 0xf2f4f8, grey: 0x5b6475, dark: 0x20242e, metal: 0x8b94a6 };
export const pct = (x, d = 1) => (x * 100).toFixed(d) + '%';
/* the colour of light, 380 to 750 nm; outside that range a grey violet or a dark red, because eyes can't see it */
export function lightColour(nm) { let r = 0, g = 0, b = 0; if (nm < 380) return new THREE.Color(0.5, 0.4, 0.75); if (nm > 750) return new THREE.Color(0.45, 0.12, 0.1); if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1; const k = nm < 420 ? 0.45 + 0.55 * (nm - 380) / 40 : nm > 700 ? 0.45 + 0.55 * (750 - nm) / 50 : 1; return new THREE.Color(r * k, g * k, b * k); }
/* pick a place from a list of chances */
export function sampler(p) { const c = new Float64Array(p.length); let s = 0; p.forEach((x, i) => { s += x; c[i] = s; }); return () => { const u = Math.random() * s; let a = 0, b = c.length - 1; while (a < b) { const m = a + b >> 1; if (c[m] < u) a = m + 1; else b = m; } return a; }; }

/* one number for all dots: main.js sets it when the size of the stage changes */
export const dotScale = { value: 500 };
const dotMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { scale: dotScale }, vertexShader: 'attribute float size; attribute vec3 col; uniform float scale; varying vec3 c; void main(){ c = col; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = size <= 0.0 ? 0.0 : max(1.6, size * scale / -m.z); }', fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float a = exp(-d * d * 4.0) - 0.018; gl_FragColor = vec4(c * a * 1.35 + vec3(smoothstep(0.35, 0.0, d)) * 0.4, a); }' });
/* a fixed number of glowing dots. set() moves one, add() uses the oldest free place */
export class Dots extends THREE.Points {
  constructor(n) { const g = new THREE.BufferGeometry(); super(g, dotMaterial()); this.n = n; this.at = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.s = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1)); this.frustumCulled = false; this.tmp = new THREE.Color(); this.renderOrder = 5; }
  set(i, x, y, z, colour, size) { this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; const c = colour?.isColor ? colour : this.tmp.set(colour ?? C.white); this.c[i * 3] = c.r; this.c[i * 3 + 1] = c.g; this.c[i * 3 + 2] = c.b; this.s[i] = size; this.touch(); }
  add(x, y, z, colour, size) { this.set(this.at, x, y, z, colour, size); this.at = (this.at + 1) % this.n; }
  touch() { for (const k of ['position', 'col', 'size']) this.geometry.attributes[k].needsUpdate = true; }
  clear() { this.s.fill(0); this.at = 0; this.touch(); }
}
/* dots that travel along a path and then call end() */
export class Flow {
  constructor(u, n = 160) { this.dots = u.add(new Dots(n)); this.list = []; this.free = [...Array(n).keys()]; }
  send(path, { speed = 5, colour = C.gold, size = 0.3, end, hold = 0 } = {}) { const i = this.free.pop(); if (i === undefined) return null; const len = path.slice(1).map((b, k) => Math.hypot(b[0] - path[k][0], b[1] - path[k][1], b[2] - path[k][2])), p = { i, path, len, all: len.reduce((a, b) => a + b, 0), d: 0, speed, colour, size, end, hold }; this.list.push(p); return p; }
  step(dt) { this.list = this.list.filter(p => { p.d += p.speed * dt; if (p.d >= p.all + p.hold * p.speed) { this.dots.set(p.i, 0, 0, 0, 0, 0); this.free.push(p.i); p.end?.(); return false; } let d = Math.min(p.d, p.all), k = 0; while (k < p.len.length - 1 && d > p.len[k]) d -= p.len[k++]; const f = p.len[k] ? d / p.len[k] : 1, a = p.path[k], b = p.path[k + 1]; this.dots.set(p.i, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, p.colour, p.size); return true; }); }
  clear() { this.list.forEach(p => { this.dots.set(p.i, 0, 0, 0, 0, 0); this.free.push(p.i); }); this.list = []; }
}

/* one running experiment */
export class Stage {
  constructor(panel) { this.scene = new THREE.Scene(); this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x20242e, 1.5)); const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(-4, 8, 6); this.scene.add(l); this.v = {}; this.panel = panel; this.charts = []; this.rate = 0; this.timers = []; panel.controls.innerHTML = panel.read.innerHTML = panel.charts.innerHTML = ''; }
  add(o, x, y, z) { if (x !== undefined) o.position.set(x, y, z); this.scene.add(o); return o; }
  mat(colour, o = {}) { return new THREE.MeshStandardMaterial({ color: colour, roughness: 0.45, metalness: 0.25, transparent: (o.opacity ?? 1) < 1, depthWrite: (o.opacity ?? 1) > 0.6, side: THREE.DoubleSide, ...o }); }
  box(w, h, d, colour, x, y, z, o) { return this.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(colour, o)), x, y, z); }
  ball(r, colour, x, y, z, o) { return this.add(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), this.mat(colour, o)), x, y, z); }
  tube(r, len, colour, x, y, z, axis = 'x', o) { const m = this.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 28, 1, o?.open ?? false), this.mat(colour, { ...o, open: undefined })), x, y, z); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; return m; }
  ring(r, w, colour, x, y, z, axis = 'x', o) { const m = this.add(new THREE.Mesh(new THREE.TorusGeometry(r, w, 12, 48), this.mat(colour, o)), x, y, z); if (axis === 'x') m.rotation.y = Math.PI / 2; if (axis === 'y') m.rotation.x = Math.PI / 2; return m; }
  glow(colour, size, x, y, z) { const d = this.add(new Dots(1)); d.set(0, x, y, z, colour, size); return d; }
  line(pts, colour, opacity = 1) { return this.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => p.isVector3 ? p : V(...p))), new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity }))); }
  beam(a, b, colour, r = 0.02, opacity = 0.35) { const A = V(...a), B = V(...b), m = this.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false }))); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); return m; }
  arrow(colour, len = 1, r = 0.045) { const g = new THREE.Group(), m = this.mat(colour, { emissive: colour, emissiveIntensity: 0.35 }), a = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len * 0.78, 14), m), b = new THREE.Mesh(new THREE.ConeGeometry(r * 2.8, len * 0.22, 18), m); a.position.y = len * 0.39; b.position.y = len * 0.89; g.add(a, b); this.add(g); g.point = d => { g.quaternion.setFromUnitVectors(V(0, 1, 0), V(...d).normalize()); }; return g; }
  label(t, x, y, z, size = 0.34, colour = '#c3cad8') { const c = document.createElement('canvas'), g = c.getContext('2d'), f = '600 44px Inter, system-ui, sans-serif'; g.font = f; c.width = Math.ceil(g.measureText(t).width) + 20; c.height = 60; g.font = f; g.fillStyle = colour; g.textBaseline = 'middle'; g.fillText(t, 10, 32); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const s = this.add(new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false })), x, y, z); s.scale.set(size * c.width / 60, size, 1); s.renderOrder = 9; return s; }
  /* from where to look: a direction, the middle, and the half width and height that must fit. tall: the same for a phone held upright */
  look(wide, tall) { this.views = { wide, tall: tall || wide }; }

  slider(k, name, lo, hi, step, val, show = x => x, change) { this.v[k] = val; const d = document.createElement('label'); d.className = 'ctl'; d.innerHTML = `<span>${name} <output></output></span><input type="range" min="${lo}" max="${hi}" step="${step}" value="${val}" data-k="${k}">`; const i = d.querySelector('input'), o = d.querySelector('output'), f = () => { this.v[k] = +i.value; o.textContent = show(this.v[k]); i.setAttribute('aria-valuetext', o.textContent); }; i.oninput = () => { f(); change?.(this.v[k]); }; f(); this.panel.controls.append(d); return x => { i.value = x; f(); }; }
  toggle(k, name, val, change) { this.v[k] = val; const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.dataset.k = k; b.setAttribute('aria-pressed', val); b.onclick = () => { this.v[k] = !this.v[k]; b.setAttribute('aria-pressed', this.v[k]); change?.(this.v[k]); }; this.panel.controls.append(b); }
  pick(k, name, opts, val, change) { this.v[k] = val; const d = document.createElement('div'); d.className = 'ctl'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', name); d.innerHTML = `<span>${name}</span><div class="opts">${opts.map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${v === val}">${t}</button>`).join('')}</div>`; d.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.v[k] = opts.find(o => String(o[0]) === b.dataset.v)[0]; d.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); change?.(this.v[k]); }; this.panel.controls.append(d); }
  button(name, f, main) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; if (main) b.className = 'main'; b.onclick = f; this.panel.controls.append(b); return b; }
  read(html) { if (this.last !== html) { this.last = html; this.panel.read.innerHTML = html; } }
  /* draw(plot) runs about eight times a second */
  chart(name, draw) { const c = document.createElement('canvas'), f = document.createElement('figure'); f.innerHTML = `<figcaption>${name}</figcaption>`; c.setAttribute('role', 'img'); c.setAttribute('aria-label', name); f.append(c); this.panel.charts.append(f); this.charts.push({ c, draw }); }
  every(dt, perSecond, f) { this.rate += dt * perSecond; let n = 0; while (this.rate >= 1 && n++ < 60) { this.rate--; f(); } if (this.rate > 60) this.rate = 0; }
  after(s, f) { this.timers.push({ s, f }); }
  tick(dt) { this.timers = this.timers.filter(t => { t.s -= dt; if (t.s <= 0) { t.f(); return false; } return true; }); }
  drawCharts() { for (const { c, draw } of this.charts) { const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) continue; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); draw(new Plot(g, w, h)); } }
  dispose() { this.gone = true; this.scene.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => { m?.map?.dispose(); m?.dispose(); }); }); }
}
const css = c => typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c;
class Plot {
  constructor(g, w, h) { Object.assign(this, { g, w, h, l: 44, r: 10, t: 8, b: 26 }); }
  axes(x0, x1, y0, y1, xName = '', yName = '', xt = [], yt = []) { Object.assign(this, { x0, x1, y0, y1 }); const { g } = this; g.strokeStyle = '#3a4150'; g.lineWidth = 1; g.fillStyle = '#9aa3b2'; g.font = '11px Inter, system-ui, sans-serif'; g.beginPath(); g.moveTo(this.l, this.t); g.lineTo(this.l, this.h - this.b); g.lineTo(this.w - this.r, this.h - this.b); g.stroke(); g.textAlign = 'center'; xt.forEach(x => { const s = Array.isArray(x) ? x[1] : x, w = g.measureText(s).width / 2; g.fillText(s, Math.min(this.X(Array.isArray(x) ? x[0] : x), this.w - w - 4), this.h - this.b + 12); }); g.textAlign = 'right'; yt.forEach(y => g.fillText(Array.isArray(y) ? y[1] : y, this.l - 4, this.Y(Array.isArray(y) ? y[0] : y) + 4)); g.fillText(xName, this.w - this.r, this.h - 3); g.textAlign = 'left'; g.fillText(yName, this.l + 6, this.t + 8); }
  X(x) { return this.l + (x - this.x0) / (this.x1 - this.x0) * (this.w - this.l - this.r); } Y(y) { return this.h - this.b - (y - this.y0) / (this.y1 - this.y0) * (this.h - this.b - this.t); }
  curve(f, colour, dash = []) { const { g } = this; g.strokeStyle = css(colour); g.lineWidth = 2; g.setLineDash(dash); g.beginPath(); if (typeof f === 'function') for (let i = 0; i <= 160; i++) { const x = this.x0 + (this.x1 - this.x0) * i / 160; g.lineTo(this.X(x), this.Y(f(x))); } else f.forEach(p => g.lineTo(this.X(p[0]), this.Y(p[1]))); g.stroke(); g.setLineDash([]); }
  bars(a, colour) { const n = a.length, w = (this.w - this.l - this.r) / n, { g } = this; g.fillStyle = css(colour); a.forEach((y, i) => { const v = this.Y(y); g.fillRect(this.l + i * w + (w > 4 ? 1 : 0), v, w - (w > 4 ? 2 : 0), this.h - this.b - v); }); }
  dot(x, y, colour, r = 4) { const { g } = this; g.fillStyle = css(colour); g.beginPath(); g.arc(this.X(x), this.Y(y), r, 0, 7); g.fill(); }
  mark(x, colour) { const { g } = this; g.strokeStyle = css(colour); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(this.X(x), this.t); g.lineTo(this.X(x), this.h - this.b); g.stroke(); g.setLineDash([]); }
  note(t, x, y, colour) { this.g.fillStyle = css(colour); this.g.textAlign = 'center'; this.g.fillText(t, this.X(x), this.Y(y)); }
}

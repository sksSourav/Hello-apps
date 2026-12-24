/* The gallery, and the viewer that shows one experiment at a time. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Stage, dotScale } from './kit.js';
import * as waves from './waves.js';
import * as matter from './matter.js';
import * as info from './info.js';

const CATS = ['Waves and particles', 'Light', 'Atoms and matter', 'Spin', 'Linked particles', 'Looking changes things'], ORDER = 'double-slit one-photon-two-paths quantum-eraser bomb-tester electron-rings aharonov-bohm photoelectric laser three-filters photon-pairs compton hydrogen-clouds light-of-hydrogen tunnelling quantum-box superconductor bose-einstein franck-hertz stern-gerlach turn-twice bell-test teleportation secret-key schrodingers-cat qubit watched-pot'.split(' '), every = [waves, matter, info].flatMap(m => Object.values(m)).filter(x => x?.id && x.start).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)), all = CATS.flatMap(c => every.filter(x => x.cat === c));
const $ = s => document.querySelector(s), quiet = matchMedia('(prefers-reduced-motion: reduce)');
let renderer, camera, orbit, stage, run, now, playing = true, speed = 1, time = 0, last = 0, chartAt = 0, fly = null;

$('#list').innerHTML = CATS.map(c => `<h2>${c}</h2><div class="grid">${all.filter(x => x.cat === c).map(x => `<a class="exp" href="#${x.id}"><img src="thumbs/${x.id}.jpg" alt="" width="480" height="320" loading="lazy"><b>${x.name}</b><span>${x.line}</span><small>${x.year}</small></a>`).join('')}</div>`).join('');
$('#count').textContent = all.length;

function begin() {
  if (renderer) return true;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { return false; }
  renderer.setClearColor(0x07090e); $('#stage').prepend(renderer.domElement);
  camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200); orbit = new OrbitControls(camera, renderer.domElement); Object.assign(orbit, { enableDamping: !quiet.matches, dampingFactor: 0.1, zoomToCursor: true, minDistance: 1.5, maxDistance: 45 });
  orbit.addEventListener('start', () => { fly = null; $('#hint').hidden = true; });
  new ResizeObserver(size).observe($('#stage')); return true;
}
function size() { const { clientWidth: w, clientHeight: h } = $('#stage'); if (!w || !h) return; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); const was = camera.aspect; camera.aspect = w / h; camera.setViewOffset(w, h, side() / 2, 0, w, h); dotScale.value = h * renderer.getPixelRatio() / 2 / Math.tan(camera.fov * Math.PI / 360); if (stage && Math.abs(was - camera.aspect) > 0.05) home(true); if (stage) renderer.render(stage.scene, camera); }
/* the buttons cover a strip on the right, so the picture is centred in what is left */
const side = () => $('#tools').offsetWidth ? 60 : 0, free = () => (($('#stage').clientWidth || 300) - side()) / ($('#stage').clientHeight || 300);
/* the first view: look from v.dir, and go back until everything solid fits. Views marked fixed give the size themselves. */
function home(quick) {
  const wide = free(), v = wide < 1.25 ? stage.views.tall : stage.views.wide, dir = new THREE.Vector3(...v.dir).normalize(), t = Math.tan(camera.fov * Math.PI / 360), mid = new THREE.Vector3(...v.mid); let dist = Math.max(v.h / t, v.w / t / wide) + 0.8;
  if (!v.fixed) {
    const c = new THREE.PerspectiveCamera(camera.fov, wide), pts = [], right = new THREE.Vector3(), up = new THREE.Vector3(), box = new THREE.Box3(); stage.scene.updateMatrixWorld(true);
    stage.scene.traverse(o => { if (o.isSprite) { const w = o.scale.x / 2; for (const s of [-1, 1]) pts.push({ p: o.position, s: s * w, u: s * o.scale.y / 2 }); } else if (o.isMesh && !o.userData.nofit && !o.material.isShaderMaterial) { o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); for (let i = 0; i < 8; i++) pts.push({ p: new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(o.matrixWorld), s: 0, u: 0 }); } });
    for (let k = 0; k < 14; k++) { c.position.copy(dir).multiplyScalar(dist).add(mid); c.lookAt(mid); c.updateMatrixWorld(); c.matrixWorld.extractBasis(right, up, new THREE.Vector3()); let a = 9, b = -9, d = 9, e = -9; for (const q of pts) { const p = q.p.clone().addScaledVector(right, q.s).addScaledVector(up, q.u).project(c); a = Math.min(a, p.x); b = Math.max(b, p.x); d = Math.min(d, p.y); e = Math.max(e, p.y); } mid.addScaledVector(right, (a + b) / 2 * dist * t * wide * 0.8).addScaledVector(up, (d + e) / 2 * dist * t * 0.8); dist *= 1 + (Math.max((b - a) / 2, (e - d) / 2) / 0.93 - 1) * 0.8; }
  }
  const pos = dir.multiplyScalar(dist).add(mid);
  if (quick || quiet.matches) { camera.position.copy(pos); orbit.target.copy(mid); orbit.update(); fly = null; } else fly = { a: camera.position.clone(), b: pos, c: orbit.target.clone(), d: mid, f: 0 };
}
function zoom(k) { const d = camera.position.clone().sub(orbit.target); d.setLength(THREE.MathUtils.clamp(d.length() * k, orbit.minDistance, orbit.maxDistance)); fly = { a: camera.position.clone(), b: d.add(orbit.target), c: orbit.target.clone(), d: orbit.target.clone(), f: quiet.matches ? 1 : 0.4 }; }

function open(x) {
  stage?.dispose(); stage = run = null; now = x; $('#home').hidden = true; $('#view').hidden = false; document.body.className = 'viewing'; scrollTo(0, 0); $('#panel').scrollTop = 0; document.title = x.name + ' · Hello Quantum'; $('#view h1').textContent = x.name;
  for (const k of ['line', 'see', 'why', 'tryIt', 'note', 'year']) $('#' + k).textContent = x[k]; const i = all.indexOf(x), a = all[(i + all.length - 1) % all.length], b = all[(i + 1) % all.length]; $('#prev').href = '#' + a.id; $('#next').href = '#' + b.id; $('#next span').textContent = b.name; $('#prev span').textContent = a.name;
  if (!begin()) { $('#nogl').hidden = false; return; }
  size(); time = 0; stage = new Stage({ controls: $('#controls'), read: $('#read'), charts: $('#charts') }); run = x.start(stage); home(true); play(!quiet.matches); frameOnce(0); $('#view h1').focus({ preventScroll: true }); last = 0;
}
function close() { stage?.dispose(); stage = run = now = null; $('#view').hidden = true; $('#home').hidden = false; document.body.className = ''; document.title = 'Hello Quantum'; }
function route() { const x = all.find(e => '#' + e.id === location.hash), old = now; if (x) { if (x !== now) open(x); } else { close(); if (old) document.querySelector(`a[href="#${old.id}"].exp`)?.scrollIntoView({ block: 'center' }); } }
function play(on) { playing = on; const b = $('#play'); b.textContent = on ? '❚❚' : '▶'; b.setAttribute('aria-label', on ? 'Stop the time' : 'Let the time run'); b.title = b.getAttribute('aria-label'); }
function frameOnce(dt) { time += dt; stage.tick(dt); run.step(dt, time); stage.drawCharts(); renderer.render(stage.scene, camera); }
function frame(ms) {
  requestAnimationFrame(frame); if (!stage || document.hidden) { last = 0; return; }
  const real = last ? Math.min(0.05, (ms - last) / 1000) : 0.016; last = ms;
  if (fly) { fly.f = Math.min(1, fly.f + real * 2.2); const e = 1 - (1 - fly.f) ** 3; camera.position.lerpVectors(fly.a, fly.b, e); orbit.target.lerpVectors(fly.c, fly.d, e); if (fly.f === 1) fly = null; }
  orbit.update(); const dt = playing ? real * speed : 0; time += dt; stage.tick(dt); run.step(dt, time); if (ms - chartAt > 120) { chartAt = ms; stage.drawCharts(); } renderer.render(stage.scene, camera);
}
$('#play').onclick = () => play(!playing);
$('#slow').onclick = e => { speed = speed === 1 ? 0.25 : 1; e.currentTarget.setAttribute('aria-pressed', speed !== 1); };
$('#in').onclick = () => zoom(0.75); $('#out').onclick = () => zoom(1.33); $('#reset').onclick = () => home();
$('#again').onclick = () => open(now);
addEventListener('keydown', e => { if (!now || e.target.closest?.('input,button,a') || e.metaKey || e.ctrlKey) return; if (e.key === ' ') { e.preventDefault(); play(!playing); } else if (e.key === 'ArrowRight') location.hash = $('#next').hash; else if (e.key === 'ArrowLeft') location.hash = $('#prev').hash; else if (e.key === 'Escape') location.hash = ''; });
addEventListener('hashchange', route); route(); requestAnimationFrame(frame);
/* for tests/run.js */
window.hq = { ids: all.map(x => x.id), get run() { return run; }, get stage() { return stage; }, advance(s, dt = 1 / 30) { for (let t = 0; t < s; t += dt) { time += dt; stage.tick(dt); run.step(dt, time); } frameOnce(0); }, play, get playing() { return playing; }, camera: () => [...camera.position.toArray(), ...orbit.target.toArray()] };

/* The lake of the Ten Rings: opening sequence, ring choreography, camera, portals and finale.
   One renderer and one loop draw everything, including the project worlds. */
import * as THREE from 'three';
import { Pace } from './pace.js';
import { FORCED, cadence } from './stage.js';
import { makeRing, makeNameRing, RING_COLORS, ringUniforms, disposeTree } from './rings.js';
import { finish, setDetail, loadFinish } from './finish.js';
import { loadRanges, TIERS, Lens, bakeNoise, makeRenderer, pickTier, makeEnvironment, makeSky, makeMountains, makeWater, makeMist, makeSparks, glow, NOT_REFLECTED } from './stage.js';
import { PROJECTS } from './data.js';
import { Opening } from './opening.js';
import { Weather } from './weather.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const damp = (a, b, k, dt) => lerp(a, b, reduced ? 1 : 1 - Math.exp(-k * dt));

const THEMES = {
  top: { low: '#2b1657', high: '#05060f', sun: '#ffbe55' },
  rings: { low: '#191a4e', high: '#04060f', sun: '#ffb950' },
  projects: { low: '#0c214c', high: '#04060e', sun: '#e9b45a' },
  evidence: { low: '#0a2646', high: '#04070f', sun: '#86b6ff' },
  journey: { low: '#38235a', high: '#07060f', sun: '#ffcd78' },
  skills: { low: '#0b2559', high: '#03050e', sun: '#5b9dff' },
  experience: { low: '#29234f', high: '#06060e', sun: '#f3c573' },
  artist: { low: '#3d1458', high: '#08050f', sun: '#d78cff' },
  contact: { low: '#321a60', high: '#06050f', sun: '#ffc562' }
};
/* the opening has a grade of its own: charcoal and deep navy, a gold key, a cool blue rim */
const FILM = { low: '#0c1930', high: '#06080d', sun: '#ffb95c' };
[FILM, ...Object.values(THEMES)].forEach((t) => { for (const k in t) t[k] = new THREE.Color(t[k]); });

let canvas, renderer, tierName, tier, lens, scene, camera, env, ready = false;
let weather, sky, mountains, water, mist, sparks, dais, notches, core, key, fill, heart;
const rings = [];
const T0 = performance.now();
let last = T0, elapsed = 0;

/* shared, app-driven state */
const S = {
  mode: 'lake',                 // lake | leaving | world | returning
  entered: false, intro: 0, introAt: 0, introDone: false, assembled: false,
  section: 'top', wheel: 0, selected: 0, progress: 0,
  hovered: -1, px: 0, py: 0, mx: 0, my: 0, shock: -1, flash: new THREE.Color(0), flashAmt: 0,
  warp: 0, black: 1, level: () => 0, anchors: [], visited: new Set(), onHover() {}, onShock() {}, frames: 0
};

/* ═════════ boot ═════════ */
let pace, beat = 0;
export async function boot({ canvas: c, level, onProgress, onHover, onAssembled, onSeal, onLock }) {
  canvas = c; if (level) S.level = level; if (onHover) S.onHover = onHover; if (onAssembled) S.onShock = onAssembled; S.onSeal = onSeal; S.onLock = onLock || (() => {});
  tierName = pickTier(); tier = { ...TIERS[tierName] }; renderer = makeRenderer(canvas, tier); pace = new Pace(renderer.getContext(), { fixed: !!FORCED || tierName === 'soft', start: tierName === 'laptop' ? 0.82 : 1, floor: tierName === 'high' ? 0.7 : 0.6, eager: tierName === 'high' }); setDetail(tier.detail >= 0.5);
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500); camera.layers.enable(NOT_REFLECTED);
  camera.position.set(0, 3.2, 12);
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0a0818, 0.012);
  env = makeEnvironment(renderer); scene.environment = env;
  bakeNoise(renderer);
  lens = new Lens(renderer); lens.s = pace.scale; cadence.shared = tierName !== 'high';
  buildLake(); resize();
  onProgress(0.15);
  buildTrails(); ready = true; last = performance.now(); renderer.setAnimationLoop(frame); requestAnimationFrame(() => { loadRanges(mountains, renderer); loadFinish(renderer); }); // the slide is alive while the rings are still being made
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 90); }); // buffers are rebuilt once, when the window has settled
  addEventListener('pointermove', (e) => { S.px = (e.clientX / innerWidth) * 2 - 1; S.py = -(e.clientY / innerHeight) * 2 + 1; S.cx = e.clientX; S.cy = e.clientY; S.moved = true; S.over = e.target; }, { passive: true });
  /* the dragon comes first: its files and shaders are ready before the film starts, and the site's own rings are made later, behind ENTER */
  const film = new Opening(tier, reduced, renderer); film.onLock = () => { S.shock = 0; S.flashAmt = 0.5; S.flash.set('#2f8dff'); S.onLock(); };
  try {
    await film.load((k) => onProgress(0.2 + 0.6 * k)); if (S.introDone) film.dispose(); else {
      film.layout(narrow(), seal.y()); tintTrails(TRAIL); scene.add(film.group); film.maps.forEach((q) => renderer.initTexture(q));
      if (renderer.compileAsync) { renderer.setRenderTarget(tier.post ? lens.rt : null); const done = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
        while (rings.length < 10 && !S.introDone) { buildRings(false); await new Promise((r) => setTimeout(r)); } // the drivers are compiling on other threads, so use the wait to make the site's rings
        await Promise.race([done, new Promise((r) => setTimeout(r, 2500))]); }
      opening = film; S.black = Math.min(S.black, 0.12); S.dawn = Math.max(S.dawn || 0, 0.3); if (mountains.userData.want) mountains.userData.u.uMix.value = 1; film.start(); if (rings.length === 10) warm(scene, rings); update(0, 0); draw(); last = performance.now(); // one still frame uploads everything, so the first moving frame is not the slow one
    }
  } catch (err) { console.warn('Opening film unavailable; going straight to ENTER.', err); film.dispose(); opening = null; S.onLock(); }
  onProgress(1);
}
/* the ten rings of the site itself, one per frame gap while ENTER is waiting, or all at once if the visitor is already going in */
function buildRings(all) {
  while (rings.length < 10) {
    const i = rings.length, g = makeRing(i, tier.detail);
    g.userData.pos = V(0, -30, -40); g.userData.vel = V(0, 0, 0); g.userData.q = new THREE.Quaternion(); g.userData.s = 0.001; g.userData.e = 0.5; g.userData.roll = i * 0.7;
    g.position.copy(g.userData.pos); g.scale.setScalar(0.001); g.visible = false; scene.add(g); rings.push(g);
    if (!all) { if (rings.length === 10 && renderer.compileAsync) { renderer.setRenderTarget(tier.post ? lens.rt : null); renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); } return; }
  }
}
function buildLake() {
  const th = FILM;
  sky = makeSky({ low: th.low, high: th.high, sun: th.sun }); scene.add(sky);
  mountains = makeMountains(th.low); scene.add(mountains);
  water = makeWater(tier, th.low); scene.add(water);
  mist = makeMist('#5a4a9a', [[-14, 1.6, -16, 40, 7, 0.34], [16, 2, -22, 46, 9, 0.3], [0, 1, -8, 44, 4.5, 0.22], [-9, 0.8, 3, 26, 3, 0.13], [11, 0.9, 5, 24, 3.2, 0.12]]); scene.add(mist);
  sparks = makeSparks(tier.sparks, [30, 11, 30], '#ffcf7a', '#8f7bff'); scene.add(sparks);
  weather = new Weather(Math.round(tier.sparks * 5)); scene.add(weather.mesh);

  scene.add(new THREE.HemisphereLight(0x6f7fb5, 0x0c0a1a, 0.4));
  key = new THREE.DirectionalLight(0xffd08a, 3.2); key.position.set(-5, 9, 7);
  if (tier.shadows) { renderer.shadowMap.enabled = true; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; c.far = 30; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; }
  key.target.position.set(0, 3, 0); scene.add(key, key.target);
  fill = new THREE.DirectionalLight(0x5f93c9, 1.1); fill.position.set(8, 3, -8); scene.add(fill);
  heart = new THREE.PointLight(0xffa050, 0, 18, 1.6); heart.position.set(0, 4, 0.5); scene.add(heart);

  /* the pavilion: obsidian columns with inlaid gold, open to the lake */
  const stone = finish(new THREE.MeshStandardMaterial({ color: 0x15161b, metalness: 0.3, roughness: 0.34, envMapIntensity: 0.9 }), 'stone', { scale: 0.33, bump: 0.42, wear: 0.8, tint: 0.7, world: true });
  const gold = finish(new THREE.MeshStandardMaterial({ color: 0xc89545, metalness: 1, roughness: 0.32 }), 'metal', { scale: 1.6, bump: 0.35, wear: 0.7, world: true });
  const col = [[0, 0], [1.05, 0], [1.05, 0.5], [0.8, 0.62], [0.74, 1.1], [0.62, 1.3], [0.56, 13], [0.95, 13.7], [0.95, 14.6], [0, 14.6]].map((p) => new THREE.Vector2(...p));
  const spots = []; [-1, 1].forEach((s) => [4.5, -1.5, -8.5, -16].forEach((z, k) => spots.push([s * (7.6 + k * 0.9), z])));
  const cols = new THREE.InstancedMesh(new THREE.LatheGeometry(col, 10), stone, spots.length), bands = new THREE.InstancedMesh(new THREE.TorusGeometry(0.62, 0.045, 8, 40).rotateX(Math.PI / 2), gold, spots.length * 3);
  const o = new THREE.Object3D();
  spots.forEach(([x, z], k) => { o.position.set(x, -0.1, z); o.updateMatrix(); cols.setMatrixAt(k, o.matrix); [1.5, 1.75, 9.2].forEach((y, b) => { o.position.y = y; o.updateMatrix(); bands.setMatrixAt(k * 3 + b, o.matrix); }); });
  scene.add(cols, bands);

  /* the dais, with one inlaid mark per ring that lights once you have visited it */
  dais = new THREE.Group();
  const step = (r, h, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.12, h, 72), stone); m.position.y = y; m.receiveShadow = true; dais.add(m); };
  step(4.1, 0.16, 0.06); step(3.4, 0.16, 0.2);
  [4.1, 3.4, 2.1].forEach((r, k) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 6, 110).rotateX(Math.PI / 2), gold); m.position.y = [0.14, 0.285, 0.29][k]; dais.add(m); });
  notches = RING_COLORS.map((c, i) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(2.35, 3.1, 14, 1, (i / 10) * TAU + 0.07, TAU / 10 - 0.14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0.9, roughness: 0.3, emissive: c, emissiveIntensity: 0.02 }));
    m.position.y = 0.288; dais.add(m); return m;
  });
  scene.add(dais);

  /* light at the centre of the finale */
  core = new THREE.Group();
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(3) }));
  core.add(orb, glow('#ffd08a', 3.6, 0.5), glow('#9a7bff', 9, 0.16)); core.position.set(0, 4, -3.4); core.scale.setScalar(0.001); scene.add(core);
}

/* ═════════ energy trails: two threads from the rim of every ring ═════════ */
const TR = 44; let trail;
function buildTrails() {
  const n = 20 * TR * 2, g = new THREE.BufferGeometry(), idx = [];
  const col = new Float32Array(n * 3), a = new Float32Array(n);
  for (let t = 0; t < 20; t++) { const c = RING_COLORS[t >> 1]; for (let k = 0; k < TR; k++) for (let s = 0; s < 2; s++) { const v = (t * TR + k) * 2 + s; c.toArray(col, v * 3); if (k < TR - 1 && s === 0) idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 color; attribute float aA; varying vec4 vC; void main(){ vC=vec4(color,aA); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec4 vC; void main(){ gl_FragColor=vec4(vC.rgb*3.4,vC.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.renderOrder = 7; m.layers.set(NOT_REFLECTED); scene.add(m);
  trail = { mesh: m, pts: Array.from({ length: 20 }, () => Array.from({ length: TR }, () => V(0, -50, 0))), pow: new Float32Array(20), acc: 0 };
}
const _a = V(0, 0, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function updateTrails(dt) {
  trail.acc += dt; const push = trail.acc > 0.022; if (push) trail.acc = 0;
  const pos = trail.mesh.geometry.attributes.position, al = trail.mesh.geometry.attributes.aA; let any = 0;
  for (let t = 0; t < 20; t++) {
    const film = opening && !S.entered, src = film ? opening.rings[t >> 1].trail : rings[t >> 1] && rings[t >> 1].userData; if (!src) continue; const u = src, P = trail.pts[t];
    const ang = u.roll * 1.6 + (t & 1) * Math.PI; _a.set(Math.cos(ang), Math.sin(ang), 0).multiplyScalar(u.s * 0.95).applyQuaternion(u.q).add(u.pos);
    if (u.near && !S.introDone) { P.forEach((q) => q.copy(_a)); trail.pow[t] = 0; } // no threads while a ring is passing the lens
    if (push) { const l = P.pop(); l.copy(_a); P.unshift(l); } else P[0].copy(_a);
    const target = smoothstep(u.speed || 0, 1.6, 9) * (S.salute > 0 || ['top', 'rings', 'contact'].includes(S.section) ? 1 : 0.12); trail.pow[t] = damp(trail.pow[t], target, target > trail.pow[t] ? 10 : 2.2, dt); any = Math.max(any, trail.pow[t]);
    for (let k = 0; k < TR; k++) {
      const p = P[k], q = P[Math.min(TR - 1, k + 1)]; _b.subVectors(q, p); _c.subVectors(camera.position, p).cross(_b).normalize().multiplyScalar(0.017 * u.s * (1 - k / TR) + 0.003); if (!isFinite(_c.x)) _c.set(0, 0, 0);
      const v = (t * TR + k) * 2; pos.setXYZ(v, p.x + _c.x, p.y + _c.y, p.z + _c.z); pos.setXYZ(v + 1, p.x - _c.x, p.y - _c.y, p.z - _c.z);
      const o = trail.pow[t] * Math.pow(Math.max(0, 1 - (k / TR) * (film ? 4 : 1)), 1.8) * (film ? 0.5 : 0.8); al.setX(v, o); al.setX(v + 1, o);
    }
  }
  trail.mesh.visible = any > 0.01 && !reduced;
  if (trail.mesh.visible) { pos.needsUpdate = true; al.needsUpdate = true; }
}

/* ═════════ formations ═════════ */
const narrow = () => camera.aspect < 0.85;
const READ = 4.4; // distance at which a ring frames a page element
const tgt = { p: V(0, 0, 0), q: new THREE.Quaternion(), s: 1, e: 0.5, k: 26 };
function heroSlot(i, t, out) {
  const n = narrow(), a = Math.PI / 2 - (i / 10) * TAU - t * 0.07, R = n ? 1.72 : 2.55;
  out.p.set(Math.cos(a) * R, (n ? 4.8 : 4.12) + Math.sin(a) * R, Math.sin(a * 2 + t * 0.2) * 0.45);
  out.q.setFromEuler(_e.set(-0.25 + Math.sin(a + t * 0.25) * 0.5, Math.cos(a - t * 0.2) * 0.6, 0));
  out.s = n ? 0.47 : 0.72; out.e = 0.55;
}
function target(i, t) {
  const n = narrow(), o = tgt; o.k = 26;
  if (S.section === 'top') heroSlot(i, t, o);
  else if (S.section === 'rings') {
    let d = i - S.wheel; d -= Math.round(d / 10) * 10; const a = (d / 10) * TAU, R = n ? 3.3 : 4.5, f = smoothstep(1 - Math.min(1, Math.abs(d)), 0, 1);
    o.p.set((n ? 0 : 3.15) + Math.sin(a) * R, (n ? 4.9 : 3.15) + (1 - Math.cos(a)) * (n ? 0.5 : 0.35), 1.6 - R + Math.cos(a) * R);
    o.q.setFromEuler(_e.set(-0.12 - 0.1 * f + Math.sin(t * 0.5) * 0.06, a * 0.75 + f * (Math.sin(t * 0.42) * 0.38 - 0.18), 0));
    o.s = lerp(n ? 0.62 : 0.85, n ? 1.42 : 2.35, f); o.e = 0.3 + f * 0.75; o.k = 38;
  } else if (S.section === 'contact') {
    const a = 0.8 + i * (n ? 0.1 : 0.2), g = smoothstep(S.progress * 1.5, 0, 1);
    o.p.set(0, n ? 6.55 : 4.95, 1.4 - i * 0.36); o.p.x += Math.cos(i * 2.4) * (1 - g) * 4; o.p.y += Math.sin(i * 2.4) * (1 - g) * 2.4;
    o.q.setFromEuler(_e.set(Math.sin(t * 0.35 - i * 0.22) * 0.13, Math.cos(t * 0.3 - i * 0.22) * 0.16, 0)); o.s = a; o.e = 0.7 + 0.35 * Math.sin(t * 1.3 - i * 0.55); 
  } else {
    /* reading sections: a distant wreath around the eclipse … */
    const a = Math.PI / 2 - (i / 10) * TAU - t * 0.03, R = n ? 5.2 : 6.6;
    o.p.set(Math.cos(a) * R, 6.6 + Math.sin(a) * R, -24); o.q.setFromEuler(_e.set(Math.sin(t * 0.3 + i) * 0.3, Math.cos(t * 0.27 + i) * 0.4, 0)); o.s = n ? 0.001 : 1.05; o.e = 0.12; // on a phone they would sit behind the text
  }
  /* … unless the page asks for this ring: then it sits around that element */
  const el = S.anchors[i];
  if (el && S.section !== 'top' && S.section !== 'rings' && S.section !== 'contact') {
    const r = el.getBoundingClientRect(), H = innerHeight;
    if (r.width && r.bottom > -H * 0.35 && r.top < H * 1.35) {
      const D = READ, hh = Math.tan(camera.fov * Math.PI / 360) * D, x = ((r.left + r.width / 2) / innerWidth * 2 - 1) * hh * camera.aspect, y = -((r.top + r.height / 2) / H * 2 - 1) * hh;
      o.p.set(x, y, -D).applyQuaternion(camera.quaternion).add(camera.position);
      o.s = (r.width / innerWidth) * hh * camera.aspect * (parseFloat(el.dataset.ringScale) || 1);
      const dy = clamp((r.top + r.height / 2) / H - 0.5, -1, 1);
      _q.setFromEuler(_e.set(-0.16 + dy * 0.5 + Math.sin(t * 0.4 + i) * 0.05, (parseFloat(el.dataset.ringYaw) || 0) + Math.sin(t * 0.33 + i) * 0.14, 0)); o.q.copy(camera.quaternion).multiply(_q); o.e = 0.75; o.k = 90;
    }
  }
  if (S.salute > 0) { // a double helix in front of the visitor
    const g = S.salute, a = (i % 5) / 5 * TAU + (i < 5 ? 0 : Math.PI) + (4.2 - g) * (i < 5 ? 3.4 : -3.4), R = (n ? 1.1 : 2.3) * (0.55 + 0.45 * Math.sin(g * 1.5));
    o.p.set(Math.cos(a) * R + (i < 5 ? -1 : 1) * (n ? 0 : 1.5), Math.sin(a) * R, -8 + Math.sin(a * 2) * 0.8).applyQuaternion(camera.quaternion).add(camera.position); o.q.copy(camera.quaternion).multiply(_q.setFromEuler(_e.set(Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0))); o.s = n ? 0.4 : 0.62; o.e = 1.6; o.k = 60;
  }
  if (S.hovered === i) { o.e += 0.8; o.s *= 1.06; }
  return o;
}

/* The opening film (dragon, bladed rings, pearl) lives in opening.js and exists only until the visitor is inside. */
let opening = null; const seal = { y: () => (narrow() ? 3.9 : 3.95), hover: 0, h: 0 };
export const setEnterHover = (v) => { seal.hover = v ? 1 : 0; };
export const hurry = () => { if (opening) opening.hurry(); };
const TRAIL = ['#1f74ff', '#2b9bff', '#ffb85c'].map((c) => new THREE.Color(c)); const tintTrails = (list) => { const c = trail.mesh.geometry.attributes.color; for (let v = 0; v < c.count; v++) { const q = list[((v / (TR * 2)) >> 1) % list.length]; c.setXYZ(v, q.r, q.g, q.b); } c.needsUpdate = true; };
function endOpening() { if (opening) { tintTrails(RING_COLORS); opening.dispose(); opening = null; renderer.renderLists.dispose(); } heart.color.set(0xffa050); }
/* after ENTER: the site's ten rings come out of the light the dragon disappeared into, and curve to their places over the water */
const bez = (a, b, c, d, u, out) => { const w = 1 - u; out.set(0, 0, 0).addScaledVector(a, w * w * w).addScaledVector(b, 3 * w * w * u).addScaledVector(c, 3 * w * u * u).addScaledVector(d, u * u * u); return out; };
const INTRO = 4.9, SHOCK = 3.35;
function introRing(i, t) {
  const u = clamp((t - 1.95 - i * 0.07) / 1.7, 0, 1), sd = i % 2 ? 1 : -1, k = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  heroSlot(i, elapsed, tgt); _q.copy(tgt.q); const slot = tgt.p.clone(), s = tgt.s;
  bez(V(0, 9, -58), V(sd * 9, 2.4 + (i % 5) * 1.3, -26), V(sd * -7, 1.4, 1.5), slot, k, tgt.p);
  tgt.q.setFromEuler(_e.set((1 - k) * (1.6 + i * 0.2), (1 - k) * sd * 3.0, 0)).slerp(_q, smoothstep(k, 0.7, 1)); tgt.s = u <= 0 ? 0.001 : lerp(0.9, s, smoothstep(k, 0.3, 1)); tgt.e = 1.5 - k * 0.8 + (t > SHOCK ? Math.exp(-(t - SHOCK) * 2) * 2 : 0); tgt.fast = 3; tgt.near = u <= 0 ? 1 : 0;
  return tgt;
}

/* ═════════ camera ═════════ */
const cam = { p: V(0, 3.2, 13.5), l: V(0, 3.2, 0) }, want = { p: V(0, 0, 0), l: V(0, 0, 0) };
function cameraTarget(t) {
  const n = narrow(), w = want, x = S.mx, y = S.my;
  if (!S.introDone) {
    const v = S.intro, wide = n ? 1.6 : 0; w.p.set(Math.sin(t * 0.21) * 0.45 + x * 0.35, 3.2 + Math.sin(t * 0.29) * 0.12 + y * 0.25, 12 + wide - seal.h * 0.5); w.l.set(0, 3.2, 0); if (opening && !S.entered) opening.view(t, w.p, w.l, n); // the slide: a slow breath, or the film's own framing
    if (S.entered) { const a = smoothstep(v, 0.2, 1.7), b = smoothstep(v, 1.9, INTRO); w.p.set(lerp(w.p.x, 0, a), lerp(lerp(w.p.y, 3.5, a), 2.2, b), lerp(12 + wide - a * 1.4, (n ? 15.5 : 13), b)); w.l.set(0, lerp(lerp(3.2, 3.5, a), n ? 3.3 : 2.65, b), 0);
      const sh = v > SHOCK ? Math.exp(-(v - SHOCK) * 4) * 0.08 : v > 0.5 && v < 2.0 ? 0.016 : 0; w.p.x += Math.sin(t * 71) * sh; w.p.y += Math.sin(t * 83) * sh; }
    return;
  }
  const p = S.progress;
  switch (S.section) {
    case 'top': w.p.set(x * 0.7, 2.2 + y * 0.35 + p * 0.8, (n ? 15.5 : 13) - p * 3); w.l.set(x * 0.15, (n ? 3.3 : 2.65) + p * 0.6, 0); break;
    case 'rings': w.p.set(x * 0.5, 2.5 + y * 0.3, n ? 13.6 : 11.6); w.l.set(0, n ? 3 : 2.75, 0); break;
    case 'contact': { const q = smoothstep(p * 1.4, 0, 1); w.p.set(x * 0.6, lerp(3.6, 2.3, q) + y * 0.3, lerp(5.5, n ? 15.5 : 13.8, q)); w.l.set(0, lerp(4.9, n ? 3.4 : 2.95, q), 0); break; }
    default: { const s = { projects: -1, evidence: 1, journey: -0.6, skills: 0.8, experience: -0.8, artist: 0.5 }[S.section] || 0; w.p.set(s * 1.6 * (1 - p * 1.6) + x * 0.35, 1.7 + p * 0.9 + y * 0.2, 12.5 - p * 2.2); w.l.set(s * 0.8, 2.7, -4); }
  }
}

/* ═════════ project worlds ═════════ */
let worlds = null, world = null, worldP = 0, worldPT = 0;
const portal = { i: 0, t: 0, dur: reduced ? 0.01 : 1.05 };
export async function openWorld(keyName, opts = {}) {
  if (S.mode !== 'lake') return false;
  worlds = worlds || await import('./worlds3d.js');
  if (document.fonts) await document.fonts.ready;
  if (S.mode !== 'lake') return false;
  portal.i = PROJECTS[keyName].ring; portal.key = keyName; portal.t = 0; portal.opts = opts; S.mode = 'leaving'; S.visited.add(portal.i);
  portal.q0 = null; portal.wait = 0; prepareWorld(keyName); setCursor(-1);
  return new Promise((ok) => { portal.done = ok; });
}
/* One small hidden frame sends geometry, textures and shadow shaders to the graphics card before anyone sees them. */
function warm(sc, hidden = []) {
  if (!lens.rt) return; const seen = hidden.map((g) => [g.visible, g.position.clone()]); hidden.forEach((g) => { g.visible = true; g.position.set(0, 3, 0); });
  const mask = camera.layers.mask, off = []; camera.layers.enableAll(); sc.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; off.push(o); } });
  renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled; renderer.setRenderTarget(lens.Q); renderer.render(sc, camera); renderer.setRenderTarget(null);
  camera.layers.mask = mask; off.forEach((o) => { o.frustumCulled = true; }); hidden.forEach((g, i) => { g.visible = seen[i][0]; g.position.copy(seen[i][1]); });
}
/* A project's world is made when the visitor reaches for its button, not in the middle of the flight through the ring. */
let prep = null;
const drop = () => { if (prep && prep.w) { prep.w.dispose(); disposeTree(prep.w.scene); } prep = null; };
export function prepareWorld(keyName) {
  if (!ready || !PROJECTS[keyName] || !S.introDone || !['lake', 'leaving'].includes(S.mode)) return null; if (prep && prep.key === keyName) return prep.job;
  drop(); const me = prep = { key: keyName };
  me.job = (async () => {
    worlds = worlds || await import('./worlds3d.js'); if (document.fonts) await document.fonts.ready; if (prep !== me) return;
    me.w = worlds.build(keyName, { env, tier, reduced, camera, renderer, makeRing, level: S.level });
    if (lens.rt && renderer.compileAsync) { renderer.setRenderTarget(lens.rt); const c = renderer.compileAsync(me.w.scene, camera); renderer.setRenderTarget(null); await Promise.race([c, new Promise((r) => setTimeout(r, 3000))]); }
    if (prep !== me) return; warm(me.w.scene); me.ok = true;
  })().catch((err) => { console.warn(err); if (prep === me) prep = null; });
  return me.job;
}
function swapIn() {
  if (prep && prep.key === portal.key && prep.w) { world = prep.w; prep = null; } else { drop(); world = worlds.build(portal.key, { env, tier, reduced, camera, renderer, makeRing, level: S.level }); }
  worldP = worldPT = 0; cam.saved = [cam.p.clone(), cam.l.clone()]; world.at(0, cam.p, cam.l); S.mode = 'world'; S.worldAt = elapsed; S.warp = 1;
  resize(); portal.done(world.api);
}
export function closeWorld() {
  if (S.mode !== 'world') return; S.mode = 'returning'; portal.t = 0;
  return new Promise((ok) => { portal.done = ok; });
}
function swapOut() {
  world.dispose(); disposeTree(world.scene); world = null; renderer.renderLists.dispose();
  cam.p.copy(cam.saved[0]); cam.l.copy(cam.saved[1]); S.mode = 'lake'; S.warp = 0.8; resize(); portal.done();
}
export const setWorldProgress = (p) => { worldPT = p; };

/* ═════════ public controls ═════════ */
export function enter(skip) {
  S.entered = true; S.introAt = performance.now(); S.intro = 0; buildRings(true); if (opening) opening.leave();
  if (skip || reduced) finishIntro(true);
}
export function finishIntro(hard) {
  if (S.introDone) return; S.introDone = true; S.intro = INTRO;
  if (!S.assembled) { S.assembled = true; S.onShock(); }
  endOpening();
  if (hard) { S.snap = true; rings.forEach((g, i) => { heroSlot(i, elapsed, tgt); g.userData.pos.copy(tgt.p).multiplyScalar(1.35); g.userData.vel.set(0, 0, 0); g.userData.s = tgt.s * 0.6; }); S.section = 'top'; cameraTarget(elapsed); cam.p.copy(want.p); cam.l.copy(want.l); }
}
export function setSection(name) {
  if (name === S.section) return; S.section = name; relieve();
  if (!S.introDone || reduced) return;
  rings.forEach((g, i) => { const v = g.userData.vel; v.x += Math.cos(i * 1.7) * 3.2; v.y += Math.sin(i * 1.7) * 2.6 + 1; v.z += 2; }); // a push, so they curve to the next formation
  if (name === 'contact') S.finale = false;
}
export const setProgress = (p) => { S.progress = p; };
export const setWheel = (w) => { S.wheel = w; };
export const setAnchors = (list) => { S.anchors = list; };
export const markVisited = (i) => { S.visited.add(i); };
export const hoveredRing = () => S.hovered;
export function salute() { if (S.mode !== 'lake' || S.salute > 0) return; S.salute = 4.2; S.shock = 0; }
let guest = null;
export function forge(name) {
  if (guest) { scene.remove(guest); disposeTree(guest); }
  guest = makeNameRing(name); guest.userData.t = reduced ? 9 : 0; guest.scale.setScalar(0.001); scene.add(guest); S.shock = 0;
}
function updateGuest(dt, t) {
  if (!guest) return; const u = guest.userData, n = narrow(), on = S.section === 'contact'; u.t += dt; const k = 1 - Math.pow(1 - clamp(u.t / 2.4, 0, 1), 3);
  const cy = n ? 6.55 : 4.95, a = (1 - k) * 5; guest.position.set(Math.sin(a) * 4.5 * (1 - k), lerp(-0.6, cy, k), lerp(5, 1.4 - 10 * 0.36, k));
  guest.rotation.set((1 - k) * 4 + Math.sin(t * 0.35 - 2.2) * 0.13, (1 - k) * 5 + Math.cos(t * 0.3 - 2.2) * 0.16, 0); guest.children.forEach((c) => { c.rotation.z = -t * 0.12; });
  u.s = damp(u.s ?? 0.001, on ? lerp(0.7, n ? 2.1 : 3.18, k) : 0.001, 5, dt); guest.scale.setScalar(Math.max(0.001, u.s)); guest.visible = u.s > 0.01;
}
export function pulse(i) { if (rings[i]) rings[i].userData.boost = 1; }
export function setPaused(p) { if (!ready) return; renderer.setAnimationLoop(p ? null : frame); last = performance.now(); }
export function debug() {
  return { tier: tierName, mode: S.mode, section: S.section, intro: S.introDone, entered: S.entered, hover: seal.h, film: opening ? { t: opening.t, locked: opening.locked } : null, salute: S.salute > 0, guest: !!guest, wheel: S.wheel, pace: pace && pace.report(), memory: { ...renderer.info.memory }, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    rings: rings.map((g) => { _a.copy(g.userData.pos).project(camera); return [Math.round((_a.x * 0.5 + 0.5) * innerWidth), Math.round((0.5 - _a.y * 0.5) * innerHeight), +g.userData.s.toFixed(2)]; }) };
}
/* test hook: advance the clock without waiting, then draw one frame */
export function step(seconds, fps = 30) { renderer.setAnimationLoop(null); const n = Math.max(1, Math.round(seconds * fps)); for (let i = 0; i < n; i++) update(1 / fps); draw(); }

/* ═════════ picking ═════════ */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick() {
  S.moved = false; let hit = -1;
  const solid = S.over && S.over.closest && S.over.closest('a,button,input,p,h1,h2,h3,li,img,canvas:not(#c),[role=dialog],.solid,header');
  if (S.mode === 'lake' && S.introDone && !solid) { ndc.set(S.px, S.py); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(rings.map((g) => g.userData.pick), false); if (h.length) hit = h[0].object.userData.ring; }
  if (world && S.mode === 'world') { ndc.set(S.px, S.py); const h = solid ? null : world.hover(ray, ndc, camera); document.body.classList.toggle('over-3d', !!h); return; }
  setCursor(hit);
}
function setCursor(i) { if (i !== S.hovered) { S.hovered = i; document.body.classList.toggle('over-3d', i >= 0); } S.onHover(i, S.cx, S.cy); }
export function pickAt(x, y, el) { S.px = (x / innerWidth) * 2 - 1; S.py = -(y / innerHeight) * 2 + 1; S.cx = x; S.cy = y; S.over = el; pick(); if (S.mode === 'world' && world) { ndc.set(S.px, S.py); world.click(ray, ndc, camera); return -1; } return S.hovered; }

/* ═════════ sizing and adaptive quality ═════════ */
function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, tier.dpr);
  if (resize.w !== w || resize.h !== h || resize.d !== dpr) { resize.w = w; resize.h = h; resize.d = dpr; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); } camera.aspect = w / h;
  if (world) { const wide = w > 900; camera.setViewOffset(w, h, wide ? -w * 0.2 : 0, wide ? 0 : h * 0.2, w, h); } else camera.clearViewOffset();
  camera.updateProjectionMatrix(); lens.configure(tier, w * dpr, h * dpr); sparks.userData.u.uPx.value = dpr;
}
/* Effects are never switched off while someone is watching: resolution moves in steps too small to notice (pace.js).
   Only a card that cannot keep up even at the lowest step gives up the lens blur, and then between sections. */
function relieve() { if (pace.strain > 6000 && tier.post && !S.relieved) { S.relieved = true; tier.dof = false; tier.msaa = Math.min(tier.msaa, 2); resize(); } }

/* ═════════ frame ═════════ */
function frame(now) {
  const gap = now - beat; beat = now; if (!pace.beat(gap)) return;
  const raw = Math.min(now - last, 1000), at = performance.now(); last = now; const even = pace.step(raw);
  pace.begin(); update(Math.min(even / 1000, 0.05), raw / 1000); draw(); pace.end();
  if (pace.settle(raw, performance.now() - at) && lens.rt) lens.scale(pace.scale);
}
function draw() { const inside = world && S.mode !== 'lake' && S.mode !== 'leaving'; if (inside) lens.aim(world.sun, camera, world.shaft); else lens.aim(sky.userData.u.uSun.value, camera, (['top', 'rings', 'contact'].includes(S.section) ? (narrow() ? 0.16 : 0.55) : 0.12) * (S.dawn || 0)); lens.render(inside ? world.scene : scene, camera); if (++S.frames === 2) { document.body.classList.add('drawn'); setTimeout(() => document.body.classList.add('settled'), 1200); } }

function update(dt, wall = dt) {
  elapsed += reduced ? 0 : dt; const t = elapsed;
  S.mx = damp(S.mx, reduced ? 0 : S.px, 3, dt); S.my = damp(S.my, reduced ? 0 : S.py, 3, dt);
  const bass = S.level(); ringUniforms.uTime.value = t; lens.u.uTime.value = t;
  S.warp = damp(S.warp, 0, 3.2, dt); S.flashAmt = damp(S.flashAmt, 0, 3.4, dt);

  if (S.entered && !S.introDone) {
    S.intro += Math.min(wall, 0.25);
    if (S.intro > SHOCK && !S.assembled) { S.assembled = true; S.shock = 0; S.flashAmt = 1.1; S.flash.set('#ffd08a'); S.onShock(); }
    if (S.intro >= INTRO) finishIntro(); else if (S.intro > 3.2 && opening) endOpening();
  }
  if (S.mode === 'world' || S.mode === 'returning') return updateWorld(dt, t, bass);

  seal.h = damp(seal.h, S.entered ? 1 : seal.hover, 5, dt);

  /* light and weather */
  const it = S.introDone ? 1 : S.entered ? S.intro / INTRO : 0;
  const reading = !['top', 'rings', 'contact'].includes(S.section);
  const dawn = S.introDone ? (reading ? 0.5 : 1) : S.entered ? 0.3 + 0.1 * smoothstep(S.intro, 1, SHOCK) + 0.6 * smoothstep(S.intro, SHOCK - 0.05, SHOCK + 1.2) : 0.24 + seal.h * 0.14;
  S.dawn = damp(S.dawn ?? 0.03, dawn, S.introDone ? 2 : 6, dt); S.black = damp(S.black, 0, 1.6, dt);
  const film = !S.introDone && !S.assembled, th = film ? FILM : THEMES[S.section] || THEMES.top, su = sky.userData.u, mu = mountains.userData.u, wu = water.material.uniforms, k = reduced || S.snap ? 1 : 1 - Math.exp(-1.6 * dt); S.snap = false;
  _col.copy(th.low); if (S.section === 'rings') _col.lerp(RING_COLORS[Math.round(S.wheel) % 10], 0.09);
  su.cLow.value.lerp(_col, k); su.cHigh.value.lerp(th.high, k); su.cSun.value.lerp(th.sun, k); mu.cHaze.value.copy(su.cLow.value); mu.cSun.value.copy(su.cSun.value); wu.cHaze.value.copy(su.cLow.value); wu.cSun.value.copy(su.cSun.value); mist.userData.u.cMist.value.copy(su.cLow.value).multiplyScalar(2.1).addScalar(0.02);
  scene.fog.color.copy(su.cLow.value).multiplyScalar(0.5 * S.dawn);
  mu.uMix.value = reduced ? mountains.userData.want || 0 : damp(mu.uMix.value, mountains.userData.want ? 1.02 : 0, 3.6, dt); if (mu.uMix.value > 0.995) mu.uMix.value = 1;
  mu.uDip.value = narrow() ? 0.12 : 1.05;
  [su, mu, wu, mist.userData.u].forEach((q) => { q.uGlow.value = S.dawn; q.uTime.value = t; });
  weather.update(t, dt, S.section, S.progress, S.introDone && S.mode === 'lake', renderer.getPixelRatio(), narrow(), reduced);
  const spk = sparks.userData.u; spk.uTime.value = t; spk.uGain.value = 0.35 + 0.65 * S.dawn; spk.uSwirl.value = S.section === 'contact' ? t * 0.25 : S.entered ? t * 0.03 : t * 0.05 + seal.h * 0.8;
  key.intensity = 0.9 + 1.5 * S.dawn; key.color.copy(su.cSun.value).lerp(_white, 0.45); fill.intensity = 0.35 + 0.5 * S.dawn; if (film) { key.intensity += 2.0; key.color.set(0xffc987); fill.intensity = 1.9; fill.color.set(0x2f7bff); } else fill.color.set(0x5f93c9);
  if (S.shock >= 0) { S.shock += dt; wu.uPulse.value.set(0, 0, S.shock * 9, Math.exp(-S.shock * 1.1)); if (S.shock > 5) { S.shock = -1; wu.uPulse.value.w = 0; } }

  /* camera */
  cameraTarget(t); const ck = S.introDone ? 2.6 : S.entered ? 7 : 4; cam.p.lerp(want.p, reduced ? 1 : 1 - Math.exp(-ck * dt)); cam.l.lerp(want.l, reduced ? 1 : 1 - Math.exp(-ck * dt));

  /* portal: the chosen ring turns to face you and you go through it */
  if (opening) { if (opening.narrow !== narrow() && !S.entered) opening.layout(narrow(), seal.y()); opening.update(dt, wall, camera, S.mx, S.my, seal.hover); }
  let pk = 0; if (S.mode === 'leaving') { const set = prep && prep.key === portal.key && prep.ok || !prep || portal.wait > 4, hold = portal.dur * 0.42; portal.wait += wall; portal.t = set ? portal.t + Math.min(wall, 0.1) : Math.min(hold, portal.t + Math.min(wall, 0.05)); pk = clamp(portal.t / portal.dur, 0, 1); } // the ring waits, facing you, until the world behind it is ready
  camera.position.copy(cam.p); camera.lookAt(cam.l); camera.updateMatrixWorld();

  if (opening && opening.locked && !S.entered && rings.length < 10 && opening.t > opening.lockAt + 0.8 + rings.length * 0.14) buildRings(false);
  /* rings */
  for (let i = 0; i < rings.length; i++) {
    const g = rings[i], u = g.userData; let o, sp = 1;
    if (!S.introDone && S.entered) { o = introRing(i, S.intro); _a.copy(u.pos); u.pos.copy(o.p); u.vel.subVectors(u.pos, _a).divideScalar(Math.max(dt, 0.001)); u.s = Math.max(0.001, o.s); u.q.copy(o.q); sp = o.fast || 3; o.fast = 0; u.near = o.near; }
    else if (!S.entered) { g.visible = false; continue; } // the site's rings wait unseen
    else {
      o = target(i, t);
      if (S.mode === 'leaving' && i === portal.i) {
        if (!portal.q0) { portal.q0 = u.q.clone(); portal.p0 = u.pos.clone(); portal.s0 = u.s; }
        const e1 = smoothstep(pk, 0, 0.55), e2 = Math.pow(clamp((pk - 0.42) / 0.58, 0, 1), 2.4);
        _b.set(0, 0, lerp(-7.5, 0.1, e2)).applyQuaternion(camera.quaternion).add(camera.position); u.pos.lerpVectors(portal.p0, _b, e1); u.q.slerpQuaternions(portal.q0, camera.quaternion, e1); u.s = lerp(portal.s0, 2.1, e1); u.vel.set(0, 0, 0); o.e = 1 + pk * 2; sp = 1 + pk * 9;
      } else if (reduced) { u.pos.copy(o.p); u.q.copy(o.q); u.s = o.s; }
      else {
        const c = 2 * Math.sqrt(o.k) * 0.82, steps = dt > 0.024 ? 2 : 1, h = dt / steps;
        for (let s = 0; s < steps; s++) { _a.subVectors(o.p, u.pos).multiplyScalar(o.k).addScaledVector(u.vel, -c); u.vel.addScaledVector(_a, h); u.pos.addScaledVector(u.vel, h); }
        u.q.slerp(o.q, 1 - Math.exp(-6 * dt)); u.s = damp(u.s, o.s, 6, dt);
      }
    }
    g.visible = true; u.speed = u.vel.length(); u.boost = damp(u.boost || 0, 0, 1.6, dt);
    u.e = damp(u.e, o.e + u.boost * 1.6 + bass * 0.9, 7, dt); u.setEnergy(u.e);
    if (!reduced) { u.roll += dt * (0.16 + 0.05 * (i % 3)) * (i % 2 ? -1 : 1) * sp * (1 + Math.min(4, u.speed * 0.3)); u.turn(t); }
    u.spin.rotation.z = u.roll; g.position.copy(u.pos); g.quaternion.copy(u.q); g.scale.setScalar(Math.max(0.001, u.s)); g.updateMatrixWorld();
    notches[i].material.emissiveIntensity = damp(notches[i].material.emissiveIntensity, S.visited.has(i) ? 0.9 : S.section === 'rings' && Math.round(S.wheel) % 10 === i ? 0.35 : 0.02, 3, dt);
  }
  if (S.salute > 0) S.salute -= dt; updateGuest(dt, t);
  if (!S.entered && S.onSeal) { _a.set(0, seal.y(), 1).project(camera); const px = innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360) / camera.position.distanceTo(_b.set(0, seal.y(), 1.4)); S.onSeal((_a.x * 0.5 + 0.5) * innerWidth, (0.5 - _a.y * 0.5) * innerHeight, px * 0.7 * 1.22 * (narrow() ? 0.62 : 1) * 1.9); }
  updateTrails(dt);

  /* finale: ten become one */
  const fin = S.section === 'contact' && S.introDone ? smoothstep(S.progress * 1.5, 0.45, 1) : 0; const cs = damp(core.scale.x, Math.max(0.001, fin * (narrow() ? 0.7 : 1) * (1 + Math.sin(t * 1.3) * 0.05 + bass * 0.25)), 3, dt); core.scale.setScalar(cs); core.position.y = narrow() ? 6.55 : 4.95;
  if (fin > 0.98 && !S.finale) { S.finale = true; S.shock = 0; if (!reduced) S.flashAmt = 0.16; S.flash.set('#ffb45e'); }
  heart.position.y = core.position.y; if (!S.introDone && !S.assembled) { heart.position.set(0, seal.y(), 4.2); heart.color.set(0x3f8fff); } else heart.color.set(0xffa050);
  heart.intensity = S.introDone ? 14 + bass * 40 + fin * 14 : S.assembled ? 60 * Math.exp(-(S.intro - SHOCK) * 1.4) + 14 : opening && opening.running ? 5 + opening.shine * 34 + seal.h * 7 : 0;

  /* lens */
  const L = lens.u; L.uFocus.value = !S.introDone ? (opening && !S.entered ? opening.focus : 11) : S.section === 'rings' ? camera.position.z - 1.6 : reading ? READ : camera.position.distanceTo(_a.set(0, 4, 0)); L.uDof.value = S.section === 'top' || S.section === 'contact' ? 0.55 : S.section === 'rings' ? 0.95 : 0.4;
  L.uWarp.value = S.mode === 'leaving' ? Math.pow(pk, 3) : !S.introDone && S.entered ? Math.max(0, Math.sin(clamp((S.intro - 0.6) / 1.9, 0, 1) * Math.PI)) * 0.42 : S.warp > 0.004 ? S.warp : 0;
  if (S.mode === 'leaving') { L.uFlash.value.copy(RING_COLORS[portal.i]).multiplyScalar(Math.pow(pk, 7) * 0.9); L.uBlack.value = 0; if (pk >= 1) swapIn(); }
  else { L.uFlash.value.copy(S.flash).multiplyScalar(S.flashAmt); L.uBlack.value = S.black; }
  if (S.moved) pick();
}
const _col = new THREE.Color(), _white = new THREE.Color(1, 1, 1);

function updateWorld(dt, t, bass) {
  worldP = damp(worldP, worldPT, 3.4, dt); const age = t - S.worldAt;
  world.at(worldP, want.p, want.l); want.p.x += S.mx * 0.45; want.p.y += S.my * 0.25;
  if (age < 1.6 && !reduced) want.p.z += Math.pow(1 - age / 1.6, 3) * 5;
  cam.p.lerp(want.p, reduced ? 1 : 1 - Math.exp(-5 * dt)); cam.l.lerp(want.l, reduced ? 1 : 1 - Math.exp(-5 * dt));
  camera.position.copy(cam.p); camera.lookAt(cam.l); camera.updateMatrixWorld();
  world.update(t, dt, worldP, bass);
  const L = lens.u; let k = 0; if (S.mode === 'returning') { portal.t += Math.max(dt, 0.02); k = clamp(portal.t / (reduced ? 0.01 : 0.55), 0, 1); }
  L.uWarp.value = Math.max(S.warp > 0.004 ? S.warp : 0, Math.pow(k, 2)); L.uFlash.value.copy(RING_COLORS[portal.i]).multiplyScalar(Math.max(S.warp * S.warp * 0.8, Math.pow(k, 5) * 0.7)); L.uBlack.value = 0; L.uDof.value = 0; // labels must stay sharp
  if (S.moved) pick();
  if (S.mode === 'returning' && k >= 1) swapOut();
}
export { RING_COLORS };

/* The ten rings. Each one is built from its own geometry and tells you what it opens.
   Unit size: every ring has an outer radius of about 1 and faces +Z.                 */
import * as THREE from 'three';
import { RINGS } from './data.js';

const TAU = Math.PI * 2;
export const RING_COLORS = RINGS.map((r) => new THREE.Color(r.color));

/* shared clock for every engraved-light sweep */
export const ringUniforms = { uTime: { value: 0 } };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ───────── textures ───────── */
function canvasTex(w, h, draw, srgb) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/* wear: brushing, pits and scratches. Used as roughness and as fine bump. */
let wearTex = null;
function wear() {
  if (wearTex) return wearTex;
  const R = rng(77);
  wearTex = canvasTex(1024, 256, (x, w, h) => {
    x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = R() > 0.5 ? 255 : 0; x.strokeStyle = `rgba(${v},${v},${v},${R() * 0.1})`;
      const y = R() * h; x.lineWidth = R() * 1.4; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke();
    }
    for (let i = 0; i < 130; i++) {
      const gx = R() * w, gy = R() * h, r = 4 + R() * 26, g = x.createRadialGradient(gx, gy, 0, gx, gy, r);
      const v = R() > 0.35 ? 255 : 30; g.addColorStop(0, `rgba(${v},${v},${v},${0.1 + R() * 0.25})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      x.fillStyle = g; x.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    for (let i = 0; i < 150; i++) {
      x.strokeStyle = `rgba(255,255,255,${0.15 + R() * 0.4})`; x.lineWidth = 0.8;
      const sx = R() * w, sy = R() * h, a = (R() - 0.5) * 1.6, l = 6 + R() * 46;
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke();
    }
  });
  wearTex.userData.shared = true;
  return wearTex;
}

/* one engraved motif per ring, drawn to tile along the band */
const MOTIFS = [
  (x, s) => { [0.3, 0.55, 0.4, 0.8, 0.62, 1].forEach((h, i) => x.fillRect(-s + i * s * 0.36, s * 0.9 - h * s * 1.7, s * 0.2, h * s * 1.7)); },
  (x, s) => { const p = [[-0.8, 0.5], [-0.25, -0.6], [0.35, 0.35], [0.9, -0.45]]; x.beginPath(); p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](q[0] * s, q[1] * s)); x.stroke(); p.forEach((q) => { x.beginPath(); x.arc(q[0] * s, q[1] * s, s * 0.17, 0, TAU); x.fill(); }); },
  (x, s) => { for (let i = 0; i < 9; i++) { const h = Math.abs(Math.sin(i * 1.25 + 0.6)) * s * 0.95 + 4; x.fillRect(-s + i * s * 0.24, -h, s * 0.1, h * 2); } },
  (x, s) => { x.beginPath(); x.moveTo(-s, s * 0.8); x.lineTo(-s, 0); x.lineTo(-s * 0.4, -s * 0.7); x.lineTo(s * 0.2, 0); x.lineTo(s * 0.2, s * 0.8); x.moveTo(s * 0.2, s * 0.8); x.lineTo(s * 0.2, -s * 0.2); x.lineTo(s, -s * 0.2); x.lineTo(s, s * 0.8); x.stroke(); x.strokeRect(-s * 0.55, s * 0.15, s * 0.32, s * 0.32); },
  (x, s) => { for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(-s * 0.9 + k * s * 0.6, -s * 0.8); x.lineTo(-s * 0.4 + k * s * 0.6, 0); x.lineTo(-s * 0.9 + k * s * 0.6, s * 0.8); x.stroke(); } },
  (x, s) => { [[-0.7, 0.3], [0, -0.2], [0.7, 0.45]].forEach((n) => { x.beginPath(); x.ellipse(n[0] * s, n[1] * s, s * 0.2, s * 0.14, -0.4, 0, TAU); x.fill(); x.beginPath(); x.moveTo(n[0] * s + s * 0.18, n[1] * s); x.lineTo(n[0] * s + s * 0.18, n[1] * s - s * 0.8); x.stroke(); }); },
  (x, s) => { [1, 0.68, 0.36].forEach((k) => { x.beginPath(); x.arc(0, s * 0.75, s * 1.05 * k, Math.PI, TAU); x.stroke(); }); },
  (x, s) => { x.beginPath(); x.moveTo(-s * 0.5, -s * 0.75); x.lineTo(-s, 0); x.lineTo(-s * 0.5, s * 0.75); x.moveTo(s * 0.5, -s * 0.75); x.lineTo(s, 0); x.lineTo(s * 0.5, s * 0.75); x.moveTo(s * 0.18, -s * 0.8); x.lineTo(-s * 0.18, s * 0.8); x.stroke(); },
  (x, s) => { x.beginPath(); x.moveTo(-s, s * 0.2); x.bezierCurveTo(-s * 0.4, -s * 1.3, s * 0.2, s * 1.3, s, -s * 0.4); x.stroke(); },
  (x, s) => { [0, Math.PI].forEach((o) => { x.beginPath(); for (let i = 0; i <= 24; i++) { const u = i / 24; x[i ? 'lineTo' : 'moveTo']((u * 2 - 1) * s * 1.18, Math.sin(u * TAU + o) * s * 0.6); } x.stroke(); }); }
];
function glyphTex(i, invert) {
  return canvasTex(1024, 128, (x, w, h) => {
    x.fillStyle = invert ? '#000' : '#fff'; x.fillRect(0, 0, w, h);
    const ink = invert ? '#fff' : '#000';
    x.strokeStyle = x.fillStyle = ink; x.lineWidth = 5; x.lineCap = x.lineJoin = 'round';
    x.fillRect(0, 9, w, 3); x.fillRect(0, h - 12, w, 3);
    const n = 10, step = w / n;
    for (let k = 0; k < n; k++) { x.save(); x.translate(step * (k + 0.5), h / 2); MOTIFS[i](x, 34); x.restore(); }
  });
}
function crackTex(invert) {
  const R = rng(909);
  return canvasTex(2048, 256, (x, w, h) => {
    x.fillStyle = invert ? '#000' : '#fff'; x.fillRect(0, 0, w, h);
    x.strokeStyle = invert ? '#fff' : '#000'; x.lineCap = 'round';
    const branch = (px, py, a, l, wd) => {
      if (l < 9 || wd < 0.7) return;
      x.lineWidth = wd; x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < 6; s++) { a += (R() - 0.5) * 0.75; px += Math.cos(a) * l / 6; py += Math.sin(a) * l / 6; x.lineTo(px, py); if (R() > 0.7) branch(px, py, a + (R() - 0.5) * 2, l * 0.55, wd * 0.6); }
      x.stroke(); branch(px, py, a, l * 0.78, wd * 0.82);
    };
    for (let i = 0; i < 17; i++) branch(R() * w, R() * h, R() * TAU, 120, 6);
  });
}

/* ───────── materials ───────── */
const metals = { // one family: warm gold alloys set against blued steel, like a watch movement
  gold: [0xd29b3c, 0.2], paleGold: [0xe2c483, 0.24], bronze: [0xa8722f, 0.32], antique: [0x8a6128, 0.42],
  copper: [0xc07a34, 0.26], steel: [0x31406b, 0.24], gun: [0x1a2342, 0.28], dark: [0x11162a, 0.3],
  jade: [0xc39a45, 0.24], silver: [0x8f9cc0, 0.22], brass: [0xc9a24b, 0.22], iron: [0x222c50, 0.32], rose: [0xb98a4c, 0.26]
};
function metal(name, o = {}) {
  const [c, r] = metals[name];
  return new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r * 1.75, roughnessMap: wear(), bumpMap: o.noBump ? null : wear(), bumpScale: o.bump ?? 0.35, envMapIntensity: 0.95, flatShading: !!o.flat, side: o.side ?? THREE.FrontSide });
}
/* engraved band: dark cut lines, with light travelling round inside them */
function engraved(i, name, repeat, speed = 0.05) {
  const m = metal(name, { bump: 1.6 });
  const cut = i === 8 ? crackTex(false) : glyphTex(i, false), lit = i === 8 ? crackTex(true) : glyphTex(i, true);
  cut.repeat.set(repeat, -1); lit.repeat.set(repeat, -1); // top of each glyph faces outwards
  m.bumpMap = cut; m.map = cut; m.roughnessMap = null; m.roughness = metals[name][1] * 1.1;
  m.emissiveMap = lit; m.emissive = RING_COLORS[i].clone(); m.emissiveIntensity = 1;
  const energy = { value: 0.5 };
  m.userData.energy = energy;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = ringUniforms.uTime; s.uniforms.uEnergy = energy;
    s.fragmentShader = 'uniform float uTime; uniform float uEnergy;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
      `vec4 lit = texture2D(emissiveMap, vEmissiveMapUv);
       float around = fract(vEmissiveMapUv.x / ${repeat.toFixed(1)} - uTime * ${speed.toFixed(3)});
       float sweep = pow(around, 9.0) + pow(fract(around + 0.5), 9.0) * 0.6;
       totalEmissiveRadiance *= lit.rgb * (0.25 + uEnergy * (0.75 + 3.2 * sweep));`);
  };
  m.customProgramCacheKey = () => 'engraved' + repeat + speed;
  return m;
}
/* solid light, driven by the same energy value */
function light(i, gain = 1) {
  const m = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: RING_COLORS[i], emissiveIntensity: 1, roughness: 0.4 });
  m.userData.gain = gain;
  return m;
}

/* ───────── geometry helpers ───────── */
function lathe(pts, mat, seg) {
  const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
  g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, mat);
}
/* rectangular band with softened edges */
const band = (r0, r1, d, b = 0.012) => [[r0 + b, -d], [r1 - b, -d], [r1, -d + b], [r1, d - b], [r1 - b, d], [r0 + b, d], [r0, d - b], [r0, -d + b], [r0 + b, -d]];
/* conical front face, where the engraving sits */
const face = (r0, r1, z0, z1) => [[r1, z1], [r0, z0]];
function torus(r, t, mat, seg, z = 0) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, seg), mat); m.position.z = z; return m; }
function instanced(geo, mat, n, place) {
  const im = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, i, (i / n) * TAU); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
  return im;
}
const polar = (o, a, r, z = 0) => { o.position.set(Math.cos(a) * r, Math.sin(a) * r, z); o.rotation.z = a; };
function arcPlate(r0, r1, span, depth, bevel) {
  const s = new THREE.Shape(); s.absarc(0, 0, r1, -span / 2, span / 2, false); s.absarc(0, 0, r0, span / 2, -span / 2, true);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/* ───────── the ten designs ───────── */
/* 2024 monthly revenue in ₹M, read off the exported Campaign Overview chart */
export const MONTHLY = [2.8, 0.9, 3.8, 3.0, 4.0, 3.6, 3.3, 4.2, 6.7, 4.1, 5.2, 1.5];
/* pitches from the MIDI file NeuroBeats generated on 26 Dec 2026 */
export const MIDI_NOTES = [64,60,65,62,65,67,60,64,62,60,64,62,64,62,65,65,64,65,65,67,60,64,62,64,60,64,67,65,62,64,62,67,65,64,60,65,60,62,64,60,62,62,65,60,62,65,65,62,62,67,62,62,60,65,67,65,67,62,64,67,64,65,64,62,64,64,60,64,64,62,62,67,67,67,65,60,60,60,62,67,67,65,67,62,62,67,60,67,64,60,64,60,67,60,67,65,60,62,64,62];

const DESIGNS = [
  (g, S, i) => { // 0 · twelve months
    g.add(lathe(band(0.74, 0.88, 0.09), metal('gold'), S));
    g.add(lathe(face(0.755, 0.865, 0.094, 0.094), engraved(i, 'gold', 3), S));
    g.add(torus(0.74, 0.016, metal('paleGold'), S, 0.08), torus(0.74, 0.016, metal('paleGold'), S, -0.08));
    const geo = new THREE.BoxGeometry(1, 0.2, 0.13); geo.translate(0.5, 0, 0);
    g.add(instanced(geo, metal('gold', { noBump: true }), 12, (o, k, a) => { polar(o, Math.PI / 2 - a, 0.87); o.scale.x = 0.035 + MONTHLY[k] * 0.026; }));
    const tip = new THREE.BoxGeometry(0.014, 0.2, 0.135);
    g.add(instanced(tip, light(i, 1.6), 12, (o, k, a) => polar(o, Math.PI / 2 - a, 0.915 + MONTHLY[k] * 0.026)));
  },
  (g, S, i) => { // 1 · six nodes on twin rails
    const j = metal('jade');
    g.add(torus(0.9, 0.026, j, S, 0.085), torus(0.9, 0.026, j, S, -0.085));
    g.add(lathe(band(0.745, 0.83, 0.035), metal('bronze'), S));
    g.add(lathe(face(0.75, 0.825, 0.038, 0.038), engraved(i, 'jade', 3, 0.09), S));
    [[0.105, 0], [0.105, Math.PI / 2]].forEach(([q, y]) => g.add(instanced(new THREE.TorusGeometry(q, 0.012, 8, 32).rotateY(y), metal('brass', { noBump: true }), 6, (o, k, a) => polar(o, a, 0.9))));
    g.add(instanced(new THREE.SphereGeometry(0.066, 18, 12), light(i, 1.4), 6, (o, k, a) => polar(o, a, 0.9)));
    g.add(instanced(new THREE.BoxGeometry(0.1, 0.02, 0.05), metal('brass', { noBump: true }), 36, (o, k, a) => polar(o, a, 0.86)));
  },
  (g, S, i) => { // 2 · waveform between counter-turning bands
    const a1 = new THREE.Group(), a2 = new THREE.Group();
    a1.add(lathe(band(0.955, 1.0, 0.07), metal('steel'), S)); a1.add(instanced(new THREE.BoxGeometry(0.02, 0.1, 0.15), metal('gun', { noBump: true }), 9, (o, k, a) => polar(o, a, 1.004)));
    a2.add(lathe(band(0.735, 0.785, 0.07), metal('gun'), S)); a2.add(lathe(face(0.738, 0.782, 0.073, 0.073), engraved(i, 'steel', 4, 0.12), S));
    g.add(a1, a2);
    g.add(instanced(new THREE.BoxGeometry(1, 0.012, 0.03), light(i, 1.3), 132, (o, k, a) => {
      polar(o, a, 0.87); const e = Math.pow(Math.abs(Math.sin(a * 1.5)), 1.4); o.scale.x = 0.012 + 0.13 * e * (0.45 + 0.55 * Math.abs(Math.sin(k * 0.83)));
    }));
    g.add(torus(0.87, 0.006, light(i, 1.6), S));
    g.userData.spinners = [[a1, 0.18], [a2, -0.26]];
  },
  (g, S, i) => { // 3 · copper gables
    const c = metal('copper', { flat: true });
    g.add(lathe(band(0.84, 0.95, 0.085, 0.02), c, 8).rotateZ(Math.PI / 8));
    g.add(lathe(band(0.735, 0.8, 0.06), metal('antique'), S), lathe(face(0.74, 0.798, 0.063, 0.063), engraved(i, 'copper', 4), S));
    const sh = new THREE.Shape(); sh.moveTo(0, -0.16); sh.lineTo(0.05, -0.16); sh.lineTo(0.15, 0); sh.lineTo(0.05, 0.16); sh.lineTo(0, 0.16);
    const gable = new THREE.ExtrudeGeometry(sh, { depth: 0.15, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }); gable.translate(0, 0, -0.075);
    g.add(instanced(gable, c, 8, (o, k, a) => polar(o, a, 0.868)));
    const win = new THREE.BoxGeometry(0.034, 0.03, 0.18);
    g.add(instanced(win, light(i, 1.7), 24, (o, k) => { const a = (Math.floor(k / 3) / 8) * TAU, side = (k % 3) - 1; polar(o, a, 0.93 - Math.abs(side) * 0.022); o.position.x += -Math.sin(a) * side * 0.075; o.position.y += Math.cos(a) * side * 0.075; }));
  },
  (g, S, i) => { // 4 · overlapping shields
    g.add(torus(0.86, 0.075, light(i, 1.1), S), torus(1.012, 0.012, light(i, 1.2), S));
    const p = arcPlate(0.76, 1.0, 0.66, 0.05, 0.012);
    g.add(instanced(p, metal('iron'), 10, (o, k, a) => { o.rotation.set(0, 0, a); o.rotateY(0); o.position.z = 0.055; o.rotateX(0.16); }));
    g.add(instanced(p, metal('dark'), 10, (o, k, a) => { o.rotation.set(0, 0, a + 0.3); o.position.z = -0.055; o.rotateX(-0.16); }));
    g.add(instanced(new THREE.ConeGeometry(0.026, 0.09, 4), metal('gold', { noBump: true }), 10, (o, k, a) => { polar(o, a, 1.0, 0.07); o.rotation.z = a - Math.PI / 2; }));
    g.add(lathe(band(0.735, 0.765, 0.085), metal('gold'), S), lathe([[0.765, 0.09], [0.735, 0.09]], engraved(i, 'iron', 4), S));
  },
  (g, S, i) => { // 5 · pinned record
    const pts = [[0.735, -0.03]]; pts.push([0.94, -0.03], [0.94, 0.03]);
    for (let k = 0; k <= 22; k++) pts.push([0.93 - k * 0.0078, 0.03 + (k % 2 ? 0.0065 : 0)]);
    pts.push([0.735, 0.03], [0.735, -0.03]);
    const vinyl = new THREE.MeshStandardMaterial({ color: 0x0c1013, metalness: 0.75, roughness: 0.24, envMapIntensity: 1.6 });
    g.add(lathe(pts, vinyl, S));
    g.add(torus(0.74, 0.024, metal('brass'), S), torus(0.945, 0.02, metal('brass'), S));
    g.add(lathe(face(0.75, 0.79, 0.04, 0.04), engraved(i, 'brass', 5, 0.08), S));
    g.add(instanced(new THREE.CylinderGeometry(0.0085, 0.0085, 1, 6).rotateZ(Math.PI / 2).translate(0.5, 0, 0), light(i, 1.5), 100, (o, k, a) => { polar(o, Math.PI / 2 - a, 0.955); o.scale.x = 0.016 + (MIDI_NOTES[k] - 60) * 0.0115; }));
  },
  (g, S, i) => { // 6 · hammered bronze
    const m = metal('bronze', { bump: 2.2 });
    g.add(lathe([[0.76, -0.1], [0.9, -0.11], [0.985, -0.05], [0.985, 0.05], [0.9, 0.11], [0.76, 0.1], [0.735, 0], [0.76, -0.1]], m, S));
    g.add(lathe([[0.975, 0.062], [0.905, 0.112]], engraved(i, 'bronze', 5, 0.03), S), lathe(face(0.77, 0.89, 0.104, 0.112), engraved(i, 'antique', 3, 0.03), S));
    g.add(instanced(new THREE.SphereGeometry(0.02, 10, 8).scale(1, 1.7, 1), metal('gold', { noBump: true }), 84, (o, k, a) => { polar(o, a, 0.987); o.rotateX(0.6); }));
  },
  (g, S, i) => { // 7 · seven metals
    g.add(lathe(band(0.745, 0.81, 0.06), metal('gun'), S), lathe(face(0.75, 0.806, 0.063, 0.063), engraved(i, 'silver', 4), S));
    ['gold', 'jade', 'steel', 'copper', 'silver', 'iron', 'rose'].forEach((n, k) => {
      const m = new THREE.Mesh(arcPlate(0.835, 0.985, TAU / 7 - 0.1, 0.12, 0.012), metal(n)); m.rotation.z = (k / 7) * TAU; g.add(m);
    });
    g.add(instanced(new THREE.BoxGeometry(0.17, 0.018, 0.13), light(i, 1.5), 7, (o, k, a) => polar(o, a + Math.PI / 7, 0.9)));
    g.add(instanced(new THREE.BoxGeometry(0.05, 0.05, 0.1), metal('dark', { noBump: true }), 42, (o, k, a) => polar(o, a, 0.81)));
  },
  (g, S, i) => { // 8 · one brush stroke
    const R = rng(31), N = S * 2, M = 14, span = TAU * 0.955, pos = [], uv = [], idx = [];
    for (let a = 0; a <= N; a++) {
      const u = a / N, th = 2.0 - u * span, th2 = 0.115 * (0.45 + 0.85 * Math.pow(Math.sin(Math.min(1, u * 1.9 + 0.14) * Math.PI * 0.5), 1.2)) * (1 - 0.8 * Math.pow(u, 3.2)) * Math.min(1, u * 26 + 0.12);
      const r = 0.875 + Math.sin(u * 7) * 0.012;
      for (let b = 0; b <= M; b++) { const p = (b / M) * TAU, rough = 1 + Math.sin(p * 5 + u * 9) * 0.03 * u + (R() - 0.5) * 0.02; const rr = r + Math.cos(p) * th2 * rough; pos.push(Math.cos(th) * rr, Math.sin(th) * rr, Math.sin(p) * th2 * 0.72 * rough); uv.push(u * 2, b / M); }
    }
    for (let a = 0; a < N; a++) for (let b = 0; b < M; b++) { const q = a * (M + 1) + b, w = q + M + 1; idx.push(q, q + 1, w, w, q + 1, w + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = engraved(i, 'dark', 1, 0.035); m.map = null; m.color.set(0x0a090b); m.metalness = 0.35; m.roughness = 0.1; m.envMapIntensity = 1.7; m.bumpScale = 0.6; m.emissive.set('#ffb35c'); m.side = THREE.DoubleSide;
    g.add(new THREE.Mesh(geo, m));
    const dry = metal('gold', { noBump: true });
    g.add(instanced(new THREE.SphereGeometry(0.012, 8, 6), dry, 26, (o, k) => { const t = 2.0 - span + 0.02 - R() * 0.2; const r = 0.875 + (R() - 0.5) * 0.15; o.position.set(Math.cos(t) * r, Math.sin(t) * r, (R() - 0.5) * 0.05); o.scale.setScalar(0.3 + R()); }));
  },
  (g, S, i) => { // 9 · two strands braided
    class Strand extends THREE.Curve { constructor(o) { super(); this.o = o; } getPoint(t, v = new THREE.Vector3()) { const a = t * TAU, p = a * 9 + this.o, r = 0.89 + Math.cos(p) * 0.055; return v.set(Math.cos(a) * r, Math.sin(a) * r, Math.sin(p) * 0.055); } }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new Strand(0), S * 3, 0.044, 12, true), metal('paleGold')));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new Strand(Math.PI), S * 3, 0.044, 12, true), metal('bronze')));
    g.add(torus(0.89, 0.018, light(i, 1.3), S));
    g.add(lathe(band(0.745, 0.79, 0.06), metal('paleGold'), S), lathe(face(0.75, 0.786, 0.063, 0.063), engraved(i, 'paleGold', 5), S));
  }
];

const pickGeo = new THREE.CylinderGeometry(1.02, 1.02, 0.25, 24).rotateX(Math.PI / 2); // a full disc, so the opening counts as part of the ring
const pickMat = new THREE.MeshBasicMaterial({ visible: false });

/* the visitor's own ring, engraved with the name they type */
export function makeNameRing(text) {
  const g = new THREE.Group(), S = 160, label = (text.toUpperCase() + '   ').repeat(Math.max(2, Math.ceil(44 / (text.length + 3))));
  const tex = (inv) => canvasTex(4096, 128, (x, w, h) => { x.fillStyle = inv ? '#000' : '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = inv ? '#fff' : '#000'; x.textBaseline = 'middle'; x.font = '92px Aboreto, serif'; const k = w / x.measureText(label).width; x.setTransform(k, 0, 0, 1, 0, 0); x.fillText(label, 0, h / 2 + 5); });
  const m = metal('dark', { bump: 1.2 }), e = { value: 1 }; m.map = m.bumpMap = tex(false); m.roughnessMap = null; m.emissiveMap = tex(true); m.emissive = new THREE.Color('#b48cff'); m.emissiveIntensity = 1.5; m.map.repeat.x = m.emissiveMap.repeat.x = -1; m.map.offset.x = m.emissiveMap.offset.x = 1; m.map.repeat.y = m.emissiveMap.repeat.y = -1;
  g.add(lathe(band(0.86, 1.0, 0.05), metal('gold'), S), lathe(face(0.876, 0.986, 0.054, 0.054), m, S), torus(1.0, 0.012, metal('paleGold'), S, 0.05), torus(0.866, 0.01, metal('paleGold'), S, 0.05));
  g.userData.energy = e; return g;
}

export function makeRing(i, detail = 1) {
  const g = new THREE.Group(), spin = new THREE.Group();
  DESIGNS[i](spin, Math.round(96 + 96 * detail), i);
  g.add(spin);
  const lights = [], cuts = [];
  spin.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    if (o.material.userData.energy) cuts.push(o.material.userData.energy);
    else if (o.material.userData.gain) lights.push(o.material);
  });
  const pick = new THREE.Mesh(pickGeo, pickMat); pick.userData.ring = i; g.add(pick);
  g.userData = {
    index: i, spin, pick, spinners: spin.userData.spinners || [],
    setEnergy(e) { cuts.forEach((c) => { c.value = e; }); lights.forEach((m) => { m.emissiveIntensity = (0.35 + e * 1.5) * m.userData.gain; }); },
    turn(t) { this.spinners.forEach(([o, s]) => { o.rotation.z = t * s; }); }
  };
  g.userData.setEnergy(0.5);
  return g;
}

/* free everything a group owns, except textures shared between rings */
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && o.geometry !== pickGeo) o.geometry.dispose();
    [].concat(o.material || []).forEach((m) => {
      if (m === pickMat) return;
      Object.values(m).forEach((v) => { if (v && v.isTexture && !v.userData.shared) v.dispose(); });
      if (m.uniforms) Object.values(m.uniforms).forEach((u) => { if (u.value && u.value.isTexture && !u.value.userData.shared) u.value.dispose(); });
      m.dispose();
    });
  });
}

/* The opening, and nothing but the opening. A celestial dragon carries ten bladed rings on its body;
   they leave it one by one and close around a pearl, which is the ENTER button. On ENTER the rings
   open into a passage, the dragon goes through it, and the site's own rings take over.
   Everything here is thrown away once the visitor is inside. */
import * as THREE from 'three';
import { Dragon, bodyRadius, SAFE, ENERGY, RINGLIGHT } from './dragon.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils, TAU = Math.PI * 2, BLADES = 9;
export const LOCK = 6.1;                                  // seconds of film before ENTER appears
const CUE = 1.15;                                         // the film opens here: the dragon is already in the air, and every move after this keeps its authored speed
const LEAVE = 3.35, STEP = 0.12, TRAVEL = 1.55;           // when the rings slide off the dragon
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/* ───── one ring: a broad band with a cloud-scroll relief, two light channels and nine hinged crescent blades ───── */
function ringGeometry(detail) {
  const pos = [], nor = [], uv = [], mat = [], hin = [], idx = []; const put = (p, n, u, m, h = [0, 0]) => { pos.push(...p); nor.push(...n); uv.push(...u); mat.push(m); hin.push(...h); return pos.length / 3 - 1; };
  const half = [[1.0, 0.052, 0], [1.012, 0.056, 0], [1.02, 0.066, 0], [1.012, 0.077, 0], [1.0, 0.082, 0], [0.982, 0.084, 0], [0.977, 0.072, 2], [0.961, 0.072, 2], [0.956, 0.084, 0], [0.938, 0.084, 0], [0.927, 0.076, 0], [0.927, 0.066, 0], [0.936, 0.058, 1]];
  const prof = [[1.0, -0.052, 0], ...half.map((p, i) => [p[0], p[1], i === 0 ? 3 : p[2]]), ...half.slice().reverse().map((p, i, a) => [p[0], -p[1], i === 0 ? 1 : a[i - 1][2] === 2 && p[2] === 2 ? 2 : a[i - 1][2] === 2 ? 2 : p[2] === 2 ? 0 : a[i - 1][2]])];
  const A = Math.round(96 + 96 * detail);
  for (let k = 1; k < prof.length; k++) { const [r0, z0] = prof[k - 1], [r1, z1, m] = prof[k], l = Math.hypot(r1 - r0, z1 - z0); if (l < 1e-5) continue; const nr = (z1 - z0) / l, nz = -(r1 - r0) / l, o = pos.length / 3;
    for (let a = 0; a <= A; a++) { const t = (a / A) * TAU, c = Math.cos(t), s = Math.sin(t); [[r0, z0, 0], [r1, z1, 1]].forEach(([r, z, v]) => put([c * r, s * r, z], [c * nr, s * nr, nz], [(a / A) * 30, v], m)); }
    for (let a = 0; a < A; a++) { const q = o + a * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  const R = 0.972, LEN = 0.62, S = Math.round(8 + 10 * detail);
  for (let b = 0; b < BLADES; b++) { const a0 = (b / BLADES) * TAU, H = [a0, 1 + b / BLADES];
    /* cross-section from the inner edge over the ridge to the outer edge, then flat along the back */
    const sec = [[-1, 0.0, 0], [-0.42, 0.017, 0], [-0.16, 0.012, 4], [0.16, 0.012, 4], [0.42, 0.017, 0], [1, 0.0, 0], [0, -0.007, 1], [-1, 0.0, 1]];
    for (let k = 1; k < sec.length; k++) { const o = pos.length / 3; for (let i = 0; i <= S; i++) { const t = i / S, a = a0 - 0.05 + t * LEN, w = 0.056 * Math.pow(1 - Math.pow(t, 1.9), 0.75) * (0.62 + 0.62 * Math.sin(Math.min(1, t * 2.6 + 0.15) * Math.PI * 0.5)) * (1 + 0.25 * Math.exp(-(((t - 0.42) / 0.07) ** 2))) + 0.0006, th = 1 - t * 0.7, bend = R - 0.02 * t * t;
      const n2 = [(sec[k - 1][1] - sec[k][1]) / 0.05, 1]; const nl = Math.hypot(...n2) * (k > 5 ? -1 : 1);
      [k - 1, k].forEach((q) => { const r = bend + sec[q][0] * w; put([Math.cos(a) * r, Math.sin(a) * r, 0.101 + sec[q][1] * th], [Math.cos(a) * n2[0] / nl, Math.sin(a) * n2[0] / nl, n2[1] / nl], [t, Math.abs(sec[q][0])], sec[k][2] === 4 && (t < 0.1 || t > 0.8) ? 0 : sec[k][2], H); }); }
      for (let i = 0; i < S; i++) { const q = o + i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
    /* hinge: a turned gold boss with a stone set in it, front and back */
    [1, -1].forEach((f) => { const cx = Math.cos(a0) * R, cy = Math.sin(a0) * R, rows = [[0.040, 0.084, 0], [0.040, 0.112, 0], [0.034, 0.120, 0], [0.025, 0.120, 0], [0.022, 0.116, 2], [0.017, 0.127, 2], [0.009, 0.133, 2], [0, 0.135, 2]], n = 14; for (let k = 1; k < rows.length; k++) { const o = pos.length / 3, dr = rows[k][0] - rows[k - 1][0], dz = rows[k][1] - rows[k - 1][1], l = Math.hypot(dr, dz) || 1; for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t); [k - 1, k].forEach((q) => put([cx + c * rows[q][0], cy + s * rows[q][0], rows[q][1] * f], [c * dz / l, s * dz / l, (-dr / l) * f], [0, 0.5], rows[k][2])); } for (let i = 0; i < n; i++) { const q = o + i * 2; f > 0 ? idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) : idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 1)); g.setAttribute('aHinge', new THREE.Float32BufferAttribute(hin, 2)); g.setIndex(idx); return g;
}
/* One shader, two finishes. The blades are the weapon: polished edges, brushed faces, crisp energy lines.
   The bands are the relic: worn gold over bronze patina, engraved, with narrow channels of light. */
function ringMaterial(relief, metal, env, u, extra = {}) {
  const m = extra.depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const swing = `vec3 rp = position, rn = normal;
        if (aHinge.y > .5) { float o = clamp(uOpen * 1.25 - (aHinge.y - 1.) * .25, 0., 1.15), a = -1.42 * o, c = cos(a), n = sin(a); vec2 h = vec2(cos(aHinge.x), sin(aHinge.x)) * .972, d = rp.xy - h; rp.xy = h + vec2(d.x * c - d.y * n, d.x * n + d.y * c); rn.xy = vec2(rn.x * c - rn.y * n, rn.x * n + rn.y * c); rp.z += o * .02; }\n`;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, { tRelief: { value: relief }, tMetal: { value: metal } });
    if (extra.depth) { s.vertexShader = 'attribute vec2 aHinge; uniform float uOpen;\n' + s.vertexShader.replace('#include <begin_vertex>', swing + 'vec3 transformed = rp;'); return; }
    s.vertexShader = RINGLIGHT + 'attribute float aMat; attribute vec2 aHinge; uniform float uOpen; varying float vM; varying vec2 vR; varying vec4 vF; varying vec3 vP;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', swing + `vM = aMat; vR = uv; vP = position; float blade = step(.5, aHinge.y);
        vF = vec4(blade > .5 ? aHinge.x + uv.x * .62 : uv.x / 30. * 6.2831853, blade, blade > .5 ? aHinge.y - 1. : uv.x / 30., blade * uv.x);
        vRing = ringLight((modelMatrix * vec4(rp, 1.)).xyz); vec3 objectNormal = rn;`).replace('#include <begin_vertex>', 'vec3 transformed = rp;');
    s.fragmentShader = ENERGY + 'uniform sampler2D tRelief, tMetal; uniform float uHeat, uOpen, uClock, uWave; varying vec2 vRing; varying float vM; varying vec2 vR; varying vec4 vF; varying vec3 vP; vec3 gRel, gWear;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `gRel = texture2D(tRelief, vR).rgb; float isR = step(2.5, vM) * step(vM, 3.5), isD = step(.5, vM) * step(vM, 1.5), isE = step(1.5, vM) * step(vM, 2.5), isC = step(3.5, vM), B = vF.y, rad = length(vP.xy); float up = smoothstep(.12, .55, gRel.b);
        gWear = texture2D(tMetal, vec2(vF.x * 1.75, (rad + abs(vP.z)) * 5.)).rgb; float patina = smoothstep(.40, .72, texture2D(tMetal, vec2(vF.x * .55, vP.z * 1.6 + rad)).b + (gWear.b - .5) * .4);
        vec3 bronze = vec3(.072, .034, .014), aged = vec3(.46, .275, .092), antique = vec3(.60, .375, .13), polish = vec3(.98, .70, .28), verdigris = vec3(.045, .075, .062);
        float edge = B * smoothstep(.70, .97, vR.y) * (1. - isD), worn = (1. - B) * smoothstep(1.008, 1.019, rad);
        vec3 band = mix(aged, mix(bronze * 1.7, verdigris, .35), patina * .78 * (1. - worn)); band = mix(band, polish * .85, worn * .75);
        vec3 blade = mix(antique * (.80 + .40 * gWear.r), polish, edge); vec3 c = mix(band, blade, B);
        c = mix(c, mix(mix(bronze, verdigris, patina * .5), aged * 1.25, up * (1. - patina * .35)), isR); c = mix(c, bronze * (.9 + gWear.r * .6), isD); c = mix(c, bronze * .8, max(isE, isC)); c += polish * gWear.g * .16 * (1. - isE) * (1. - isC); diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.40, .66, patina) + (gWear.r - .5) * .12 - worn * .20, mix(.27 + (gWear.r - .5) * .34, .10, edge), B); roughnessFactor = mix(roughnessFactor, mix(.70, .34 + patina * .16, up), isR); roughnessFactor = mix(roughnessFactor, .48, isD); roughnessFactor = clamp(roughnessFactor + gWear.g * .16, .08, .95);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(1., .62, max(patina * (1. - B) * (1. - worn) * (1. - up * isR), isE));')
      .replace('#include <normal_fragment_maps>', 'if (isR > .5) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vR), s1 = dFdy(vR); vec3 T = normalize(q0 * s1.y - q1 * s0.y + 1e-6), B2 = normalize(q1 * s0.x - q0 * s1.x + 1e-6); vec2 k = gRel.rg * 2. - 1.; normal = normalize(normal + (T * k.x + B2 * k.y) * 1.25 * sign(s0.x * s1.y - s0.y * s1.x + 1e-9)); }')
      .replace('#include <emissivemap_fragment>', `/* the charge gathers at the first hinge, runs round the ring and out along each blade as it engages, then settles */
        float at = uWave * 2.1 - vF.z - vF.w * .55, front = uWave > 0. ? exp(-at * at * 26.) : 0., behind = uWave > 0. ? smoothstep(-.02, .16, at) : 0.; float run = .72 + .28 * sin(vF.x * 3. - uClock * 2.2); float lvl = .34 * run + uHeat * (.35 + .65 * behind) * run; float line = isC * smoothstep(.0, .12, vF.w) * smoothstep(1., .7, vF.w) * smoothstep(.0062, .0022, abs(rad - .972 + .02 * vF.w * vF.w)); isE *= mix(smoothstep(.0062, .0025, abs(rad - .969)), 1., B);
        vec3 hue = mix(BLUE, CYAN, clamp(front * .95 + max(0., uHeat - 2.2) * .3, 0., 1.)); totalEmissiveRadiance += hue * (isE * mix(1.5, .9, B) * (lvl + front * 2.2) + line * (.20 + uOpen * 1.15) * (lvl * 1.7 + front * 3.2) + isR * (1. - up) * .05 * (lvl + front * 3.));
        totalEmissiveRadiance += (diffuseColor.rgb * .8 + .02) * BLUE * vRing.x * mix(.10, .16, B); diffuseColor.rgb *= 1. - .35 * vRing.y;
        { float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); totalEmissiveRadiance += BLUE * f * mix(.07, .12, B) * clamp(.35 + normal.x * .8, 0., 1.); }`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + SAFE); };
  m.customProgramCacheKey = () => 'opening-ring' + (extra.depth ? '-depth' : ''); return m;
}
/* what the metal reflects: a dark room, one warm softbox, two cool strips behind */
function studio(renderer) {
  const s = new THREE.Scene(), own = []; const card = (w, h, x, y, z, hex, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); own.push(m); };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(vec3(.010, .016, .034), mix(vec3(.075, .070, .072), vec3(.030, .036, .055), smoothstep(.0, .8, h)), smoothstep(-.35, .15, h)), 1.); }' })); s.add(dome); own.push(dome);
  card(7, 5, -7, 8, 7, '#ffd9a0', 9); card(3, 8, -11, 1, 1, '#ffb45e', 2.6); card(5, 1.2, 3, 9, 6, '#fff0d8', 7); card(1.6, 11, 11, 2, -5, '#2f7dff', 3.2); card(1.2, 9, -9, 2, -9, '#2a63d8', 1.8); card(14, 1.0, 0, -5, 9, '#c98a45', 1.1);
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.02); p.dispose(); own.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); return rt;
}

export class Opening {
  constructor(tier, still, renderer) {
    this.renderer = renderer; this.tier = tier; this.still = still; this.group = new THREE.Group(); this.t = 0; this.running = false; this.locked = false; this.go = -1; this.hover = 0; this.rings = []; this.shine = 0; this.focus = 11; this.dead = false;
  }
  async load(onStep) {
    const lo = this.tier.detail < 0.8, D = this.dragon = new Dragon(lo ? 0.35 : 1, this.tier.shadows), tl = new THREE.TextureLoader(); const maps = Promise.all(['relief', 'metal'].map((f) => tl.loadAsync(`assets/dragon/${f}.webp`))); this.room = studio(this.renderer); const env = this.room.texture; await D.load(env); onStep(0.6); this.group.add(D.group);
    const [relief, metal] = this.maps = await maps; relief.wrapS = metal.wrapS = metal.wrapT = THREE.RepeatWrapping; relief.anisotropy = metal.anisotropy = 8;
    const geo = this.geo = ringGeometry(lo ? 0.2 : 1);
    for (let i = 0; i < 10; i++) { const u = { uOpen: { value: 0 }, uHeat: { value: 0.4 }, uClock: { value: 0 }, uWave: { value: 0 }, uSelf: { value: i }, uRg: D.u.uRg, uRn: D.u.uRn }, m = new THREE.Mesh(geo, ringMaterial(relief, metal, env, u)); m.frustumCulled = false; if (this.tier.shadows) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = ringMaterial(null, null, null, u, { depth: true }); } this.group.add(m); this.rings.push({ m, u, p: V(0, -40, 0), q: new THREE.Quaternion(), s: 0.01, roll: i, v: 0, spin: 0.4, last: V(0, -40, 0), trail: { pos: V(0, -40, 0), q: new THREE.Quaternion(), s: 0.01, roll: 0, speed: 0, near: 1 } }); }
    this.haze = this.rings.map((r, i) => { const h = new THREE.Mesh(HAZE, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uI: { value: i * 3.7 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: HAZE_FRAG })); h.layers.set(1); h.renderOrder = 6; h.frustumCulled = false; this.group.add(h); return h; });
    this.pearl = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uH: { value: 0 } },
      vertexShader: 'varying vec3 vN, vV, vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; vP = position; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vN, vV, vP; uniform float uT, uA, uH; float n3(vec3 p){ return sin(p.x * 1.7 + sin(p.y * 2.3 + uT * .5)) * sin(p.y * 1.9 + sin(p.z * 2.1 - uT * .4)) * sin(p.z * 1.6 + sin(p.x * 2.7 + uT * .3)); }
        void main(){ vec3 v = normalize(vV); float f = 1. - clamp(dot(normalize(vN), v), 0., 1.), c = n3(vP * 2.2) * .6 + n3(vP * 4.6 + 3.) * .4; float band = smoothstep(.02, .0, abs(c) - .015); vec3 col = vec3(.006, .010, .024) + vec3(.012, .050, .16) * smoothstep(-.2, .7, c) + vec3(.05, .34, 1.) * band * .20 * (1. + uH); col += vec3(.04, .32, 1.) * pow(max(f, 0.), 3.2) * (1.2 + uH * 1.2) + vec3(1., .70, .34) * pow(max(f, 0.), 9.) * 1.6; gl_FragColor = vec4(col, uA * (.90 + .1 * f)); ${SAFE} \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` })); this.pearl.renderOrder = 3; this.group.add(this.pearl);
    if (lo) this.group.traverse((o) => o.layers.set(1)); onStep(0.9);
  }
  /* the flight, for a wide or a tall window; `rest` is where the head comes to a stop, and the rest of the curve is the way out */
  layout(narrow, y) {
    if (this.narrow === narrow && this.path) return; this.narrow = narrow; this.y = y;
    const out = [V(0, y, narrow ? 7 : 5.8), V(0, y, 1), V(0, y + 0.2, -7), V(1.5, y + 2.6, -24), V(-1, y + 7, -48), V(0, y + 12, -80)];
    const wide = [V(16, 10, -74), V(-9, 11, -50), V(-6, 7.5, -30), V(5, 4.6, -17), V(5.6, 3.3, -7), V(2.6, 3.0, 1.2), V(0.5, 3.1, 6.9), V(-2.7, 2.9, 7.4), V(-6.6, 2.9, 3.2), V(-6.4, 4.9, -2.6), V(-2.2, 7.2, -4.4), V(2.6, 7.5, -4.2), V(5.9, 6.2, -2.4), V(6.2, 4.4, 0.6), V(4.15, 3.55, 3.4), V(1.7, 3.6, 6.4)];
    const tall = [V(12, 12, -74), V(-8, 12, -50), V(-4, 8, -30), V(3, 5, -17), V(3.4, 3.8, -7), V(1.4, 3.3, 0.6), V(0.1, 3.4, 6.2), V(-2.3, 3.0, 5.6), V(-3.2, 2.2, 0.6), V(-1.0, 1.7, -3.6), V(2.6, 3.2, -4.2), V(2.4, 5.8, -3.8), V(-1.0, 7.0, -3.4), V(-1.8, 7.4, -1.6), V(-0.5, 6.75, 1.0), V(1.2, 5.3, 5.0)];
    const pts = [...(narrow ? tall : wide), ...out], P = this.path = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); P.arcLengthDivisions = 900; const L = P.getLengths(), len = this.len = P.getLength(), at = (k) => L[Math.round((k / (pts.length - 1)) * 900)];
    this.scale = narrow ? 0.5 : 0.68; this.rest = at(14); const f = at(6) - 0.9; this.keys = [[-0.4, at(1.2)], [1.3, at(4)], [2.35, f], [3.05, f + 1.5], [4.2, at(9)], [LOCK - 0.25, this.rest], [99, this.rest]]; this.face = f;
  }
  along(t) { const K = this.keys; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const sl = (j) => { if (j <= 0) return (K[1][1] - K[0][1]) / (K[1][0] - K[0][0]); if (j >= K.length - 2) return 0; const a = (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), b = (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
    const [t0, d0] = K[i], [t1, d1] = K[i + 1], h = t1 - t0, u = clamp((t - t0) / h, 0, 1), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * d0 + (u3 - 2 * u2 + u) * h * sl(i) + (3 * u2 - 2 * u3) * d1 + (u3 - u2) * h * sl(i + 1); }
  start() { this.running = true; this.t = CUE; if (this.still) this.t = LOCK + 1; }
  hurry() { if (this.t < LOCK - 1.2) this.jump = true; }
  leave() { if (this.go < 0) this.go = 0; }

  /* ten nested bands turning about the pearl, like an armillary sphere; hovering ENTER brings them into one plane */
  slot(i, t, o) {
    const h = this.hover, k = this.narrow ? 0.62 : 1, a = i * 2.399 + t * 0.16 * (i % 2 ? -1 : 1), tilt = (0.20 + 0.075 * i + Math.sin(t * 0.5 + i) * 0.05) * (1 - h * 0.86); o.p.set(0, this.y, 0); o.q.setFromEuler(_e.set(Math.cos(a) * tilt - this.my * 0.16, Math.sin(a) * tilt + this.mx * 0.2, 0)); o.s = 1.10 * Math.pow(1.066, i) * k * (1 + h * 0.012 * i); return o;
  }
  update(dt, wall, cam, mx, my, over) {
    if (this.dead) return; const D = this.dragon; this.mx = mx; this.my = my; if (!this.running) { this.group.visible = false; return; } this.group.visible = true; if (!this.still) this.t += this.jump ? 0 : Math.min(wall, 0.1);
    if (this.jump) { this.t = LOCK - 1.2; this.jump = false; }
    const t = this.t, w = this.still ? 0 : t; if (this.go >= 0) this.go += Math.min(wall, 0.1); const g = Math.max(0, this.go);
    this.hover += ((this.go >= 0 ? 1 : over) - this.hover) * Math.min(1, dt * 5); this.shine = Math.max(0, this.shine - dt * 0.9);

    /* the dragon */
    const wind = g > 0 ? g * 1.2 + Math.pow(Math.max(0, g - 0.25), 2.5) * 15 : 0, d = this.along(t) + wind, k = this.scale; this.d = d;
    const seen = smoothstep(t, 1.9, 2.5) * (1 - smoothstep(t, 2.95, 3.4)), rest = smoothstep(t, 4.6, LOCK) * (1 - smoothstep(g, 0.15, 0.7)); _a.set(mx * 1.6, my * 1.0, 0).add(cam.position); if (rest > 0) _a.lerp(_b.set(0, this.y, 3), rest * 0.30 * (1 - Math.abs(mx) * 0.5)); _a.y -= 2.0 * seen + 1.3 * rest; D.look.subVectors(_a, D.head).normalize(); D.aim = Math.max(seen * 0.9, rest);
    D.jawTo = 0.07 + 0.36 * smoothstep(t, 2.05, 2.5) * (1 - smoothstep(t, 2.9, 3.5)) + 0.30 * smoothstep(g, 0.1, 0.5) + this.shine * 0.10; D.u.uGaze.value.set(clamp(mx, -1, 1) * 0.6, clamp(my, -1, 1) * 0.6);
    D.u.uGlow.value = 0.22 + 0.2 * Math.sin(w * 1.3) * 0.5 + this.shine * 1.2 + seen * 0.25 + this.hover * 0.35 + Math.min(1.5, g) * 0.7; D.u.uFlow.value = 0.85 + Math.min(1.2, wind * 0.05);
    D.pose(this.path, this.len, d, w, this.still ? 0 : dt, k, 1 - 0.55 * smoothstep(g, 0.1, 0.8)); D.group.visible = g < 3.1;
    /* a surge runs down the body as the rings let go, again when they lock, and on the way out */
    D.u.uSurge.value = g > 0 ? g * 16 - 2 : t > LOCK ? (t - LOCK) * 13 - 1 : t > LEAVE - 0.5 ? (t - LEAVE + 0.5) * 11 - 1 : t > 1.9 ? (t - 1.9) * 9 - 1 : -1;

    /* the rings */
    let lead = 0;
    for (let i = 0; i < 10; i++) {
      const r = this.rings[i], s = 3.0 + i * 1.05, t0 = LEAVE + i * STEP, u = clamp((t - t0) / TRAVEL, 0, 1), e = ease(u); D.at(s, _p, _q2); const worn = bodyRadius(s) * k * 1.32; this.slot(i, w, _o);
      if (u < 1 || g === 0) { r.p.lerpVectors(_p, _o.p, e); const lift = Math.sin(e * Math.PI), a = i * 2.4; r.p.x += Math.cos(a) * lift * (this.narrow ? 0.9 : 2.1); r.p.y += Math.sin(a) * lift * 1.1; r.p.z += lift * 2.4; r.q.copy(_q2).slerp(_o.q, smoothstep(e, 0.1, 0.95)); _q2.setFromAxisAngle(_z, lift * 0.9); r.q.multiply(_q2.setFromEuler(_e.set(Math.sin(e * TAU) * 0.55, Math.sin(e * Math.PI) * 1.5 * (i % 2 ? 1 : -1), 0))); r.s = lerp(worn, _o.s, e); }
      const lock = t - t0 - TRAVEL, hit = lock > 0 ? Math.exp(-lock * 2.6) : 0; if (u > 0) lead = Math.max(lead, u < 1 ? 1 : 0);
      let open = u > 0 && u < 1 ? Math.sin(Math.min(1, u * 1.15) * Math.PI) : 0; open = Math.max(open, i === 9 ? smoothstep(lock, 0.1, 0.9) * (0.46 + 0.08 * Math.sin(w * 0.9) + this.hover * 0.22) : 0);
      let heat = 0.35 + 0.25 * Math.max(0, Math.sin(w * 1.4 - i * 0.62)) + (u > 0 && u < 1 ? 1.4 : 0) + hit * 1.5 + this.hover * 0.25, spin = 0.28 + (u > 0 && u < 1 ? 5.5 * Math.sin(u * Math.PI) : 0) + hit * 2 + this.hover * 0.7;
      if (g > 0) { /* the passage: the rings draw out along the way through, open their blades and spin up as the dragon goes by */
        const q = ease(clamp((g - i * 0.02) / 0.75, 0, 1)), z = lerp(4.2, -13, i / 9), pass = Math.exp(-Math.pow((D.head.z - z) / 2.6, 2)); _c.set(0, this.y + Math.max(0, -z - 6) * 0.04, z); r.p.copy(_o.p).lerp(_c, q); r.q.copy(_o.q).slerp(_q2.identity(), q); r.s = lerp(_o.s, (this.narrow ? 1.25 : 1.75) + pass * 0.25, q); open = Math.max(open * (1 - q), smoothstep(g, 0.25 + i * 0.03, 0.9 + i * 0.03)); heat = 0.8 + q * 0.5 + pass * 1.7; spin = 1 + q * 7 + pass * 8;
        const gone = smoothstep(g, 1.75 + i * 0.05, 2.7 + i * 0.05); r.p.z -= gone * gone * 60; r.p.y += gone * gone * 9; r.s *= 1 - gone * 0.75; if (gone >= 1) r.s = 0.0001; }
      r.spin += (spin - r.spin) * Math.min(1, dt * 7); if (!this.still) r.roll += r.spin * dt * (i % 2 ? -1 : 1); const v = r.p.distanceTo(r.last) / Math.max(dt, 0.004); r.v += (Math.min(v, 14) - r.v) * Math.min(1, dt * 10); r.last.copy(r.p); r.free = u > 0.02;
      r.u.uOpen.value += (open - r.u.uOpen.value) * (this.still ? 1 : Math.min(1, dt * 9)); r.u.uHeat.value = heat; r.u.uWave.value = g > 0 ? Math.min(1.2, Math.max(0, g - i * 0.03) * 1.1) : u > 0 ? (u < 1 ? u * 1.0 : 1 + Math.min(0.3, lock * 0.5)) : 0; r.u.uWave.value = r.u.uWave.value >= 1.19 || (g === 0 && lock > 0.6) ? 1.6 : r.u.uWave.value; r.u.uClock.value = w; r.m.position.copy(r.p); r.m.quaternion.copy(r.q).multiply(_q2.setFromAxisAngle(_z, r.roll)); r.m.scale.setScalar(Math.max(0.0001, r.s));
      D.u.uRg.value[i].set(r.p.x, r.p.y, r.p.z, r.s); _n.set(0, 0, 1).applyQuaternion(r.q); D.u.uRn.value[i].set(_n.x, _n.y, _n.z, r.s > 0.01 ? (u > 0 && lock < 0.6) || g > 0 ? Math.min(2.2, heat) * 0.55 : 0.16 : 0);
      const T = r.trail; T.pos.copy(r.p); T.q.copy(r.q); T.s = r.s; T.roll = r.roll * 0.22; T.speed = r.free ? r.v * 0.5 : 0; T.near = !r.free;
      const z = this.haze[i], hu = z.material.uniforms; hu.uK.value += ((r.free ? clamp(r.v * 0.09, 0, 1) * 0.5 + hit * 0.35 : 0.16 * smoothstep(D.head.z, -40, -12)) * (g > 1.6 ? Math.max(0, 1 - (g - 1.6) * 1.5) : 1) - hu.uK.value) * Math.min(1, dt * 6); hu.uT.value = w; z.visible = hu.uK.value > 0.01; z.position.copy(r.p); z.quaternion.copy(cam.quaternion); z.scale.setScalar(Math.max(0.001, r.s * 2.6));
    }
    /* the pearl wakes when the last ring closes */
    const pk = smoothstep(t, LOCK - 0.9, LOCK + 0.3) * (1 - smoothstep(g, 0.1, 0.55)); this.pearl.visible = pk > 0.002; this.pearl.position.set(0, this.y, 0); this.pearl.scale.setScalar((this.narrow ? 0.62 : 1) * (0.7 + 0.25 * pk)); const pu = this.pearl.material.uniforms; pu.uT.value = w; pu.uA.value = pk; pu.uH.value = this.hover + this.shine;
    if (!this.locked && t >= LOCK) { this.locked = true; this.lockAt = t; this.shine = this.still ? 0 : 1; if (this.onLock) this.onLock(); }
    this.focus = lerp(cam.position.distanceTo(D.head) - 0.4 * k, cam.position.distanceTo(_a.set(0, this.y, 0.8)), smoothstep(t, 3.4, 4.6)); this.moving = lead;
  }
  /* what the camera would like to look at */
  view(t, p, l, n) { const D = this.dragon, v = this.t, near = smoothstep(v, 1.5, 2.4) * (1 - smoothstep(v, 3.1, 4.6)), far = 1 - smoothstep(v, 0.4, 1.9); if (!this.running || this.still) return; p.x += -1.1 * near + far * 1.2; p.y += 0.45 * near - far * 1.0; p.z -= near * (n ? 0.4 : 1.7); _a.copy(D.head); _a.y -= 0.28; _a.clamp(_lo, _hi); l.lerp(_a, Math.max(near * (n ? 0.9 : 0.86) + far * 0.18, n ? 0.85 * (1 - smoothstep(v, 2.6, 3.4)) : 0)); }
  dispose() { if (this.dead) return; this.dead = true; if (this.dragon) this.dragon.dispose(); this.rings.forEach((r) => r.m.material.dispose()); if (this.geo) this.geo.dispose(); this.haze && this.haze.forEach((h) => h.material.dispose()); this.rings.forEach((r) => r.m.customDepthMaterial && r.m.customDepthMaterial.dispose()); if (this.maps) this.maps.forEach((q) => q.dispose()); if (this.room) this.room.dispose(); if (this.pearl) { this.pearl.geometry.dispose(); this.pearl.material.dispose(); } this.group.removeFromParent(); }
}
const HAZE = new THREE.PlaneGeometry(2, 2), HAZE_FRAG = `varying vec2 vU; uniform float uK, uT, uI; float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + 1.), f.x), f.y); }
  void main(){ float r = length(vU); float n = ns(vU * 2.4 + vec2(uT * .22 + uI, uI)) * .6 + ns(vU * 5.3 - vec2(uT * .3, uI)) * .4; float k = smoothstep(1., .15, r) * smoothstep(.28, .85, n) * uK; gl_FragColor = vec4(vec3(.045, .13, .32) * k, 1.); }`;
const _n = V(0, 0, 1), _a = V(0, 0, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _p = V(0, 0, 0), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _z = V(0, 0, 1), _o = { p: V(0, 0, 0), q: new THREE.Quaternion(), s: 1 }, _lo = V(-6, 1, -30), _hi = V(6, 8, 7);

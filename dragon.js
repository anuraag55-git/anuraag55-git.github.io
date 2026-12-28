/* The celestial dragon of the opening. An original design, sculpted and baked in Blender (see blender/).
   One spline rig bends everything: head, body, legs, crest, mane and whiskers are modelled in a straight
   rest pose along Z, and the vertex shader wraps them around the same spine, so nothing can come apart. */
import * as THREE from 'three';
import { mergeGeometries } from './vendor/three/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils, TAU = Math.PI * 2;
const N = 144, L = 31;                              // spine samples, body length in model units
const EYE = V(0.29, 0.35, 0.904), EYE_R = 0.122, JAW = V(0, -0.13, 0.42);
/* one bad pixel would spread through the bloom, so none may leave a shader */
export const SAFE = 'if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(0., 0., 0., 1.); gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., 24.);\n';
/* energy shared by the dragon, the blades and the bands: electric blue, with cyan only at the peak */
export const ENERGY = 'const vec3 BLUE = vec3(.035, .30, 1.), CYAN = vec3(.34, .93, 1.);\n';
/* light the ten rings throw on whatever they pass (x), and the soft contact shade under them (y) */
export const RINGLIGHT = `uniform vec4 uRg[10]; uniform vec4 uRn[10]; uniform float uSelf; varying vec2 vRing;
vec2 ringLight(vec3 p){ vec2 s = vec2(0.); for (int i = 0; i < 10; i++) { if (abs(float(i) - uSelf) < .5) continue; vec3 d = p - uRg[i].xyz; float h = dot(d, uRn[i].xyz), r = length(d - uRn[i].xyz * h) - uRg[i].w, q = h * h + r * r; s += vec2(uRn[i].w * exp(-q * 16.), exp(-q * 55.)); } return min(s, vec2(1.6, 1.)); }
`;
const RIM = `vec3 rimAt(vec3 n, vec3 v, float k){ float f = pow(1. - clamp(dot(n, v), 0., 1.), 3.); return BLUE * f * k * clamp(.35 + n.x * .75 + n.y * .35, 0., 1.4); }\n`;
const OUT = SAFE + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

const RIG = /* glsl */`
uniform highp sampler2D uSpine; uniform float uScale, uT; attribute float aRef;
vec3 qrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void spineAt(float z, out vec3 o, out vec4 q){ float s = clamp(-z / ${L.toFixed(1)}, 0., 1.) * ${(N - 1).toFixed(1)}; int i = int(floor(s)); int j = min(i + 1, ${N - 1}); float f = s - float(i); o = mix(texelFetch(uSpine, ivec2(i, 0), 0).xyz, texelFetch(uSpine, ivec2(j, 0), 0).xyz, f); q = normalize(mix(texelFetch(uSpine, ivec2(i, 1), 0), texelFetch(uSpine, ivec2(j, 1), 0), f)); }
vec3 gN; vec3 bend(vec3 p, vec3 n, float ref){ vec3 o; vec4 q; spineAt(ref, o, q); gN = qrot(q, n); return o + qrot(q, vec3(p.xy, p.z - ref)) * uScale; }`;

/* body profile, in model units, by distance from the skull */
const radius = (s) => { const k = s / L; return lerp(0.53, 0.63, smoothstep(s, 0, 7)) * (1 - 0.94 * Math.pow(smoothstep(k, 0.36, 1), 1.15)) + 0.012; };

export class Dragon {
  constructor(detail = 1, shadows = false) {
    this.shadows = shadows;
    this.group = new THREE.Group(); this.detail = detail; this.t = 0; this.jaw = 0.1; this.jawTo = 0.1; this.look = V(0, 0, 1); this.aim = 0; this.blink = 0; this.nextBlink = 2.5;
    this.data = new Float32Array(N * 2 * 4); this.tex = new THREE.DataTexture(this.data, N, 2, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    this.u = { uSpine: { value: this.tex }, uScale: { value: 1 }, uT: { value: 0 }, uJaw: { value: 0 }, uGlow: { value: 0 }, uFlow: { value: 1 }, uGaze: { value: new THREE.Vector2() }, uLid: { value: 0 }, uSurge: { value: -1 }, uSelf: { value: -1 }, uRg: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uRn: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 1, 0)) } };
    this.P = Array.from({ length: N }, () => V(0, 0, 0)); this.head = V(0, 0, 0); this.headQ = new THREE.Quaternion(); this.fwd = V(0, 0, 1);
  }
  async load(env, base = 'assets/dragon/') {
    this.env = env;
    const tl = new THREE.TextureLoader(), tx = (f, srgb, rep) => tl.loadAsync(base + f).then((t) => { t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
    const [glb, col, nrm, orm, sn, sm] = await Promise.all([import('./assets/dragon/mesh.js'), tx('head-color.webp', true), tx('head-normal.webp'), tx('head-orm.webp'), tx('scale-normal.webp', false, true), tx('scale-mask.webp', false, true)]);
    const g = {}, raw = Uint8Array.from(atob(glb.data), (c) => c.charCodeAt(0)).buffer;
    for (const [name, m] of Object.entries(glb.parts)) { const q = new Uint16Array(raw, m.p, m.n * 3), uq = new Uint16Array(raw, m.u, m.n * 2), nq = new Int8Array(raw, m.m, m.n * 3), P = new Float32Array(m.n * 3), geo = g[name] = new THREE.BufferGeometry(); for (let i = 0; i < P.length; i++) P[i] = q[i] / 65535 * m.sz[i % 3] + m.lo[i % 3];
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nq, (v) => v / 127), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uq, (v) => v / 65535), 2)); geo.setIndex(Array.from(new Uint16Array(raw, m.i, m.k))); }
    const skin = this.rig(new THREE.MeshStandardMaterial({ map: col, normalMap: nrm, normalScale: new THREE.Vector2(1.15, 1.15), roughnessMap: orm, metalnessMap: orm, aoMap: orm, aoMapIntensity: 1.1, roughness: 1, metalness: 1, envMapIntensity: 1.25, side: THREE.DoubleSide }), 'head', { frag: headFrag });
    const rigid = (q) => { const p = q.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = Math.min(0, p.getZ(i)); q.setAttribute('aRef', new THREE.BufferAttribute(a, 1)); return q; };
    const swing = (q, v) => { q.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(v), 1)); return q; };
    const clean = (q) => { for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'aRef', 'aPart'].includes(k)) q.deleteAttribute(k); return q; };
    /* legs: two pairs, right side mirrored */
    const legs = []; [[6.0, 1.36, 0], [17.5, 1.20, 2.1]].forEach(([s, k, ph]) => [-1, 1].forEach((side) => { const r = radius(s), q = mergeGeometries([clean(g.leg.clone()), clean(g.talons.clone())]), p = q.attributes.position, n = q.attributes.normal, ref = new Float32Array(p.count).fill(-s), part = new Float32Array(p.count).fill(2 + ph + (side > 0 ? 1.4 : 0));
      for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) * k * side, p.getY(i) * k, p.getZ(i) * k); n.setX(i, n.getX(i) * side); } if (side < 0) { const ix = q.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; }
      const off = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) off.set([side * r * 0.50, -r * 0.30, 0], i * 3); q.setAttribute('aRef', new THREE.BufferAttribute(ref, 1)); q.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); q.setAttribute('aOff', new THREE.BufferAttribute(off, 3)); legs.push(q); }));
    const heads = [['skull', 0], ['horns', 0], ['ears', 0.5], ['teethU', 0], ['jaw', 1], ['teethL', 1]].map(([k, v]) => { const q = swing(rigid(clean(g[k])), v); q.setAttribute('aOff', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3), 3)); return q; });
    this.add(mergeGeometries([...heads, ...legs]), skin, 'head');
    this.add(this.bodyGeo(), this.bodyMat(sn, sm), 'body'); this.add(this.crestGeo(), this.crestMat(), 'crest'); this.add(this.maneGeo(), this.maneMat()); this.add(this.whiskerGeo(), this.whiskerMat()); this.eyes();
    return this;
  }
  add(geo, mat, cast) { if (this.env && mat.isMeshStandardMaterial) mat.envMap = this.env; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; if (cast && this.shadows) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.rig(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), cast, { depth: true, key: 'depth' }); } this.group.add(m); return m; }

  /* patch a standard material so its vertices follow the spine */
  rig(m, kind, extra = {}) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, extra.uniforms || {});
      const pre = { head: 'varying vec4 vRest; attribute float aPart; attribute vec3 aOff; uniform float uJaw;', hair: 'attribute vec4 aHair; attribute vec3 aDir; uniform float uFlow; varying vec4 vHair;', body: 'varying float vRef; varying float vBelly; attribute float aBelly;', crest: 'attribute vec2 aFin; varying vec2 vFin; uniform float uFlow;' }[kind];
      const move = {
        head: `vec3 rp = position, rn = normal; vRest = vec4(position, aPart);
          if (aPart > .9 && aPart < 1.1) { float c = cos(uJaw), sn = sin(uJaw); vec3 d = rp - vec3(0., ${JAW.y}, ${JAW.z}); rp = vec3(d.x, d.y * c - d.z * sn, d.y * sn + d.z * c) + vec3(0., ${JAW.y}, ${JAW.z}); rn = vec3(rn.x, rn.y * c - rn.z * sn, rn.y * sn + rn.z * c); }
          else if (aPart > .4 && aPart < .6) { float w = sin(uT * 1.3) * .10 + sin(uT * 3.1) * .03; w *= smoothstep(.4, 1., abs(rp.x)); rp.z += w; rp.y += w * .5; }
          else if (aPart > 1.5) { float a = sin(uT * 1.15 + aPart * 1.7) * .22 + 1.22, c = cos(a), sn = sin(a); rp = vec3(rp.x, rp.y * c - rp.z * sn, rp.y * sn + rp.z * c); rn = vec3(rn.x, rn.y * c - rn.z * sn, rn.y * sn + rn.z * c); rp += aOff; rp.z += aRef; }`,
        body: 'vec3 rp = position, rn = normal; vBelly = aBelly; vRef = -aRef;',
        crest: 'vec3 rp = position, rn = normal; vFin = aFin; { float w = aFin.x * aFin.x; rp.x += sin(uT * 2.2 + aRef * 1.7) * .10 * w * uFlow; }',
        hair: `vec3 rp = position, rn = normal; vHair = aHair; { float t = aHair.x, w = t * t * uFlow; vec3 sd = normalize(cross(aDir, vec3(0., 0., 1.)) + vec3(1e-4)); float ph = aHair.y; rp += aDir * (sin(uT * 2.1 - t * 4.2 + ph) * .20 + sin(uT * 3.7 - t * 7. + ph * 2.3) * .07) * w * aHair.w + sd * (cos(uT * 1.7 - t * 3.6 + ph * 1.7) * .22) * w * aHair.w; }`
      }[kind];
      const bendTo = `\n float rf = ${kind === 'head' ? 'aRef' : 'min(rp.z, 0.)'}; vec3 bentP = bend(rp, rn, rf);`;
      if (extra.depth) { s.vertexShader = RIG + '\n' + pre + '\n' + s.vertexShader.replace('#include <begin_vertex>', move + bendTo + ' vec3 transformed = bentP;'); return; }
      s.vertexShader = RIG + RINGLIGHT + '\n' + pre + '\n' + s.vertexShader
        .replace('#include <beginnormal_vertex>', move + bendTo + ' vRing = ringLight(bentP); vec3 objectNormal = gN;')
        .replace('#include <begin_vertex>', 'vec3 transformed = bentP;');
      if (extra.frag) s.fragmentShader = extra.frag(s.fragmentShader); s.fragmentShader = ENERGY + RIM + `varying vec2 vRing; uniform float uSurge${kind === 'head' || kind === 'body' ? ', uT' : ''};\n` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += (diffuseColor.rgb * .8 + .03) * BLUE * vRing.x * .9 + rimAt(normal, normalize(vViewPosition), ${{ hair: '.16', crest: '.22' }[kind] || '.20'}); diffuseColor.rgb *= 1. - .55 * vRing.y;`); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + SAFE);
    };
    m.customProgramCacheKey = () => 'dragon-' + kind + (extra.key || ''); return m;
  }

  bodyGeo() {
    const S = Math.round(260 + 260 * this.detail), R = Math.round(26 + 22 * this.detail), pos = [], nor = [], uv = [], bel = [], idx = [], ref = []; let v = 0;
    for (let i = 0; i <= S; i++) {
      const s = -0.42 + (L + 0.42) * (i / S), r = radius(Math.max(0, s)); if (i) v += ((L + 0.42) / S) / r;
      for (let j = 0; j <= R; j++) { const a = (j / R) * TAU - Math.PI / 2, c = Math.cos(a), n = Math.sin(a), ridge = Math.exp(-((a - Math.PI / 2) ** 2) / 0.05) * 0.10, by = n < 0 ? 0.90 : 1.06; pos.push(c * r * 0.93, n * r * by + ridge * r, -s); const l = Math.hypot(c / 0.93, n / by); nor.push(c / 0.93 / l, n / by / l, 0); uv.push((j / R) * 6, v * 1.02); bel.push(smoothstep(-n, 0.70, 0.86)); ref.push(-s); }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aBelly', new THREE.Float32BufferAttribute(bel, 1)); g.setAttribute('aRef', new THREE.Float32BufferAttribute(ref, 1)); g.setIndex(idx); return g;
  }
  bodyMat(normal, mask) {
    const m = new THREE.MeshStandardMaterial({ normalMap: normal, normalScale: new THREE.Vector2(1.25, 1.25), roughness: 0.4, metalness: 0.4, envMapIntensity: 1.25, side: THREE.DoubleSide });
    return this.rig(m, 'body', { uniforms: { tMask: { value: mask } }, key: 'b', frag: (f) => 'uniform sampler2D tMask; uniform float uGlow; varying float vBelly; varying float vRef;\n' + f
      .replace('#include <color_fragment>', `vec3 k = texture2D(tMask, vNormalMapUv).rgb; float pl = fract(vNormalMapUv.y * 2.2); float plate = smoothstep(0., .16, pl) * smoothstep(1., .82, pl);
        float up = smoothstep(.36, .76, k.g); vec3 back = mix(vec3(.045, .020, .008), mix(vec3(.40, .215, .058), vec3(.60, .345, .098), k.b), up); vec3 gold = vec3(.92, .60, .19); float ridge = smoothstep(.55, .95, 1. - abs(fract(vNormalMapUv.x / 6.) - .5) * 5.); back = mix(back, gold, clamp(k.r * .42 + ridge * up * .55, 0., 1.));
        vec3 bely = mix(vec3(.10, .052, .022), vec3(.52, .40, .235), plate); diffuseColor.rgb = mix(back, bely, vBelly);`)
      .replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP_TANGENTSPACE\n vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; mapN.xy *= normalScale * (1. - vBelly * .92); { float q = fract(vNormalMapUv.y * 2.2); mapN.y += vBelly * (smoothstep(.2, 0., q) - smoothstep(.8, 1., q)) * .7; } normal = normalize(tbn * mapN);\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(.56 - .17 * k.g + (k.b - .5) * .22 + .07 * sin(vNormalMapUv.y * 1.7 + vNormalMapUv.x * 2.3), .46, vBelly), .2, .9);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(.82 + .18 * k.g, .35, vBelly);')
      .replace('#include <emissivemap_fragment>', BODY_ENERGY + '#include <emissivemap_fragment>') });
  }
  /* flame-shaped fins along the spine, tallest over the shoulders */
  crestGeo() {
    const G = [], n = Math.round(46 + 26 * this.detail); for (let i = 0; i < n; i++) { const k = i / (n - 1), s = 0.55 + Math.pow(k, 1.04) * (L - 2.0), r = radius(s), h = (0.30 + 0.34 * Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5)) * Math.pow(1 - k * 0.8, 0.8) * (0.88 + 0.24 * Math.sin(i * 2.4)), w = (L / n) * 1.25, p = [], nn = [], f = [], ix = [], rows = 7;
      for (let a = 0; a <= rows; a++) { const t = a / rows, lean = Math.pow(t, 1.5) * h * 1.15, wd = w * (1 - Math.pow(t, 1.4)) * 0.5, th = 0.035 * (1 - t) * (0.6 + r); [[0, wd], [th, 0], [0, -wd * 0.9], [-th, 0]].forEach(([x, z], q) => { p.push(x, r * 1.12 + t * h - 0.05, -s + z - lean); nn.push([0.05, 1, 0.05, -1][q], 0.15, [1, 0, -1, 0][q]); f.push(t, k); }); }
      for (let a = 0; a < rows; a++) for (let q = 0; q < 4; q++) { const A = a * 4 + q, B = a * 4 + ((q + 1) % 4); ix.push(A, B, A + 4, A + 4, B, B + 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('aFin', new THREE.Float32BufferAttribute(f, 2)); g.setAttribute('aRef', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3).fill(-s), 1)); g.setIndex(ix); G.push(g); }
    return mergeGeometries(G);
  }
  crestMat() { return this.rig(new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.9, side: THREE.DoubleSide, envMapIntensity: 1.2 }), 'crest', { frag: (f) => 'varying vec2 vFin; uniform float uGlow;\n' + f.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vec3(.06, .028, .012), mix(vec3(.36, .20, .06), vec3(.92, .62, .22), smoothstep(.55, 1., vFin.x)), smoothstep(.05, .7, vFin.x));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += BLUE * pow(max(vFin.x, 0.), 3.) * uGlow * .35;') }); }

  /* mane, beard, elbow and tail tufts: tapered locks, each a curved strip of fine strands */
  maneGeo() {
    let sd = 7; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; const pos = [], nor = [], hair = [], dir = [], ref = [], idx = []; const K = 12;
    const lock = (root, out, len, wid, ph, lift = 0.35, stiff = 1, seat = 0) => {
      const o = pos.length / 3, D = out.clone().normalize(), side = V(0, 0, 1).cross(D).normalize(); if (side.lengthSq() < 0.1) side.set(1, 0, 0); const curl = (R() - 0.5) * 0.5, sh = R();
      for (let i = 0; i <= K; i++) { const t = i / K, w = wid * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.8) * Math.PI * 0.5)) * Math.pow(1 - t, 0.62) + 0.002, up = lift * len * (1 - Math.pow(1 - t, 2.2)) * (1 - 0.55 * t), c = root.clone().addScaledVector(D, up).addScaledVector(side, curl * len * t * t).add(V(0, seat * t, -len * Math.pow(t, 1.15)));
        for (let q = 0; q < 3; q++) { const e = q - 1, bow = (1 - Math.abs(e)) * w * 0.35; pos.push(c.x + side.x * e * w + D.x * bow, c.y + side.y * e * w + D.y * bow, c.z); const n = D.clone().addScaledVector(side, e * 0.75).add(V(0, 0, 0.18)).normalize(); nor.push(n.x, n.y, n.z); hair.push(t, ph, e + sh * 10 * 4, stiff); dir.push(D.x, D.y, D.z); ref.push(Math.min(0, c.z)); } }
      for (let i = 0; i < K; i++) for (let q = 0; q < 2; q++) { const a = o + i * 3 + q; idx.push(a, a + 3, a + 1, a + 3, a + 4, a + 1); }
    };
    const ring = (a, s, k = 1) => { const r = radius(Math.max(0, s)); return V(Math.cos(a) * r * 0.93 * k, Math.sin(a) * r * 1.05 * k + (s < 0 ? 0.1 : 0), -s); }, d = 0.45 + 0.55 * this.detail;
    for (let i = 0; i < 190 * d; i++) { const s = -0.12 + Math.pow(R(), 1.25) * 3.9, a = Math.PI / 2 + (R() - 0.5) * lerp(3.3, 1.3, smoothstep(s, 0, 3.4)), p = ring(a, s, 0.94); lock(p, V(p.x, p.y + 0.25, 0), 1.15 + R() * 1.35 - s * 0.10, 0.095 + R() * 0.075, a * 2 + s * 1.3 + R(), 0.42 + R() * 0.34); }
    for (let i = 0; i < 62 * d; i++) { const sgn = i % 2 ? 1 : -1, a = -0.95 + R() * 1.5, p = V(sgn * (0.40 + 0.05 * R()) * Math.cos(a * 0.8), Math.sin(a) * 0.42 + 0.04, 0.34 - R() * 0.42); lock(p, V(sgn, Math.sin(a) * 0.8, 0), 0.8 + R() * 0.85, 0.075 + R() * 0.05, a * 2 + R() * 1.5 + sgn, 0.55 + R() * 0.3); }
    for (let i = 0; i < 26 * d; i++) { const z = 1.72 - R() * 0.95, x = (R() - 0.5) * 0.24; lock(V(x, -0.36, z), V(x * 1.6, -1, 0), 0.45 + R() * 0.75, 0.045 + R() * 0.03, R() * 2 + 5, 0.40, 1.1, -0.1); }
    for (let i = 0; i < 10 * d + 4; i++) { const sgn = i % 2 ? 1 : -1; lock(V(sgn * (0.33 + 0.05 * R()), 0.60 + 0.03 * R(), 0.74 - 0.3 * R()), V(sgn * 0.8, 1, 0), 0.40 + R() * 0.35, 0.04, R() * 3, 0.45); }
    for (let i = 0; i < 66 * d; i++) { const s = L - 3.4 + R() * 3.2, a = R() * TAU, p = ring(a, s, 0.7); lock(p, V(p.x * 3, p.y * 3 + 0.12, 0), 1.0 + R() * 1.7, 0.085 + R() * 0.07, a + R(), 0.30 + R() * 0.22); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aHair', new THREE.Float32BufferAttribute(hair, 4)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aRef', new THREE.Float32BufferAttribute(ref, 1)); g.setIndex(idx); return g;
  }
  maneMat() {
    return this.rig(new THREE.MeshStandardMaterial({ roughness: 0.46, metalness: 0.35, side: THREE.DoubleSide, envMapIntensity: 1.1, alphaTest: 0.5 }), 'hair', { frag: (f) => `varying vec4 vHair; uniform float uGlow; float hh(float n){ return fract(sin(n * 127.1) * 43758.5); } float hn(float x){ float i = floor(x), q = fract(x); return mix(hh(i), hh(i + 1.), q * q * (3. - 2. * q)); }\n` + f
      .replace('#include <color_fragment>', `float t = vHair.x, sid = floor((vHair.z + 1.) / 4.), e = vHair.z - sid * 4.; float fine = hn(e * 9. + sid * 31. + t * 1.2) * .6 + hn(e * 21. + sid * 57.) * .4; float edge = 1. - abs(e); diffuseColor.a = step(t * t * .95, fine * (.35 + edge * 1.1) + .12);
        vec3 c = mix(vec3(.030, .015, .009), vec3(.135, .070, .028), smoothstep(0., .5, t)); c = mix(c, vec3(.40, .245, .095), smoothstep(.4, .95, t)); c = mix(c, vec3(.88, .60, .24), step(.80, hh(sid * 3.7)) * .7); diffuseColor.rgb = c * (.18 + pow(fine, 1.6) * 1.9);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += BLUE * pow(max(vHair.x, 0.), 2.4) * (.02 + uGlow * .22) * fine;') });
  }
  whiskerGeo() {
    const G = [], tube = (pts, r0, ph, stiff) => { const c = new THREE.CatmullRomCurve3(pts), S = 44, g = new THREE.TubeGeometry(c, S, 1, 6), p = g.attributes.position, n = g.attributes.normal, h = [], d = [], rf = []; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 7) / S, r = r0 * Math.pow(1 - t, 0.75) + 0.0035; p.setXYZ(i, p.getX(i) + n.getX(i) * (r - 1), p.getY(i) + n.getY(i) * (r - 1), p.getZ(i) + n.getZ(i) * (r - 1)); h.push(t, ph, 0, stiff); d.push(Math.sign(pts[1].x) * 0.7, 0.7, 0); rf.push(0); } g.setAttribute('aHair', new THREE.Float32BufferAttribute(h, 4)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(d, 3)); g.setAttribute('aRef', new THREE.Float32BufferAttribute(rf, 1)); g.deleteAttribute('uv'); G.push(g); };
    [-1, 1].forEach((s) => { tube([V(s * 0.17, 0.12, 1.66), V(s * 0.40, 0.09, 1.86), V(s * 0.72, 0.12, 1.86), V(s * 1.04, 0.24, 1.58), V(s * 1.26, 0.40, 1.05), V(s * 1.36, 0.42, 0.35), V(s * 1.44, 0.24, -0.45), V(s * 1.62, 0.16, -1.25), V(s * 1.82, 0.42, -2.05), V(s * 1.80, 0.86, -2.8)], 0.034, s * 0.8, 2.3); tube([V(s * 0.14, -0.26, 1.50), V(s * 0.27, -0.40, 1.58), V(s * 0.44, -0.58, 1.46), V(s * 0.58, -0.70, 1.12), V(s * 0.66, -0.70, 0.66), V(s * 0.78, -0.70, 0.16), V(s * 0.98, -0.84, -0.36)], 0.022, s * 0.8 + 2, 1.7); });
    return mergeGeometries(G);
  }
  whiskerMat() { return this.rig(new THREE.MeshStandardMaterial({ color: 0xd9a34a, roughness: 0.3, metalness: 0.75, envMapIntensity: 1.4 }), 'hair', { key: 'w', frag: (f) => 'varying vec4 vHair; uniform float uGlow;\n' + f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += BLUE * vHair.x * vHair.x * (.03 + uGlow * .45);') }); }

  eyes() {
    const G = [-1, 1].map((s) => { const g = new THREE.SphereGeometry(EYE_R, 40, 28), n = g.attributes.position.count; g.translate(EYE.x * s, EYE.y, EYE.z); g.setAttribute('aRef', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(n).fill(s), 1)); return g; });
    this.add(mergeGeometries(G), new THREE.ShaderMaterial({ uniforms: this.u,
      vertexShader: RIG + 'attribute float aSide; varying vec3 vL, vN, vW; varying float vS; void main(){ vL = normal; vS = aSide; vec3 p = bend(position, normal, 0.); vN = gN; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: `varying vec3 vL, vN, vW; varying float vS; uniform vec2 uGaze; uniform float uLid, uGlow, uT; float h(float n){ return fract(sin(n * 91.7) * 4375.5); }
        void main(){ vec3 l = normalize(vL); vec3 ax = normalize(vec3(vS * .80 + uGaze.x * .30, .04 + uGaze.y * .22, .62)); float a = acos(clamp(dot(l, ax), -1., 1.)); vec3 sx = normalize(cross(vec3(0., 1., 0.), ax)), sy = cross(ax, sx); vec2 q = vec2(dot(l, sx), dot(l, sy));
          float an = atan(q.y, q.x), r = a / .78; float fib = .6 + .4 * sin(an * 46. + h(floor(an * 9.)) * 6.) ; vec3 iris = mix(vec3(1.4, .62, .10), vec3(.55, .13, .02), smoothstep(.25, 1., r)) * fib; iris += vec3(1.6, 1.0, .35) * smoothstep(.55, .30, r) * .5;
          float pup = smoothstep(.035, 0., abs(q.x) - .075 * (1. - smoothstep(.0, .52, abs(q.y)))) * step(abs(q.y), .52); vec3 c = mix(iris, vec3(.004), pup); c = mix(c, vec3(.05, .025, .02), smoothstep(.86, 1.02, r));
          vec3 v = normalize(cameraPosition - vW), n = normalize(vN); vec3 rf = reflect(-v, n); c += vec3(1., .93, .8) * pow(max(dot(rf, normalize(vec3(.5, .8, .6))), 0.), 90.) * 3. + vec3(.35, .45, 1.) * pow(1. - max(dot(n, v), 0.), 3.) * .35; c *= .75 + uGlow * .7;
          float lid = l.y - mix(.62, -.75, uLid); c = mix(c, vec3(.13, .072, .024) * (1. + 1.4 * smoothstep(.0, .5, l.y)), smoothstep(-.02, .02, lid)); c *= smoothstep(-.95, -.35, l.y) * .6 + .4; gl_FragColor = vec4(c, 1.); ${OUT} }` }));
  }

  /* lay the spine along a path: `d` is how far the head has travelled along it */
  pose(path, len, d, t, dt, scale, sway = 1) {
    const step = (L * scale) / (N - 1), P = this.P, up = _u.set(0, 1, 0); this.t += dt; this.u.uT.value = this.t; this.u.uScale.value = scale;
    for (let i = 0; i < N; i++) { const s = i * step, q = (d - s) / len; if (q < 0) { path.getPointAt(0, P[i]); path.getTangentAt(0, _a); P[i].addScaledVector(_a, q * len); } else path.getPointAt(Math.min(1, q), P[i]); path.getTangentAt(clamp(q, 0, 1), _a); _b.crossVectors(_a, _y).normalize(); _c.crossVectors(_b, _a); const A = Math.min(1, s / (3.2 * scale)) * 0.34 * scale * sway; P[i].addScaledVector(_b, Math.sin(s * 0.85 / scale - t * 1.55) * A).addScaledVector(_c, Math.cos(s * 0.62 / scale - t * 1.1) * A * 0.62); }
    /* the neck turns towards whatever the dragon is looking at, strongest at the skull */
    if (this.aim > 0.001) { const K = 24; for (let i = K - 1; i >= 0; i--) { _a.subVectors(P[i], P[i + 1]).normalize(); const w = Math.pow(1 - i / K, 1.3) * this.aim; if (i === K - 1) _d.copy(_a); _b.copy(_d).lerp(_a, 0.35).lerp(this.look, w * 0.34).normalize(); _d.copy(_b); _next[i] = (_next[i] || V(0, 0, 0)).copy(_b); } let base = P[K].clone(); for (let i = K - 1; i >= 0; i--) { base.addScaledVector(_next[i], step); P[i].copy(base); } }
    let q0 = null; for (let i = N - 1; i >= 0; i--) { _a.subVectors(P[Math.max(0, i - 1)], P[Math.min(N - 1, i + 1)]).normalize(); up.lerp(_y, 0.09); _b.crossVectors(up, _a).normalize(); up.crossVectors(_a, _b).normalize(); _m.makeBasis(_b, up, _a); _q.setFromRotationMatrix(_m); if (q0 && q0.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); q0 = (q0 || new THREE.Quaternion()).copy(_q); P[i].toArray(this.data, i * 4); _q.toArray(this.data, (N + i) * 4); if (i === 0) { this.headQ.copy(_q); this.fwd.copy(_a); this.head.copy(P[0]).addScaledVector(_a, 1.2 * scale); } }
    this.tex.needsUpdate = true;
    this.jaw += (this.jawTo - this.jaw) * Math.min(1, dt * 4); this.u.uJaw.value = this.jaw + Math.sin(t * 1.05) * 0.02;
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.nextBlink = 2.6 + Math.random() * 3.6; this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 4.6); this.u.uLid.value = 0.10 + Math.sin(this.blink * Math.PI) * 0.92;
  }
  /* a point on the spine and its facing, for whatever rides on the body */
  at(s, p, q) { const i = clamp((s / L) * (N - 1), 0, N - 1.001), a = Math.floor(i), f = i - a; p.lerpVectors(this.P[a], this.P[a + 1], f); if (q) { _q.fromArray(this.data, (N + a) * 4); q.fromArray(this.data, (N + a + 1) * 4); q.slerp(_q, 1 - f); } return p; }
  dispose() { this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); ['map', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach((k) => o.material[k] && o.material[k].dispose()); o.material.dispose(); } }); this.tex.dispose(); this.group.removeFromParent(); }
}
export const bodyRadius = radius, BODY = L;
/* Energy in the scale seams. A line is defined on the body, but only the grooves near it burn; the skin around it is merely lit. */
const BODY_ENERGY = `{ vec3 k2 = texture2D(tMask, vNormalMapUv).rgb; float x = vNormalMapUv.x, side = min(abs(x - .80 - .16 * sin(vRef * 1.3)), abs(x - 5.20 + .16 * sin(vRef * 1.3 + 2.))), upper = min(abs(x - 2.12 - .22 * sin(vRef * .8 + 1.)), abs(x - 3.88 + .22 * sin(vRef * .8))); float near = exp(-side * side * 26.) + .7 * exp(-upper * upper * 34.) * smoothstep(-.2, .5, sin(vRef * .55)), wide = exp(-side * 5.) * .8 + exp(-upper * 6.) * .4;
  float seam = (1. - smoothstep(.42, .63, k2.g)) * (1. - vBelly * .8), a = fract(vRef * .085 - uT * .34), beat = smoothstep(.78, .97, a) * smoothstep(1., .985, a), front = uSurge < 0. ? 0. : exp(-pow((vRef - uSurge) * .55, 2.)); float peak = clamp(beat * .7 + front, 0., 1.), lvl = .30 + uGlow * .55 + peak * 1.6;
  totalEmissiveRadiance += mix(BLUE, CYAN, peak * peak * .8) * seam * near * lvl * 2.6 + (diffuseColor.rgb + .015) * BLUE * wide * lvl * .16; }\n`;
const headFrag = (f) => 'varying vec4 vRest; uniform float uGlow;\n' + f
  .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + .09 * sin(vRest.x * 23. + vRest.z * 17.) * sin(vRest.y * 19. - vRest.z * 11.), .16, .95);')
  .replace('#include <emissivemap_fragment>', `{ float lum = dot(diffuseColor.rgb, vec3(.4, .5, .1)), seam = 1. - smoothstep(.04, .14, lum); vec3 p = vRest.xyz; float ax = abs(p.x), limb = step(1.5, vRest.w), skull = (1. - limb) * step(p.y, .62) * smoothstep(1.15, .75, p.z);
  float l1 = abs(p.y - .13 - (p.z - .3) * .12), l2 = abs(p.y + .22 + p.z * .02); float near = skull * (exp(-l1 * l1 * 190.) + .8 * exp(-l2 * l2 * 260.)) * smoothstep(.16, .3, ax) + limb * exp(-pow((sin(p.y * 5. + p.z * 3.)), 2.) * 9.) * .5, wide = skull * (exp(-l1 * 9.) * .7 + exp(-l2 * 10.) * .5);
  float front = uSurge < 0. ? 0. : exp(-pow(uSurge * .55, 2.)), beat = pow(max(0., sin(uT * 1.9 + p.z * 2.)), 12.) * .5, peak = clamp(front + beat, 0., 1.), lvl = .30 + uGlow * .6 + peak * 1.3;
  totalEmissiveRadiance += mix(BLUE, CYAN, peak * peak * .8) * seam * near * lvl * 2.7 + (diffuseColor.rgb + .01) * BLUE * wide * lvl * .2; }\n#include <emissivemap_fragment>`);
const _a = V(0, 0, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _d = V(0, 0, 0), _u = V(0, 1, 0), _y = V(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _next = [];

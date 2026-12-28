/* Six project worlds. Each is a different place with its own light, geometry and interaction,
   and each is driven by data or rules from the real project. */
import * as THREE from 'three';
import { finish, stoneMap } from './finish.js';
import { mergeVertices } from './vendor/three/BufferGeometryUtils.js';
import { Reflector } from './vendor/three/Reflector.js';
import { makeEnvironment, NOT_REFLECTED, NOISE, NOISE_TEX, makeSky, makeSparks, makeMist, glow, steady } from './stage.js';
import { RING_COLORS, MONTHLY, MIDI_NOTES } from './rings.js';
import { audioContext } from './audio.js';

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/* ───────── kit ───────── */
const mat = (color, rough = 0.3, metal = 1, extra = {}, fin = {}) => finish(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }), metal > 0.55 ? 'metal' : 'stone', { scale: 0.8, bump: metal > 0.55 ? 0.4 : 0.7, wear: 0.8, tint: 0.35, ...fin });
const lit = (color, k = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);

/* text in the scene */
function label(text, { size = 0.34, color = '#f3e6c8', weight = 600, sub } = {}) {
  const px = 64, c = document.createElement('canvas'), x = c.getContext('2d'), f = `${weight} ${px}px Manrope, system-ui, sans-serif`, f2 = `500 ${px * 0.62}px Manrope, system-ui, sans-serif`;
  const o = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false })); o.renderOrder = 9; o.layers.set(NOT_REFLECTED);
  o.userData.write = (t, s) => {
    x.font = f; let w = x.measureText(t).width; if (s) { x.font = f2; w = Math.max(w, x.measureText(s).width); }
    c.width = Math.ceil(w) + 44; c.height = s ? px * 2.15 : px * 1.35; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(6,7,10,.58)'; x.beginPath(); x.roundRect ? x.roundRect(0, 0, c.width, c.height, 12) : x.rect(0, 0, c.width, c.height); x.fill();
    x.font = f; x.fillStyle = color; x.fillText(t, c.width / 2, px * 0.68); if (s) { x.font = f2; x.fillStyle = 'rgba(233,222,199,.82)'; x.fillText(s, c.width / 2, px * 1.62); }
    if (o.material.map) o.material.map.dispose(); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; o.material.map = tx; o.material.needsUpdate = true;
    o.scale.set(size * c.width / px, size * c.height / px, 1);
  };
  o.userData.write(text, sub); return o;
}
const loader = new THREE.TextureLoader();
/* a real screenshot, hung in the scene inside a metal frame */
function capture(src, w, aspect, color) {
  const h = w / aspect, g = new THREE.Group();
  const face = new THREE.MeshBasicMaterial({ color: 0x15181c }); g.add(mesh(new THREE.PlaneGeometry(w, h), face, 0, 0, 0.031));
  loader.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; face.map = t; face.color.setScalar(0.82); face.needsUpdate = true; });
  const m = mat(color, 0.28); g.add(box(w + 0.12, h + 0.12, 0.05, m, 0, 0, 0)); return g;
}
/* polished floor that picks up the sky, with optional inlay */
/* where something heavy meets the floor, the light falls off */
const SHADE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
function contact(s, x, y, z, r, k = 0.85) { const m = mesh(SHADE, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: k } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float r=length(v); gl_FragColor=vec4(0.,0.,0.,k*pow(max(0.,1.-r),1.6)); }' }), x, y + 0.012, z); m.scale.set(r, 1, r); m.renderOrder = -1; m.layers.set(NOT_REFLECTED); s.add(m); return m; }
function floor(ctx, y, color, line, kind = 'rings', size = 70) {
  const u = { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, tN: { value: null }, tFin: { value: null }, uTime: { value: 0 }, cA: { value: new THREE.Color(color) }, cL: { value: new THREE.Color(line) }, uPulse: { value: 0 }, uHeat: { value: 0 } };
  const sh = { name: 'Floor', uniforms: u, vertexShader: 'uniform mat4 textureMatrix; varying vec4 vS; varying vec3 vW; void main(){ vS=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: NOISE + `uniform sampler2D tDiffuse,tFin; varying vec4 vS; varying vec3 vW; uniform vec3 cA,cL; uniform float uTime,uPulse,uHeat; float ln(float v,float w){ float f=fwidth(v); return 1.-smoothstep(w,w+f*1.6,abs(fract(v-.5)-.5)); }
      void main(){ vec2 p=vW.xz; float r=length(p); vec3 V=normalize(cameraPosition-vW); float fr=pow(clamp(1.-V.y,0.,1.),3.); vec3 st=texture2D(tFin,p*.16).rgb*.65+texture2D(tFin,p.yx*.047).rgb*.35; float n=fbm(p*.9)*.45+st.b*.62; vec2 rl=(st.rg-.5);
        float g=${kind === 'grid' ? 'max(ln(p.x*.8,.008),ln(p.y*.8,.008))*.55+ln(p.x*.16,.004)*.5' : kind === 'contour' ? 'ln(fbm(p*.16+3.)*14.,.03)*.9' : 'ln(r*.62,.008)*.8+ln(atan(p.y,p.x)*3.8197,.004)*step(3.,r)*.35'};
        float wave=exp(-pow((r-uPulse*16.)*1.1,2.))*step(.001,uPulse)*(1.-uPulse);
        vec3 c=cA*(.35+.9*n)*(.25+1.5*fr);
        #ifdef REFLECT
          vec2 ru=vS.xy/vS.w+rl*vec2(.05,.09); float bl=.0022+.007*smoothstep(.35,.75,st.b); vec3 ref=vec3(0.); float ws=0.; for(int i=0;i<9;i++){ float t=float(i)-4.; float w=exp(-t*t*.12); ref+=texture2D(tDiffuse,ru+vec2(mod(float(i),3.)-1.,t)*bl).rgb*w; ws+=w; }
          c+=min(ref/ws,3.)*(.13+.72*fr)*(1.15-.55*smoothstep(.35,.8,st.b));
        #endif
        c+=cL*g*(.26+wave*3.+uHeat*.5)*smoothstep(26.,2.,r)+cL*wave*.35; float a=smoothstep(${(size / 2).toFixed(1)},${(size / 5).toFixed(1)},r); gl_FragColor=vec4(c,a); ${OUT} }` };
  const g = new THREE.PlaneGeometry(size, size), rf = ctx.tier.reflect; let m;
  if (rf) { m = new Reflector(g, { textureWidth: Math.round(innerWidth * rf), textureHeight: Math.round(innerHeight * rf), clipBias: 0.002, shader: sh, multisample: 0 }); m.material.defines = { REFLECT: 1 }; } else m = new THREE.Mesh(g, new THREE.ShaderMaterial(sh));
  const mu = m.material.uniforms; mu.tN = NOISE_TEX; mu.tFin = stoneMap; steady(m); m.material.transparent = true; m.position.y = y; m.rotation.x = -Math.PI / 2; m.renderOrder = -2; m.userData.u = mu; return m;
}
/* glowing tube with light running along it */
function flow(curve, color, { r = 0.03, seg = 80, speed = 0.4, rep = 3, base = 0.25 } = {}) {
  const u = { uTime: { value: 0 }, cC: { value: new THREE.Color(color) }, uOn: { value: 1 }, uGrow: { value: 1 } };
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 8), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 cC; uniform float uTime,uOn,uGrow; void main(){ if(vUv.x>uGrow) discard; float p=pow(fract(vUv.x*${rep.toFixed(1)}-uTime*${speed.toFixed(2)}),7.); gl_FragColor=vec4(cC*(${base.toFixed(2)}+p*3.*uOn),1.); ${OUT} }` }));
  m.userData.u = u; return m;
}
function orb(r, color) { // glassy core with a fresnel edge
  const u = { tN: NOISE_TEX, uTime: { value: 0 }, cC: { value: new THREE.Color(color) }, uE: { value: 1 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN,vV,vP; void main(){ vP=position; vec4 q=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-q.xyz); gl_Position=projectionMatrix*q; }',
    fragmentShader: NOISE + `varying vec3 vN,vV,vP; uniform vec3 cC; uniform float uTime,uE; void main(){ float f=clamp(1.-dot(normalize(vN),normalize(vV)),0.,1.); float n=fbm(vP.xy*2.4+vec2(uTime*.2,-uTime*.13)+vP.z); float v=pow(max(0.,1.-abs(n-.5)*7.),3.); vec3 c=cC*(pow(f,2.6)*2.4+v*.9*uE+.05); gl_FragColor=vec4(c,clamp(.35+f+v,0.,1.)); ${OUT} }` }));
  m.userData.u = u; return m;
}

function base(ctx, th) {
  const scene = new THREE.Scene(); const env = makeEnvironment(ctx.renderer, { low: th.low, key: th.key || '#ffe0b0', cool: th.rim || '#6f9ed0', accent: th.sun }); scene.environment = env; scene.userData.env = env; scene.fog = new THREE.FogExp2(th.fog || th.low, th.density ?? 0.022);
  const sky = makeSky({ low: th.low, high: th.high, sun: th.sun, disc: th.disc ?? 0.35 }); scene.add(sky);
  const key = new THREE.DirectionalLight(th.key || '#ffe0b0', th.keyI ?? 2.6); key.position.set(5, 8, 7); scene.add(key);
  if (ctx.tier.shadows) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); const c = key.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; c.near = 1; c.far = 32; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 5; }
  const rim = new THREE.DirectionalLight(th.rim || '#6f9ed0', 1.4); rim.position.set(-7, 4, -6); scene.add(rim, new THREE.HemisphereLight(0x8090a5, 0x100a08, 0.45));
  const sparks = makeSparks(Math.round(ctx.tier.sparks * 0.55), [22, 9, 20], th.sparkA, th.sparkB, 0.8); sparks.position.y = -1.5; scene.add(sparks);
  return { scene, sky, shaft: th.shaft ?? 0.4, key, rim, sparks, pickables: [], ups: [] };
}
/* camera rail: one [position, target] pair per chapter of the case study */
function rail(stops) {
  const a = new THREE.CatmullRomCurve3(stops.map((s) => V(...s[0])), false, 'centripetal'), b = new THREE.CatmullRomCurve3(stops.map((s) => V(...s[1])), false, 'centripetal');
  return (p, pos, look) => { const u = clamp(p, 0, 1); a.getPoint(u, pos); b.getPoint(u, look); if (innerWidth <= 900) pos.lerp(look, -0.32); };
}
function gate(w, ctx, i, x, y, z, s) { const r = ctx.makeRing(i, ctx.tier.detail); r.position.set(x, y, z); r.scale.setScalar(s); w.scene.add(r); w.ups.push((t, dt, p, bass) => { r.userData.spin.rotation.z = t * 0.06; r.userData.turn(t); r.userData.setEnergy(0.6 + 0.25 * Math.sin(t * 0.9) + bass); }); return r; }

/* ═════════ 1 · campaign analytics: a hall of measured columns ═════════ */
/* read off the exported report charts, in ₹M and thousands */
const PLAT = ['Email', 'Facebook', 'Google', 'Instagram', 'LinkedIn', 'YouTube'];
const METRIC = { revenue: { v: [10.7, 4.3, 5.1, 8.3, 5.5, 9.1], f: (n) => `₹${n.toFixed(1)}M`, k: 0.36 }, spend: { v: [3.4, 1.3, 1.8, 3.6, 2.0, 2.6], f: (n) => `₹${n.toFixed(1)}M`, k: 0.36 }, conversions: { v: [4.6, 1.9, 2.6, 4.0, 2.7, 4.1], f: (n) => `${n.toFixed(1)}K`, k: 0.8 } };
function marketing(ctx) {
  const w = base(ctx, { low: '#0d1f4a', high: '#03050d', sun: '#e6b04e', disc: 0.55, sparkA: '#ffcf7a', sparkB: '#38c79a', density: 0.026 }), s = w.scene;
  const fl = floor(ctx, -1.6, '#0b1312', '#d9a94e', 'grid'); s.add(fl);
  const gold = mat('#e2ab4c', 0.24, 1, {}, { scale: 1.4, stretch: [1.6, 0.22, 1.6], bump: 0.07, wear: 0.55, tint: 0.25 }), dark = mat('#14181a', 0.3, 0.9), cap = lit('#ffd58a', 1.6);
  const cols = PLAT.map((n, i) => {
    const x = (i - 2.5) * 1.42, z = -Math.abs(i - 2.5) * 0.32, g = new THREE.Group(); g.position.set(x, -1.6, z);
    const sh = mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 8).translate(0, 0.5, 0), gold), tp = mesh(new THREE.TorusGeometry(0.42, 0.02, 8, 32).rotateX(Math.PI / 2), cap);
    g.add(mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.14, 8), dark, 0, 0.07, 0), sh, tp);
    const lb = label(n, { size: 0.3, sub: '₹0' }); g.add(lb); s.add(g); contact(s, x, -1.6, z, 1.25); return { sh, tp, lb, h: 0.1, i };
  });
  let metric = 'revenue'; const write = () => cols.forEach((c) => c.lb.userData.write(PLAT[c.i], METRIC[metric].f(METRIC[metric].v[c.i]))); write();
  /* the year's revenue as a ridge line behind the columns */
  const curve = new THREE.CatmullRomCurve3(MONTHLY.map((m, i) => V((i - 5.5) * 1.02, 0.2 + m * 0.52, -4.4)));
  const line = flow(curve, '#46d6a4', { r: 0.035, speed: 0.22, rep: 2, base: 0.55 }); s.add(line);
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].forEach((m, i) => { const q = curve.points[i]; s.add(box(0.012, q.y + 1.6, 0.012, lit('#2c7c63', 0.8), q.x, (q.y - 1.6) / 2, q.z), mesh(new THREE.SphereGeometry(0.075, 14, 10), lit('#9ff5d4', 1.4), q.x, q.y, q.z)); if (i === 8 || i === 1) { const l = label(m, { size: 0.26, sub: `₹${MONTHLY[i]}M` }); l.position.set(q.x, q.y + 0.42, q.z); s.add(l); } });
  /* the funnel: four discs, area on a log scale */
  const fun = new THREE.Group(); fun.position.set(9.3, 0.4, -1.2); [['17M', 'impressions', 2.0], ['646K', 'clicks', 1.5], ['76K', 'leads', 1.1], ['20K', 'conversions', 0.85]].forEach(([a, b, r], i) => { const y = 1.8 - i * 1.1; fun.add(mesh(new THREE.TorusGeometry(r, 0.045, 10, 72).rotateX(Math.PI / 2), i === 3 ? cap : gold, 0, y, 0), mesh(new THREE.CylinderGeometry(r * 0.97, r * 0.97, 0.02, 48), new THREE.MeshBasicMaterial({ color: '#e2b04a', transparent: true, opacity: 0.1 + i * 0.07, depthWrite: false }), 0, y, 0)); const l = label(a, { size: 0.36, sub: b }); l.position.set(0, y + 0.18, r * 0.2); fun.add(l); }); s.add(fun);
  /* the three real report pages */
  [['assets/evidence-marketing-overview.jpg', -13.2, 0.7], ['assets/evidence-marketing-funnel.jpg', -10.6, 0.42], ['assets/evidence-marketing-audience.jpg', -8.1, 0.16]].forEach(([src, x, r], i) => { const c = capture(src, 3.1, 1.78, '#a97c34'); c.position.set(x + 0.4, 0.9 + (i % 2) * 0.25, 1.2 - i * 1.3); c.rotation.y = r + 0.25; s.add(c); });
  gate(w, ctx, 0, 0, 3.4, -9, 5.2);
  w.at = rail([[[0, 1.7, 9.4], [0, 1.1, -1]], [[-1.2, 1.2, 7.4], [0, 0.9, -1]], [[2.6, 2.4, 6.4], [0.4, 1.7, -4]], [[9.6, 1.8, 6.8], [9.3, 0.5, -1.2]], [[-8.2, 1.4, 7.4], [-10.1, 0.9, 0]]]);
  w.action = (n, v) => { if (METRIC[v]) { metric = v; write(); } };
  w.tick = (t, dt, p, bass) => { fl.userData.u.uTime.value = t; line.userData.u.uTime.value = t; line.userData.u.uGrow.value = Math.min(1, w.age * 0.7); cols.forEach((c) => { const g = METRIC[metric]; c.h = ease(c.h, w.age > 0.35 + c.i * 0.09 ? g.v[c.i] * g.k : 0.05, 5, dt); c.sh.scale.y = c.h; c.tp.position.y = c.h; c.lb.position.set(0, c.h + 0.52, 0.1); }); fun.children.forEach((o, i) => { if (o.isMesh) o.rotation.y = t * 0.1 * (i % 2 ? 1 : -1); }); };
  return w;
}

/* ═════════ 2 · AeroMind: a night site watched over by an agent graph ═════════ */
const AGENTS = { human: ['Operator', [0, 0.35, 2.2]], router: ['Mission router', [0, 1.9, 0]], knowledge: ['Knowledge', [-3.3, 2.7, -0.9]], vision: ['Vision', [-1.35, 3.6, -1.9]], mission: ['Mission', [1.35, 3.6, -1.9]], safety: ['Safety', [3.3, 2.7, -0.9]] };
const ROUTES = {
  procedure: { path: ['human', 'router', 'knowledge', 'human'], say: 'Router hands off to Knowledge, which searches the return-to-home procedure and answers.' },
  mission: { path: ['human', 'router', 'mission', 'safety', 'mission', 'human'], say: 'Mission proposes the flight, Safety checks battery first, then the simulated mission is created.' },
  image: { path: ['human', 'router', 'vision', 'human'], say: 'Router hands off to Vision, which runs the mock, filename-based image analyser.' },
  low: { path: ['human', 'router', 'mission', 'safety', 'human'], say: 'A 10 m waypoint is under the 15 m limit. Safety refuses it until a human operator approves.', stop: true }
};
/* a working building at night: ribbed cladding, a few rooms still lit, a loading door */
function facade(w, h, R) {
  const k = 110, c = document.createElement('canvas'), e = document.createElement('canvas'); c.width = e.width = Math.round(w * k); c.height = e.height = Math.round(h * k); const x = c.getContext('2d'), y = e.getContext('2d'); x.fillStyle = '#20302c'; x.fillRect(0, 0, c.width, c.height); y.fillStyle = '#000'; y.fillRect(0, 0, e.width, e.height);
  for (let i = 0; i < c.width; i += 7) { x.fillStyle = `rgba(0,0,0,${0.16 + R() * 0.16})`; x.fillRect(i, 0, 2.4, c.height); x.fillStyle = 'rgba(190,230,215,.05)'; x.fillRect(i + 3, 0, 1.2, c.height); }
  const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(4,8,7,${R() * 0.3})`; x.fillRect(R() * c.width, 0, 2 + R() * 7, c.height * (0.2 + R() * 0.7)); }
  const cols = Math.max(1, Math.floor(w / 0.46)), rows = Math.max(1, Math.floor(h / 0.62)); for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { if (R() < 0.22) continue; const W = 30, H = 25, px = (q + 0.5) * c.width / cols - W / 2, py = (r + 0.32) * c.height / rows, on = R(); x.fillStyle = '#060a0a'; x.fillRect(px - 3, py - 3, W + 6, H + 6); x.fillStyle = '#101a1b'; x.fillRect(px, py, W, H); if (on > 0.6) { const col = on > 0.78 ? [255, 190, 110] : [150, 240, 215]; const l = y.createLinearGradient(0, py, 0, py + H); l.addColorStop(0, `rgba(${col},1)`); l.addColorStop(1, `rgba(${col},.28)`); y.fillStyle = l; y.fillRect(px, py, W, H); y.fillStyle = 'rgba(0,0,0,.8)'; y.fillRect(px + W / 2 - 1, py, 2, H); if (R() > 0.5) y.fillRect(px + R() * 16, py + 11, 9, 14); } }
  const t = (q) => { const o = new THREE.CanvasTexture(q); o.colorSpace = THREE.SRGBColorSpace; o.anisotropy = 8; return o; };
  return mat('#ffffff', 0.62, 0.25, { map: t(c), emissiveMap: t(e), emissive: '#ffffff', emissiveIntensity: 1.25 }, { scale: 0.7, bump: 0.35 });
}
function aeromind(ctx) {
  const w = base(ctx, { low: '#06231f', high: '#02060a', sun: '#3fbf95', disc: 0.16, sparkA: '#6ff0c0', sparkB: '#ffd08a', rim: '#4fd0a8', density: 0.03 }), s = w.scene;
  const fl = floor(ctx, -2.1, '#07130f', '#2fc48d', 'contour'); s.add(fl);
  /* the inspection site */
  const dark = mat('#0f1a18', 0.5, 0.6), edge = new THREE.LineBasicMaterial({ color: '#2fae86', transparent: true, opacity: 0.2 }), roof = mat('#1a2422', 0.7, 0.1, {}, { scale: 0.5 }); let sd = 3; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const site = (W, H, D, x, z) => { const g = new THREE.BoxGeometry(W, H, D); const F = [facade(D, H, R), facade(W, H, R)]; s.add(mesh(g, [F[0], F[0], roof, roof, F[1], F[1]], x, -2.1 + H / 2, z)); contact(s, x, -2.1, z, Math.max(W, D) * 0.95, 0.8); for (let i = 0; i < W * 1.2; i++) { const a = 0.14 + R() * 0.26; s.add(box(a, 0.1 + R() * 0.16, a, roof, x + (R() - 0.5) * W * 0.8, -2.1 + H + 0.06, z + (R() - 0.5) * D * 0.7)); } s.add(box(W + 0.05, 0.05, D + 0.05, dark, x, -2.1 + H, z)); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), edge); e.position.set(x, -2.1 + H / 2, z); s.add(e); };
  site(4.4, 1.5, 2.6, -3.6, -6.4); site(1.4, 2.6, 1.4, -0.3, -7.6); site(3.2, 1.1, 2.2, 3.4, -5.8); site(0.7, 3.6, 0.7, 5.7, -8);
  const nodes = {}, brass = mat('#c9a04e', 0.24);
  Object.entries(AGENTS).forEach(([k, [n, p]]) => { const g = new THREE.Group(); g.position.set(...p); const r = k === 'router' ? 0.44 : k === 'human' ? 0.34 : 0.32; const o = orb(r, k === 'safety' ? '#ff7a55' : k === 'human' ? '#ffd18a' : '#35d79c'), a = mesh(new THREE.TorusGeometry(r * 1.45, 0.022, 8, 56), brass), b = mesh(new THREE.TorusGeometry(r * 1.72, 0.012, 8, 56), brass); const l = label(n, { size: 0.26 }); l.position.y = -r * 1.72 - 0.26; const gl = glow(k === 'safety' ? '#ff7a55' : '#35d79c', r * 6, 0.3); g.add(o, a, b, l, gl); s.add(g); nodes[k] = { g, o, a, b, gl, e: 0 }; });
  const links = {}, link = (a, b) => { const A = nodes[a].g.position, B = nodes[b].g.position, m = A.clone().lerp(B, 0.5); m.y += 0.35; m.z += 0.5; const c = new THREE.QuadraticBezierCurve3(A.clone(), m, B.clone()), f = flow(c, '#2fc48d', { r: 0.014, seg: 40, speed: 0, base: 0.35 }); s.add(f); links[a + b] = { c, f, r: false }; links[b + a] = { c, f, r: true }; };
  [['human', 'router'], ['router', 'knowledge'], ['router', 'vision'], ['router', 'mission'], ['router', 'safety'], ['mission', 'safety'], ['human', 'knowledge'], ['human', 'vision'], ['human', 'mission'], ['human', 'safety']].forEach((e) => link(...e));
  const pack = new THREE.Group(); pack.add(mesh(new THREE.OctahedronGeometry(0.12), lit('#fff0c8', 2.2)), glow('#ffd98a', 1.3, 0.9)); s.add(pack);
  /* simulated aircraft, flying a waypoint loop */
  const dr = new THREE.Group(); dr.add(mesh(new THREE.SphereGeometry(0.16, 20, 14).scale(1.4, 0.6, 1), mat('#2a3330', 0.3))); const rot = []; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => { dr.add(mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 28).rotateX(Math.PI / 2), brass, x * 0.3, 0.05, z * 0.3)); const b = box(0.27, 0.008, 0.02, dark, x * 0.3, 0.06, z * 0.3); rot.push(b); dr.add(b); const arm = box(0.42, 0.02, 0.03, dark, x * 0.15, 0.02, z * 0.15); arm.rotation.y = -Math.atan2(z, x); dr.add(arm); }); dr.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), lit('#ff6a4a', 3), 0, -0.1, 0.1)); s.add(dr);
  const way = new THREE.CatmullRomCurve3([V(-6, 0.7, -5), V(-3, 1.4, -8.4), V(1, 1.9, -9.4), V(5, 1.7, -7), V(4, 0.7, -4), V(-1, 0.4, -4)], true); const tr = flow(way, '#ffc870', { r: 0.008, seg: 160, speed: 0.1, rep: 1, base: 0.22 }); s.add(tr);
  gate(w, ctx, 1, 0, 2.2, -14, 6.4);
  let run = null; const start = (k) => { run = { k, i: 0, u: 0, r: ROUTES[k] }; if (w.info) w.info(ROUTES[k].say); };
  w.action = (n, v) => { if (ROUTES[v]) start(v); }; w.at = rail([[[0, 1.9, 9.6], [0, 1.6, -1]], [[0, 2.1, 9.4], [0, 1.9, -0.8]], [[-4.6, 3.1, 4.8], [-0.9, 2.5, -1.2]], [[4.8, 2.3, 4.6], [1.6, 2.4, -1.6]], [[0, 4.4, 5.6], [0, -0.2, -6.5]]]);
  run = { k: 'mission', i: 0, u: 0, r: ROUTES.mission };
  w.tick = (t, dt) => {
    fl.userData.u.uTime.value = t; tr.userData.u.uTime.value = t; const u = (t * 0.03) % 1; way.getPointAt(u, dr.position); const ah = way.getTangentAt(u); dr.rotation.set(ah.y * -0.4, Math.atan2(ah.x, ah.z), Math.sin(t * 2) * 0.04); rot.forEach((b, i) => { b.rotation.y = t * 40 + i; });
    if (run) { const P = run.r.path, L = links[P[run.i] + P[run.i + 1]]; run.u += dt * 0.95; const k = clamp(run.u, 0, 1), q = k * k * (3 - 2 * k); if (L) { L.c.getPoint(L.r ? 1 - q : q, pack.position); L.f.userData.u.uOn.value = 1; } nodes[P[run.i]].e = Math.max(nodes[P[run.i]].e, 1 - k); nodes[P[run.i + 1]].e = Math.max(nodes[P[run.i + 1]].e, k); if (run.u > 1.25) { run.u = 0; run.i++; if (run.i >= P.length - 1) { run.i = 0; run.u = -0.6; } } }
    pack.rotation.y = t * 3; pack.visible = !run || run.u > 0;
    Object.values(nodes).forEach((n, i) => { n.e = ease(n.e, 0, 1.6, dt); n.a.rotation.set(t * 0.5 + i, t * 0.4, 0); n.b.rotation.set(-t * 0.3, i + t * 0.35, 0); n.o.userData.u.uTime.value = t + i * 4; n.o.userData.u.uE.value = 0.7 + n.e * 2.4; n.gl.material.opacity = 0.16 + n.e * 0.6; n.g.scale.setScalar(1 + n.e * 0.14); });
  };
  return w;
}

/* ═════════ 3 · JARVIS: the voice, inside the machine ═════════ */
/* amplitudes, speeds and colours as in the app's gui/orb.py */
const VOICE = { idle: [6, 0.02, ['#00d9ff', '#d946ef', '#8b5cff']], listening: [20, 0.07, ['#00d9ff', '#d946ef', '#8b5cff']], thinking: [14, 0.035, ['#8b5cff', '#d946ef', '#00d9ff']], verifying: [12, 0.02, ['#00a56c', '#00f5a0', '#00d9ff']] };
const SAY = { idle: 'Idle: waiting for the wake word.', listening: 'Listening: speech recognition is taking your command.', thinking: 'Thinking: the request has gone to the reasoning layer.', verifying: 'Verifying: checking the screen to see if the action worked.' };
function jarvis(ctx) {
  const w = base(ctx, { low: '#081a33', high: '#02040a', sun: '#3f7fd8', disc: 0, sparkA: '#7fd0ff', sparkB: '#b08aff', rim: '#4d9fff', key: '#cfe2ff', keyI: 1.7, density: 0.03 }), s = w.scene;
  const fl = floor(ctx, -2.3, '#070c14', '#4d9fff', 'rings'); s.add(fl);
  const core = orb(0.72, '#49c8ff'), halo = glow('#3fa8ff', 6.5, 0.42); core.position.y = halo.position.y = 1.2; s.add(core, halo);
  const steel = mat('#8894a3', 0.22), gun = mat('#2a323c', 0.3), hoops = [1.25, 1.62, 2.1].map((r, i) => { const g = new THREE.Group(); g.position.y = 1.2; g.add(mesh(new THREE.TorusGeometry(r, 0.03 + i * 0.012, 10, 120), i % 2 ? gun : steel)); for (let k = 0; k < 3; k++) { const a = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055 + i * 0.012, 8, 30, 0.55), i % 2 ? steel : gun); a.rotation.z = (k / 3) * TAU; g.add(a); } s.add(g); return g; });
  /* four ribbons, same formula as the widget: sin(phase + x·π·f)·amp·sin(xπ)^2.5 */
  const u = { uPhase: { value: 0 }, uAmp: { value: 6 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() } }, rib = [];
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 1, 240, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...u, uK: { value: k } },
    vertexShader: 'uniform float uPhase,uAmp,uK; varying vec2 vUv; void main(){ vUv=uv; float x=uv.x, e=pow(max(sin(x*3.14159),0.),2.5); float y=sin(uPhase+uK*1.2+x*3.14159*(2.+uK*.8))*uAmp*(1.1-uK*.18)*e*.085; float y2=sin(uPhase+uK*1.2+x*3.14159*(2.+uK*.8)+.35)*uAmp*(1.1-uK*.18)*e*.085; vec3 p=vec3(position.x,mix(y,y2,uv.y)+(uv.y-.5)*(.05+.03*e),(uv.y-.5)*1.5*e+(uK-1.5)*.22); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: `uniform vec3 c0,c1,c2; varying vec2 vUv; void main(){ float x=vUv.x; vec3 c=x<.5?mix(c0,c1,smoothstep(.15,.5,x)):mix(c1,c2,smoothstep(.5,.85,x)); float a=smoothstep(0.,.2,x)*smoothstep(1.,.8,x); float ed=pow(clamp(abs(vUv.y-.5)*2.,0.,1.),6.); gl_FragColor=vec4(c*(.3+ed*1.9),a*(.3+ed)); ${OUT} }` })); m.position.set(0, 1.2, 0.3); m.frustumCulled = false; s.add(m); rib.push(m); }
  /* the task loop, set into the floor */
  const loop = ['Observe', 'Reason', 'Act', 'Verify'].map((n, i) => { const a = (i / 4) * TAU + 0.5, g = new THREE.Group(); const m = new THREE.Mesh(new THREE.RingGeometry(4.0, 4.55, 40, 1, a + 0.06, TAU / 4 - 0.12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4d9fff', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); m.position.y = -2.27; const l = label(n, { size: 0.34 }), am = a + TAU / 8; l.position.set(Math.cos(am) * 4.3, -1.65, -Math.sin(am) * 4.3); g.add(m, l); s.add(g); return { m, l }; });
  gate(w, ctx, 2, 0, 1.4, -8, 4.6);
  let st = 'listening'; const set = (n) => { st = n; const c = VOICE[n][2]; w.tc = c.map((h) => new THREE.Color(h)); if (w.info) w.info(SAY[n]); }; set(st); [u.c0, u.c1, u.c2].forEach((c, i) => c.value.copy(w.tc[i]));
  const order = ['idle', 'listening', 'thinking', 'verifying'];
  w.action = (n, v) => { if (VOICE[v]) set(v); }; core.userData.click = () => set(order[(order.indexOf(st) + 1) % 4]); w.pickables.push(core);
  w.at = rail([[[0, 1.3, 9.2], [0, 1, 0]], [[0, 1.2, 7.4], [0, 1.1, 0]], [[-5.6, 2.6, 5.2], [0, 0.9, 0]], [[0, 6.4, 6.2], [0, -1, 0]], [[4.6, 0.4, 6.4], [0, 1.3, 0]]]);
  w.tick = (t, dt, p, bass) => { fl.userData.u.uTime.value = t; u.uAmp.value = ease(u.uAmp.value, VOICE[st][0] + bass * 7, 4, dt); u.uPhase.value += VOICE[st][1] * dt * 60; [u.c0, u.c1, u.c2].forEach((c, i) => c.value.lerp(w.tc[i], 1 - Math.exp(-4 * dt))); core.userData.u.uTime.value = t * (st === 'thinking' ? 2 : 1); core.userData.u.uE.value = 0.7 + u.uAmp.value * 0.05; core.userData.u.cC.value.lerp(u.c0.value, 0.05); halo.material.color.copy(u.c0.value); core.scale.setScalar(1 + Math.sin(t * 2) * 0.02 + u.uAmp.value * 0.004); hoops.forEach((h, i) => { const v = st === 'thinking' ? 1.6 : 0.5; h.rotation.x += dt * v * (0.3 + i * 0.12); h.rotation.y += dt * v * (0.42 - i * 0.2); }); const on = Math.floor(t * 0.7) % 4; loop.forEach((l, i) => { l.m.material.opacity = ease(l.m.material.opacity, i === on ? 0.75 : 0.1, 6, dt); }); };
  return w;
}

/* ═════════ 4 · HouseAI: a house above the clouds and the price that built it ═════════ */
/* SHAP values printed in the captured run (rupees). Base value + all contributions = the estimate. */
const BASE = 4750707.5, SHAP = [['4 other features', -33219], ['Basement', 64024.55], ['3 bedrooms', 87305.52], ['Not semi-furnished', 109871.73], ['No guest room', -113989.51], ['2 storeys', 229365.02], ['Not in a preferred area', -234421.42], ['2 bathrooms', 1030736.88], ['Air conditioning', 1104069.25], ['1,000 sq ft area', -1619329.5]];
const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
/* what you see through the glass: ceiling lamps, a back wall, curtains, furniture */
function interior() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#e9a65c'); g.addColorStop(0.45, '#b9682a'); g.addColorStop(1, '#3a190a'); x.fillStyle = g; x.fillRect(0, 0, 1024, 256);
  [[0, 300, '#c97a36'], [300, 290, '#f0a656'], [590, 210, '#a85c26'], [800, 224, '#e59a4c']].forEach(([a, w, k]) => { x.globalAlpha = 0.55; x.fillStyle = k; x.fillRect(a, 0, w, 256); x.globalAlpha = 0.5; x.fillStyle = '#2a1005'; x.fillRect(a + w - 4, 0, 5, 256); }); x.globalAlpha = 1;
  [110, 420, 690, 905].forEach((a, i) => { const r = x.createRadialGradient(a, 34, 2, a, 60, 150); r.addColorStop(0, 'rgba(255,248,224,1)'); r.addColorStop(0.12, 'rgba(255,226,170,.75)'); r.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = r; x.fillRect(a - 150, 0, 300, 230); x.fillStyle = '#3a1a08'; x.fillRect(a - 1, 0, 2, 26); });
  x.fillStyle = '#2b1207'; [[60, 176, 130, 60], [340, 168, 170, 14], [352, 180, 8, 60], [492, 180, 8, 60], [640, 120, 60, 130], [850, 184, 120, 50], [540, 90, 34, 44], [226, 70, 46, 60]].forEach((r) => x.fillRect(...r)); x.fillStyle = '#7a4420'; x.fillRect(66, 158, 118, 22); x.fillRect(856, 168, 108, 20);
  for (let i = 0; i < 1024; i += 256) { for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(255,232,196,${0.16 + (k % 3) * 0.09})`; x.fillRect(i + k * 6, 0, 5, 256); } }
  x.fillStyle = 'rgba(20,8,3,.55)'; x.fillRect(0, 246, 1024, 10); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function houseai(ctx) {
  const w = base(ctx, { low: '#3a2168', high: '#07060f', sun: '#ffbe62', disc: 0.8, sparkA: '#ffc06a', sparkB: '#a58bff', density: 0.018, fog: '#1d1238' }), s = w.scene;
  const mist = makeMist('#6a55a8', [[0, -3.1, -4, 40, 6, 0.6], [-8, -2.6, 2, 30, 4, 0.42], [10, -2.8, 1, 30, 4.4, 0.42], [2, -3.4, 6, 34, 3.6, 0.34]]); s.add(mist);
  /* cliff */
  const ico = new THREE.IcosahedronGeometry(3.4, ctx.tier.detail > 0.9 ? 40 : 22); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const rock = mergeVertices(ico, 1e-3), rp = rock.attributes.position, v = V(0, 0, 0); for (let i = 0; i < rp.count; i++) { v.fromBufferAttribute(rp, i); const n = Math.sin(v.x * 3.1 + v.y * 2) * Math.cos(v.z * 2.7 - v.y) * 0.25 + Math.sin(v.x * 7 + v.z * 5) * 0.1; const cr = [2.1, 4.7, 9.6, 19].reduce((a, f, q) => a + (1 - Math.abs(Math.sin(v.x * f + Math.sin(v.y * f * 0.7 + q) * 1.7) * Math.cos(v.z * f * 0.9 + Math.sin(v.x * f * 0.8) * 1.3)) * 2) * 0.075 / (1 + q * 0.75), 0), strata = Math.abs(((v.y * 2.4 + Math.sin(v.x * 1.3) * 0.3) % 1 + 1) % 1 - 0.5) * 0.05; v.multiplyScalar(1 + n * 0.5 + cr + strata); if (v.y > 0.55) v.y = 0.55 + (v.y - 0.55) * 0.03; else v.y *= 1.7; rp.setXYZ(i, v.x, v.y, v.z); } rock.computeVertexNormals(); s.add(mesh(rock, finish(new THREE.MeshStandardMaterial({ color: '#2a2320', roughness: 0.92 }), 'stone', { scale: 0.42, bump: 1.5, wear: 0.4, tint: 1 }), -0.2, -2.15, 0));
  /* the house: dark slabs, deep eaves, lit rooms */
  const house = new THREE.Group(); house.position.set(-0.2, -1.55, 0); s.add(house);
  const slab = mat('#1c1a1b', 0.4, 0.7), roof = mat('#2b2321', 0.35, 0.8, { flatShading: true }), wood = mat('#6b3f22', 0.5, 0.2, {}, { stretch: [2, 0.2, 2], bump: 0.9, tint: 0.9 }), glass = new THREE.MeshStandardMaterial({ color: '#150b06', emissive: '#ffffff', emissiveMap: interior(), emissiveIntensity: 1.3, roughness: 0.08, metalness: 0.1, envMapIntensity: 1.4 });
  const room = (W, H, D, x, y, z, n) => { house.add(box(W, H, D, glass, x, y + H / 2, z), box(W + 0.5, 0.08, D + 0.5, slab, x, y, z)); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1, 0.26, 4, 1).rotateY(Math.PI / 4), roof); r.scale.set((W + 1) * 0.72, 1, (D + 1) * 0.72); r.position.set(x, y + H + 0.13, z); house.add(r); for (let i = 0; i <= n; i++) [-1, 1].forEach((q) => house.add(box(0.05, H, 0.06, wood, x - W / 2 + (i / n) * W, y + H / 2, z + (q * D) / 2))); };
  room(3.1, 0.92, 2.0, 0, 0.05, 0, 9); room(1.9, 0.82, 1.5, 0.45, 1.24, -0.1, 6); room(1.0, 0.7, 0.9, -1.0, 1.24, 0.25, 3); house.add(box(0.8, 1.2, 0.06, wood, 1.9, 0.6, 1.0), box(1.5, 0.05, 1.0, wood, 2.1, 0.06, 0.9));
  const lampL = new THREE.PointLight('#ff9a45', 26, 9, 1.7); lampL.position.set(0, 0.6, 2.2); s.add(lampL);
  /* waterfall: each block starts where the last one ended */
  const W0 = 4.3e6, SX = 1 / 7.6e5, blocks = [], bg = new THREE.Group(); bg.position.set(6.1, 2.35, 0); s.add(bg); const slate = new THREE.Group(); s.add(slate); slate.add(box(6.7, 6.6, 0.12, new THREE.MeshStandardMaterial({ color: '#120d0c', roughness: 0.55, metalness: 0.5, envMapIntensity: 0.35 }), 6.75, 0.5, -0.6), box(6.82, 6.72, 0.08, mat('#a8623a', 0.3), 6.75, 0.5, -0.64)); let run = BASE; const plus = mat('#f0a848', 0.25, 1, { emissive: '#a34e10', emissiveIntensity: 0.6 }), minus = mat('#3f79b8', 0.25, 1, { emissive: '#123f74', emissiveIntensity: 0.7 });
  SHAP.forEach(([n, d], i) => { const a = (run - W0) * SX - 2.1, b = (run + d - W0) * SX - 2.1, y = -i * 0.47, m = box(1, 0.3, 0.3, d > 0 ? plus : minus, (a + b) / 2, y, 0); m.userData.w = Math.max(0.03, Math.abs(b - a)); m.scale.x = 0.001; m.userData.info = `${n}: ${d > 0 ? '+' : '−'}${inr(Math.abs(d))}`; bg.add(m, box(0.01, 0.5, 0.01, lit('#ffdca0', 0.6), b, y - 0.23, 0)); const l = label(n, { size: 0.2, sub: `${d > 0 ? '+' : '−'}${inr(Math.abs(d))}` }); l.position.set(Math.max(a, b) + 0.28 + l.scale.x / 2, y, 0.1); l.material.opacity = 0; bg.add(l); w.pickables.push(m); m.userData.click = () => w.info && w.info(m.userData.info); run += d; blocks.push({ m, l, on: 0, total: run }); });
  const tot = label('Average prediction', { size: 0.42, sub: inr(BASE) }); tot.position.set(6.6, 3.15, 0); s.add(tot);
  gate(w, ctx, 3, -0.2, 0.9, -5.2, 4.4);
  let stepN = 0, auto = 0; const far = innerWidth <= 900 ? 5.5 : 0; const go = (n) => { stepN = clamp(n, 0, SHAP.length); const v2 = stepN ? blocks[stepN - 1].total : BASE; tot.userData.write(stepN === SHAP.length ? 'Estimated price' : stepN ? 'Running total' : 'Average prediction', inr(v2)); if (w.info) w.info(stepN ? `Step ${stepN} of ${SHAP.length}. ${blocks[stepN - 1].m.userData.info}. Running total ${inr(v2)}.` : `Start from the model’s average prediction, ${inr(BASE)}.`); };
  w.action = (n, v2) => { auto = 0; if (v2 === 'all') auto = 0.01; else go(v2 === 'next' ? (stepN >= SHAP.length ? 0 : stepN + 1) : v2 === 'back' ? stepN - 1 : 0); };
  w.at = rail([[[1.2, 0.7, 9.6], [0.3, 0.3, 0]], [[6.8, 0.9, 9.8 + far], [6.75, 0.78, 0]], [[-4.2, 1.5, 5.4], [-0.2, -0.4, 0]], [[8.8, 0.9, 9.3 + far], [6.75, 0.78, 0]], [[0.4, -0.5, 6.6], [-0.2, 0.1, 0]]]);
  w.tick = (t, dt, p) => { slate.visible = bg.visible = tot.visible = p > 0.07; mist.userData.u.uTime.value = t; glass.emissiveIntensity = 0.95 + stepN * 0.05 + Math.sin(t * 1.7) * 0.04; if (auto) { auto += dt; if (auto > 0.55) { auto = 0.01; if (stepN >= SHAP.length) auto = 0; else go(stepN + 1); } } blocks.forEach((b, i) => { b.on = ease(b.on, i < stepN ? 1 : 0, 7, dt); b.m.scale.x = Math.max(0.001, b.m.userData.w * b.on); b.m.visible = b.on > 0.01; b.l.material.opacity = b.on; }); };
  w.start = () => { if (ctx.reduced) go(SHAP.length); else auto = -1.2; };
  return w;
}

/* ═════════ 5 · AEGIS: the watchtower ═════════ */
function aegis(ctx) {
  const w = base(ctx, { low: '#2c0709', high: '#050305', sun: '#ff3b2a', disc: 0.25, sparkA: '#ff6a4a', sparkB: '#ffc46a', rim: '#ff5a4a', key: '#ffd2b0', keyI: 1.9, density: 0.034 }), s = w.scene;
  const fl = floor(ctx, -2.2, '#120708', '#e2453a', 'rings'); contact(s, 0, -2.2, 0, 2.7); s.add(fl);
  const iron = mat('#24262a', 0.36), gold = mat('#d09a48', 0.24), red = lit('#ff4a35', 1.8);
  /* the sentinel */
  const eye = new THREE.Group(); eye.position.set(0, 1.75, 0); s.add(eye); const ball = orb(0.6, '#ff4a35'), pupil = mesh(new THREE.SphereGeometry(0.2, 24, 16), lit('#ffd0a8', 2.2), 0, 0, 0.46); eye.add(ball, pupil, glow('#ff3d2a', 5.4, 0.5));
  const lids = [0, 1, 2, 3, 4, 5].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.06, 28, 14, 0, TAU / 6 - 0.09, 0.6, 1.0), mat('#2b2d32', 0.34, 1, { side: THREE.DoubleSide }, { scale: 1.1, bump: 0.5 })); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); g.rotation.z = (i / 6) * TAU; eye.add(g); return g; });
  [[1.32, 0.035], [1.5, 0.018]].forEach(([r, k]) => eye.add(mesh(new THREE.TorusGeometry(r, k, 10, 96), gold)));
  s.add(mesh(new THREE.CylinderGeometry(0.16, 0.7, 2.5, 6), iron, 0, -0.95, 0), mesh(new THREE.CylinderGeometry(1.2, 1.5, 0.24, 6), iron, 0, -2.08, 0), mesh(new THREE.TorusGeometry(1.22, 0.02, 8, 6).rotateX(Math.PI / 2), gold, 0, -1.95, 0));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7.5, 40, 1, true).translate(0, -3.75, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { cC: { value: new THREE.Color('#ff4a35') } }, vertexShader: 'varying float vY; varying vec3 vN,vV; void main(){ vY=-position.y/7.5; vec4 q=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-q.xyz); gl_Position=projectionMatrix*q; }', fragmentShader: `varying float vY; varying vec3 vN,vV; uniform vec3 cC; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV)))+1e-4,1.5); gl_FragColor=vec4(cC*.55*f*(1.-vY)*(1.-vY),1.); ${OUT} }` })); cone.rotation.x = -1.02; const sweep = new THREE.Group(); sweep.position.copy(eye.position); sweep.add(cone); s.add(sweep);
  /* recorded frames standing in an arc, each stamped with a time */
  const frames = []; for (let i = 0; i < 9; i++) { const a = -0.95 + (i / 8) * 1.9, R = 5.6, g = new THREE.Group(); g.position.set(Math.sin(a) * R, 0.1 + (i % 2) * 0.35, -Math.cos(a) * R + 0.6); g.lookAt(0, 0.5, 2); const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#150a0b'; x.fillRect(0, 0, 320, 200); x.strokeStyle = 'rgba(226,69,58,.28)'; for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(0, 120 + k * 12); x.lineTo(320, 104 + k * 17); x.stroke(); } x.strokeStyle = '#ffb48a'; x.lineWidth = 3; const bx = 60 + ((i * 67) % 150), by = 62 + ((i * 31) % 50); x.strokeRect(bx, by, 62, 46); x.fillStyle = '#ffb48a'; x.font = '600 17px Manrope, sans-serif'; x.fillText('object', bx, by - 8); x.fillText(`00:${String(i * 7 + 4).padStart(2, '0')}  simulated`, 14, 188); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: tx, color: 0x777777 }); g.add(mesh(new THREE.PlaneGeometry(1.36, 0.85), m, 0, 0, 0.03), box(1.44, 0.93, 0.04, iron, 0, 0, 0)); s.add(g); frames.push({ g, m, a }); }
  const fence = mesh(new THREE.TorusGeometry(4.2, 0.03, 8, 90).rotateX(Math.PI / 2), red, 0, -2.1, 0), uav = new THREE.Group(); uav.add(mesh(new THREE.ConeGeometry(0.13, 0.42, 4).rotateX(Math.PI / 2), gold), glow('#ffb46a', 0.9, 0.7)); s.add(fence, uav); const tag = label('Simulated aircraft', { size: 0.2, sub: 'Battery 78%' }); s.add(tag);
  gate(w, ctx, 4, 0, 1.75, -8.5, 5);
  let mode = 'clear', bat = 78, pulse = 0; const text = { clear: 'All clear. The simulated aircraft is inside its fence.', battery: 'Low-battery alert: the simulated level has dropped below its threshold.', fence: 'Geofence alert: the simulated aircraft has crossed its boundary.' };
  w.action = (n, v) => { if (text[v]) { mode = v; pulse = 0.001; if (w.info) w.info(text[v]); } };
  w.at = rail([[[0, 1.3, 9.4], [0, 1, 0]], [[-1.4, 2.8, 8.0], [0, 0.4, 0]], [[-5.0, 1.0, 5.0], [0.6, 0.8, -2]], [[3.8, 0.7, 2.6], [0, 0.6, -4]], [[0, 5.2, 7.2], [0, -0.6, -0.6]]]);
  w.tick = (t, dt) => { fl.userData.u.uTime.value = t; const al = mode !== 'clear'; fl.userData.u.uHeat.value = ease(fl.userData.u.uHeat.value, al ? 1.6 + Math.sin(t * 7) * 0.8 : 0, 4, dt); if (pulse) { pulse += dt * 0.55; if (pulse > 1) pulse = al ? 0.001 : 0; } fl.userData.u.uPulse.value = pulse; const sw = Math.sin(t * 0.42) * 0.95; sweep.rotation.y = -sw + Math.PI; eye.rotation.set(0.12, Math.sin(t * 0.42 + 0.1) * 0.42, 0); ball.userData.u.uTime.value = t; ball.userData.u.uE.value = al ? 2.2 : 1; const open = 0.14 + (al ? 0.16 : 0.04 * Math.sin(t)); lids.forEach((l) => { l.children[0].position.y = open; }); frames.forEach((f) => { const near = Math.max(0, 1 - Math.abs(f.a - sw) * 3.2); f.m.color.setScalar(0.3 + near * 0.9); f.g.scale.setScalar(1 + near * 0.08); }); const R = ease(w.R || 3.1, mode === 'fence' ? 5.1 : 3.1, 1.6, dt); w.R = R; const a = t * 0.35; uav.position.set(Math.cos(a) * R, -0.7 + Math.sin(t) * 0.1, Math.sin(a) * R); uav.rotation.y = -a + Math.PI; tag.position.copy(uav.position); tag.position.y += 0.45; const nb = Math.round(mode === 'battery' ? Math.max(12, bat - dt * 60) : Math.min(78, bat + dt * 60)); bat = mode === 'battery' ? Math.max(12, bat - dt * 60) : Math.min(78, bat + dt * 60); if (nb !== w.nb) { w.nb = nb; if (nb % 6 === 0 || nb === 12 || nb === 78) tag.userData.write('Simulated aircraft', `Battery ${nb}%`); } };
  return w;
}

/* ═════════ 6 · NeuroBeats: a music box the size of a room ═════════ */
function neurobeats(ctx) {
  const w = base(ctx, { low: '#0a2230', high: '#03050c', sun: '#3aa7c4', disc: 0.2, sparkA: '#7fe6f5', sparkB: '#ffcf8a', rim: '#58cfe0', density: 0.024 }), s = w.scene;
  const fl = floor(ctx, -2.3, '#060e14', '#2c7f92', 'rings'); contact(s, 0, -2.3, 0, 6.4, 0.7); s.add(fl);
  const disc = new THREE.Group(); disc.position.y = -0.7; s.add(disc); const vinyl = new THREE.MeshStandardMaterial({ color: '#0a0d10', metalness: 0.8, roughness: 0.22, envMapIntensity: 1.6 }), brass = mat('#cfa552', 0.22);
  const pts = [[0.5, -0.09], [4.5, -0.09], [4.55, 0]]; for (let i = 0; i <= 90; i++) pts.push([4.45 - i * 0.0325, 0.05 + (i % 2) * 0.012]); pts.push([1.5, 0.05], [0.5, 0.05], [0.5, -0.09]); disc.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 160), vinyl), mesh(new THREE.TorusGeometry(4.55, 0.05, 10, 160).rotateX(Math.PI / 2), brass), mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.06, 64), brass, 0, 0.06, 0), mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.7, 20), brass, 0, 0.35, 0));
  /* the 100 notes: angle is time, height and radius are pitch */
  const NAMES = { 60: 'C4', 62: 'D4', 64: 'E4', 65: 'F4', 67: 'G4' }, lane = { 60: 0, 62: 1, 64: 2, 65: 3, 67: 4 };
  const pinMat = new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.22, envMapIntensity: 1.6 }); pinMat.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec3 pc = diffuseColor.rgb; diffuseColor.rgb = min(pc * 2.6 + .16, vec3(1.));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += pc * (.55 + smoothstep(.3, 1.2, pc.b) * .95);'); };
  const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 16).translate(0, 0.5, 0), pinMat, 100); const o = new THREE.Object3D(), cc = new THREE.Color(), cOff = new THREE.Color('#1d5a68'), cOn = new THREE.Color('#d8fbff').multiplyScalar(2.6), hit = new Float32Array(100);
  const place = (i) => { const a = -(i / 100) * TAU, r = 2.0 + lane[MIDI_NOTES[i]] * 0.52; o.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r); o.scale.set(1 + hit[i], 0.35 + lane[MIDI_NOTES[i]] * 0.26 + hit[i] * 0.7, 1 + hit[i]); o.updateMatrix(); pins.setMatrixAt(i, o.matrix); pins.setColorAt(i, cc.copy(cOff).lerp(cOn, hit[i])); }; for (let i = 0; i < 100; i++) place(i); disc.add(pins); pins.frustumCulled = false;
  /* the reading arm */
  const arm = new THREE.Group(); arm.add(box(3.1, 0.05, 0.05, brass, 3.15, 0.95, 0), box(0.06, 2.6, 0.06, brass, 4.95, -0.3, 0), box(0.5, 0.05, 0.05, brass, 4.8, 0.95, 0)); for (let i = 0; i < 5; i++) arm.add(box(0.02, 0.3, 0.02, lit('#9ff0ff', 1.5), 2.0 + i * 0.52, 0.8, 0)); s.add(arm);
  /* staff of five threads rising off the record */
  const staff = [0, 1, 2, 3, 4].map((k) => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => V(-6 + i * 1.5, 1.7 + k * 0.32 + Math.sin(i * 0.9) * 0.35, -3 - Math.cos(i * 0.8) * 0.8))), f = flow(c, '#58cfe0', { r: 0.011, speed: 0.12 + k * 0.03, rep: 1, base: 0.3 }); s.add(f); return { c, f }; });
  const flyers = Array.from({ length: 16 }, () => { const g = new THREE.Group(), m = lit('#ffd48a', 1.6); m.transparent = true; const h = mesh(new THREE.SphereGeometry(0.11, 16, 12).scale(1.3, 0.9, 0.7), m); h.rotation.z = 0.4; g.add(h, box(0.02, 0.52, 0.02, m, 0.13, 0.28, 0)); g.visible = false; s.add(g); return { g, life: 0, k: 0 }; }); let fi = 0;
  const now = label('Ready', { size: 0.42 }); now.position.set(0, 1.35, 0); now.visible = false; s.add(now);
  gate(w, ctx, 5, 0, 2.2, -9, 5);
  let playing = false, t0 = 0, idx = 0, out = null, rot = 0; const BEAT = 0.25; // half a beat at the file's 120 bpm
  const tone = (c, midi, at) => { const f = 440 * Math.pow(2, (midi - 69) / 12), g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.22, at + 0.006); g.gain.exponentialRampToValueAtTime(0.001, at + 1.1); g.connect(out); [[1, 'triangle', 1], [2, 'sine', 0.32], [5.02, 'sine', 0.07]].forEach(([m, ty, v]) => { const os = c.createOscillator(), q = c.createGain(); os.type = ty; os.frequency.value = f * m; q.gain.value = v; os.connect(q); q.connect(g); os.start(at); os.stop(at + 1.15); }); };
  const stop = () => { if (!playing) return; playing = false; if (out) { const c = audioContext(); out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(0, c.currentTime, 0.05); } now.visible = false; if (w.onPlay) w.onPlay(false); };
  const play = () => { const c = audioContext(); if (!c) return; if (c.state !== 'running') c.resume(); out = c.createGain(); out.gain.value = 0.7; out.connect(c.destination); t0 = c.currentTime + 0.25; MIDI_NOTES.forEach((n, i) => tone(c, n, t0 + i * BEAT)); idx = 0; playing = true; if (w.onPlay) w.onPlay(true); };
  w.action = () => (playing ? stop() : play()); w.stop = stop; const hub = mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.4, 24), new THREE.MeshBasicMaterial({ visible: false }), 0, -0.6, 0); hub.userData.click = () => w.action(); s.add(hub); w.pickables.push(hub);
  w.at = rail([[[0, 2.6, 9.4], [0, 0.4, 0]], [[1.4, 3.4, 7.0], [0.7, -0.2, 0]], [[-5.6, 1.5, 5.2], [0, 0.5, -1]], [[3.4, 0.6, 4.6], [1.0, 0.1, 0]], [[0, 7.4, 4.2], [0, -0.6, 0]]]);
  w.tick = (t, dt) => { fl.userData.u.uTime.value = t; staff.forEach((q) => { q.f.userData.u.uTime.value = t; });
    if (playing) { const e = audioContext().currentTime - t0; rot = (e / (100 * BEAT)) * TAU; while (idx < 100 && e >= idx * BEAT) { hit[idx] = 1; const n = MIDI_NOTES[idx], f = flyers[fi++ % 16]; f.life = 1; f.k = lane[n]; f.g.visible = true; now.visible = true; now.userData.write(NAMES[n], `note ${idx + 1} of 100`); idx++; } if (e > 100 * BEAT + 1) stop(); } else rot += dt * 0.12;
    disc.rotation.y = rot; let ch = false; for (let i = 0; i < 100; i++) if (hit[i] > 0.002) { hit[i] *= Math.exp(-dt * 3.4); if (hit[i] <= 0.002) hit[i] = 0; place(i); ch = true; } if (ch) { pins.instanceMatrix.needsUpdate = true; pins.instanceColor.needsUpdate = true; }
    flyers.forEach((f) => { if (!f.life) return; f.life = Math.max(0, f.life - dt * 0.3); f.g.visible = f.life > 0; staff[f.k].c.getPoint(clamp(1 - f.life, 0, 1), f.g.position); f.g.position.z += 0.1; f.g.children[0].material.opacity = Math.min(1, f.life * 3); }); };
  return w;
}

const BUILD = { marketing, aeromind, jarvis, houseai, aegis, neurobeats };
export function build(key, ctx) {
  const w = BUILD[key](ctx); w.age = 0;
  if (ctx.tier.shadows) w.scene.traverse((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (o.isMesh && m && m.isMeshStandardMaterial && !m.transparent) o.castShadow = o.receiveShadow = true; }); let started = false;
  const find = (ray, ndc, cam) => { ray.setFromCamera(ndc, cam); const h = w.pickables.length ? ray.intersectObjects(w.pickables, false) : []; return h.length ? h[0].object : null; };
  return {
    scene: w.scene, at: w.at, sun: w.sky.userData.u.uSun.value, shaft: w.shaft,
    update(t, dt, p, bass) { w.age += dt || (ctx.reduced ? 0.05 : 0); if (!started) { started = true; if (w.start) w.start(); } w.sky.userData.u.uTime.value = t; w.sparks.userData.u.uTime.value = t; w.sparks.userData.u.uPx.value = ctx.renderer.getPixelRatio(); w.ups.forEach((f) => f(t, dt, p, bass)); w.tick(t, ctx.reduced ? Math.max(dt, 0.016) : dt, p, bass); },
    hover: find, click(ray, ndc, cam) { const h = find(ray, ndc, cam); if (h && h.userData.click) h.userData.click(); },
    dispose() { if (w.stop) w.stop(); w.scene.userData.env.userData.free(); w.scene.traverse((o) => { if (o.isReflector) o.dispose(); }); },
    api: { action: w.action, onInfo(f) { w.info = f; }, onPlay(f) { w.onPlay = f; } }
  };
}

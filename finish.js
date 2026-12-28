/* The shared finish: what surfaces are made of, everywhere on the site.
   Fine relief and wear are projected from three sides, so any shape gets them without new geometry or UVs.
   The maps arrive after the first view is on screen; until then the surface is simply plain. */
import * as THREE from 'three';
const flat = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; t.userData.shared = true; return t; };
const MAPS = { stone: { value: flat(128, 128, 128) }, metal: { value: flat(128, 128, 128) } };
let on = true, asked = false;
export const setDetail = (v) => { on = v; };
export function loadFinish(renderer) {
  if (asked || !on) return; asked = true; const l = new THREE.TextureLoader();
  Object.keys(MAPS).forEach((k) => l.load(`assets/scene/${k}.webp`, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.shared = true; renderer.initTexture(t); MAPS[k].value = t; }));
}
export const stoneMap = MAPS.stone;
/* kind: stone | metal.  scale: repeats per unit.  bump: relief.  wear: how much the finish varies.  world: true for things that never move */
export function finish(m, kind, { scale = 0.6, bump = 0.6, wear = 0.5, tint = 0.35, world = false, stretch = [1, 1, 1], edge = 0 } = {}) {
  if (!on) return m; const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { if (prev) prev(s, r); s.uniforms.tFin = MAPS[kind];
    s.vertexShader = 'varying vec3 vFp, vFn; varying mat3 vFm;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 fp = position; mat3 fm = normalMatrix; vec3 fn = normal;
        #ifdef USE_INSTANCING
          fp += instanceMatrix[3].xyz * 1.7;
        #endif
        ${world ? 'fp = (modelMatrix * vec4(fp, 1.)).xyz; fn = mat3(modelMatrix) * normal; fm = mat3(viewMatrix);' : ''}
        vFp = fp * vec3(${stretch.map((v) => (v * scale).toFixed(4)).join(',')}); vFn = fn; vFm = fm; }`);
    s.fragmentShader = 'uniform sampler2D tFin; varying vec3 vFp, vFn; varying mat3 vFm; vec3 finN; float finW;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 w = pow(abs(normalize(vFn)), vec3(4.)); w /= w.x + w.y + w.z; vec3 a = texture2D(tFin, vFp.zy).rgb, b = texture2D(tFin, vFp.xz).rgb, c = texture2D(tFin, vFp.xy).rgb; finW = a.b * w.x + b.b * w.y + c.b * w.z; vec2 na = a.rg * 2. - 1., nb = b.rg * 2. - 1., nc = c.rg * 2. - 1.;
        finN = vec3(0., na.y, na.x) * w.x + vec3(nb.x, 0., nb.y) * w.y + vec3(nc.x, nc.y, 0.) * w.z; diffuseColor.rgb *= 1. + (finW - .5) * ${(tint * 2).toFixed(3)}; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (1. + (finW - .5) * ${(wear * 2.4).toFixed(3)}), .05, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize(normal + vFm * finN * ${bump.toFixed(3)});`)
      .replace('#include <opaque_fragment>', edge ? `{ float ef = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.); outgoingLight += diffuseColor.rgb * ef * ${edge.toFixed(3)}; }\n#include <opaque_fragment>` : '#include <opaque_fragment>'); };
  const key = [kind, scale, bump, wear, tint, world, stretch, edge].join(); const pk = m.customProgramCacheKey.bind(m); const own = prev && prev !== THREE.Material.prototype.onBeforeCompile ? String(prev).length : 0; m.customProgramCacheKey = () => 'fin' + key + own; return m;
}

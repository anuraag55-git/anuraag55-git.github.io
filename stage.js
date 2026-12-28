/* Rendering foundation shared by the lake and the six project worlds:
   renderer, quality tiers, reflections, sky, mountains, water, mist, sparks and the lens pass. */
import * as THREE from 'three';
import { UnrealBloomPass } from './vendor/three/UnrealBloomPass.js';
import { FullScreenQuad } from './vendor/three/Pass.js';
import { Reflector } from './vendor/three/Reflector.js';

export const NOT_REFLECTED = 1; // render layer skipped by the water reflection

/* Noise is computed once into a texture at start-up. Shaders then read it instead of
   evaluating five octaves per pixel per frame, which is what makes this scene laptop-friendly. */
export const NOISE_TEX = { value: null };
export const NOISE = /* glsl */`
uniform sampler2D tN;
float vn(vec2 p){ return texture2D(tN,p*.05).g; }
float fbm(vec2 p){ return texture2D(tN,p*.05).r; }`;
const NOISE_SOURCE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }`;
export function bakeNoise(renderer) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: NOISE_SOURCE + 'varying vec2 vUv; void main(){ vec2 p=vUv*20.; gl_FragColor=vec4(fbm(p),vn(p),0.,1.); }' });
  const q = new FullScreenQuad(m); renderer.setRenderTarget(rt); q.render(renderer); renderer.setRenderTarget(null); m.dispose(); q.dispose();
  rt.texture.userData.shared = true; NOISE_TEX.value = rt.texture;
}
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/* ───────── quality ───────── */
export const TIERS = {
  high: { dpr: 1.75, msaa: 4, post: true, dof: true, reflect: 0.5, shadows: true, sparks: 900, detail: 1 },
  mid: { dpr: 1.3, msaa: 2, post: true, dof: false, reflect: 0.35, shadows: false, sparks: 450, detail: 0.6 },
  low: { dpr: 1, msaa: 0, post: false, dof: false, reflect: 0, shadows: false, sparks: 220, detail: 0.35 },
  soft: { dpr: 0.5, msaa: 0, post: false, dof: false, reflect: 0, shadows: false, sparks: 60, detail: 0.1 } // no graphics hardware
};
export function pickTier(gl) {
  const forced = new URLSearchParams(location.search).get('quality');
  if (TIERS[forced]) return forced;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'soft';
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  if (phone || (navigator.hardwareConcurrency || 8) <= 4 || /Intel.*(HD|UHD) Graphics/i.test(name)) return 'mid';
  return 'high';
}

export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

/* What the metal and stone reflect: a dark room with a horizon, a broad warm key, long thin strips for crisp edges, a cool side. */
export function makeEnvironment(renderer, { low = '#1d1440', key = '#ffd9a2', cool = '#3f7dff', accent = '#7a4dff' } = {}) {
  const s = new THREE.Scene(), C = (c) => new THREE.Color(c), L = C(low);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { cL: { value: L } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vP; uniform vec3 cL; void main(){ float y=normalize(vP).y; vec3 c=mix(cL*.55+.006,vec3(.006,.007,.012),smoothstep(0.,.75,y)); c=mix(vec3(.004,.004,.006)+cL*.10,c,smoothstep(-.12,.03,y)); gl_FragColor=vec4(c,1.); }' })));
  const box = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(key, 6.5, 2.2, 11, 8, 4, 3); box(key, 5, 11, 0.8, 0, 9, 2); box(key, 1.5, 6, 6, -3, 8, 8); box(accent, 2.6, 7, 3, -4, 0, -9);
  box(cool, 2.4, 1.2, 9, -9, 1, 2); box(cool, 1.0, 1.2, 8, -5, 3, 9); box(0xfff0d8, 6, 0.8, 8, 4, 0, 9); box(key, 0.5, 9, 1, 3, -0.6, 12); box(0x1a0f07, 0.8, 20, 20, 0, -8, 0);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.012), t = rt.texture; t.userData.free = () => rt.dispose();
  pm.dispose(); s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return t;
}

/* ───────── lens: bloom, depth of field, warp, grain, grade ───────── */
export class Lens {
  constructor(renderer) {
    this.renderer = renderer;
    this.u = {
      tScene: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
      uWarp: { value: 0 }, uFlash: { value: new THREE.Color(0) }, uBlack: { value: 0 }, uFocus: { value: 12 }, uDof: { value: 0 },
      uNear: { value: 0.1 }, uFar: { value: 400 }, uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uSun: { value: new THREE.Vector3(0.5, 0.6, 0) }
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, defines: { DOF: 0, SHAFT: 0 },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform sampler2D tScene,tDepth; uniform vec2 uRes,uCenter; uniform float uTime,uWarp,uBlack,uFocus,uDof,uNear,uFar; uniform vec3 uFlash,uSun;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        float lin(vec2 uv){ float z=texture2D(tDepth,uv).x*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
        void main(){
          vec2 uv=vUv, d=uv-uCenter; vec3 c;
          if(uWarp>.002){ c=vec3(0.); float j=h(uv*uRes); for(int i=0;i<14;i++){ float k=(float(i)+j)/14.; vec2 q=uCenter+d*(1.-uWarp*.55*k); float s=uWarp*.012*k; c+=vec3(texture2D(tScene,q+d*s).r,texture2D(tScene,q).g,texture2D(tScene,q-d*s).b); } c/=14.; }
          else {
            float e=dot(d,d)*.0055; c=vec3(texture2D(tScene,uv+d*e).r,texture2D(tScene,uv).g,texture2D(tScene,uv-d*e).b);
            #if DOF == 1
            float z=lin(uv), coc=clamp(abs(z-uFocus)/z*uDof-.12,0.,1.)*7.;
            if(coc>.4){ vec3 a=c; float w=1.; for(int i=1;i<20;i++){ float r=sqrt(float(i)/20.)*coc, t=float(i)*2.39996; vec2 o=vec2(cos(t),sin(t))*r/uRes*1.6; float zz=lin(uv+o); float k=zz<z-1.5&&abs(zz-uFocus)<1.5?.0:1.; a+=texture2D(tScene,uv+o).rgb*k; w+=k; } c=a/w; }
            #endif
          }
          #if SHAFT > 0
          if(uSun.z>.004){ /* light through the haze: march towards the sun and add what gets past the columns, peaks and rings */
            vec2 st=(uSun.xy-uv)*.86/float(SHAFT), q=uv+st*h(uv*uRes+fract(uTime)*17.); vec3 g=vec3(0.); float dc=1.;
            for(int i=0;i<SHAFT;i++){ vec3 s=texture2D(tScene,q).rgb; g+=max(s-.42,0.)/(1.+s)*dc; dc*=.93; q+=st; }
            c+=g/float(SHAFT)*uSun.z*(1.-smoothstep(.1,1.25,length((uv-uSun.xy)*vec2(uRes.x/uRes.y,1.)))); }
          #endif
          c+=uFlash*exp(-dot(d,d)*7.)*(.5+c); float v=smoothstep(1.25,.25,length(d*vec2(1.15,1.))*1.35); c*=mix(.42,1.,v);
          float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.07); c+=vec3(-.0015,0.,.003)*(1.-smoothstep(0.,.08,l));
          c*=1.-uBlack; gl_FragColor=vec4(c,1.);
          ${OUT}
          gl_FragColor.rgb+=(h(vUv*uRes+fract(uTime)*61.)-.5)*.022;
        }`
    });
    this.quad = new FullScreenQuad(this.mat);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.38, 0.6, 1.0);
  }
  configure(tier, w, h) {
    const px = Math.round(w), py = Math.round(h);
    this.tier = tier;
    if (this.rt) { this.rt.depthTexture && this.rt.depthTexture.dispose(); this.rt.dispose(); this.rt = null; }
    if (!tier.post) return;
    this.rt = new THREE.WebGLRenderTarget(px, py, { type: THREE.HalfFloatType, samples: tier.msaa });
    if (tier.dof) this.rt.depthTexture = new THREE.DepthTexture(px, py, THREE.UnsignedIntType);
    this.bloom.setSize(Math.round(px * 0.75), Math.round(py * 0.75));
    this.u.uRes.value.set(px, py);
    const dof = tier.dof ? 1 : 0, sh = tier.dof ? 18 : tier.reflect ? 9 : 0;
    if (this.mat.defines.DOF !== dof || this.mat.defines.SHAFT !== sh) { this.mat.defines.DOF = dof; this.mat.defines.SHAFT = sh; this.mat.needsUpdate = true; }
  }
  /* where the sun sits on screen, and how strongly its light should show in the air */
  aim(dir, camera, k) { const v = this._v || (this._v = new THREE.Vector3()); v.copy(dir).multiplyScalar(200).add(camera.position).project(camera); const off = Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - 1); this.u.uSun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, v.z < 1 ? k * Math.max(0, 1 - off * 1.6) : 0); }
  render(scene, camera) {
    const r = this.renderer;
    if (!this.tier.post) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    this.bloom.render(r, null, this.rt, 0, false);
    this.u.tScene.value = this.rt.texture; this.u.tDepth.value = this.rt.depthTexture;
    this.u.uNear.value = camera.near; this.u.uFar.value = camera.far;
    r.setRenderTarget(null); this.quad.render(r);
  }
}

/* ───────── sky with an eclipsed sun ───────── */
export function makeSky(theme) {
  const u = { tN: NOISE_TEX, cLow: { value: new THREE.Color(theme.low) }, cHigh: { value: new THREE.Color(theme.high) }, cSun: { value: new THREE.Color(theme.sun) }, uGlow: { value: 1 }, uSun: { value: new THREE.Vector3(0, 0.15, -1).normalize() }, uDisc: { value: theme.disc ?? 1 }, uTime: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; }',
    fragmentShader: NOISE + /* glsl */`
      varying vec3 vD; uniform vec3 cLow,cHigh,cSun,uSun; uniform float uGlow,uDisc,uTime;
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.);
        float a=acos(clamp(dot(d,uSun),-1.,1.));
        vec3 c=mix(cLow,cHigh,pow(smoothstep(0.,.62,y),.55));
        float cl=fbm(vec2(atan(d.x,-d.z)*3.2+uTime*.004,d.y*11.)); c*=.72+.62*cl;
        c+=cSun*exp(-a*5.2)*.62*uDisc; c+=cSun*smoothstep(.62,.9,cl)*exp(-a*2.4)*.35*uDisc;
        float r=.155; float disc=smoothstep(r,r-.004,a); float rim=exp(-abs(a-r)*70.); float wob=.75+.5*fbm(vec2(atan(d.x,d.y-uSun.y)*3.,uTime*.08));
        c=mix(c,c*.16,disc*uDisc*.88); c+=cSun*(rim*3.2*wob+exp(-max(a-r,0.)*22.)*.85)*uDisc;
        gl_FragColor=vec4(c*uGlow,1.); ${OUT} }`
  }));
  m.renderOrder = -10; m.frustumCulled = false; m.userData.u = u;
  return m;
}

/* ───────── mountains: path-traced relief, coloured here. Until it has loaded, the old ink-wash ranges stand in. ───────── */
const RANGE = [0, 1].map(() => ({ value: null }));
export function loadRanges(g, renderer) { const l = new THREE.TextureLoader(); Promise.all([0, 1].map((i) => l.loadAsync(`assets/scene/range${i}.webp`))).then((t) => { t.forEach((q, i) => { q.wrapS = THREE.RepeatWrapping; q.anisotropy = 4; q.premultiplyAlpha = false; renderer.initTexture(q); RANGE[i].value = q; }); g.userData.want = 1; }).catch(() => {}); }
export function makeMountains(haze) {
  const g = new THREE.Group(), shared = { tN: NOISE_TEX, cHaze: { value: new THREE.Color(haze) }, cSun: { value: new THREE.Color('#ffc25a') }, uGlow: { value: 1 }, uTime: { value: 0 }, uMix: { value: 0 }, uDip: { value: 1.05 } };
  [[-46, 26, 2.1, 0.0, 0.05], [-66, 40, 2.4, 11, 0.24], [-92, 58, 2.7, 27, 0.46], [-128, 78, 3.1, 53, 0.68]].forEach(([z, h, f, seed, far], k) => {
    const w = 170 + k * 70;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...shared, tR: RANGE[k % 2], uTile: { value: new THREE.Vector4([1, 1, -0.86, -0.8][k], [0, 0.07, 0.31, 0.62][k], [1.16, 1.2, 1.12, 1.06][k], 0) }, uSeed: { value: seed }, uF: { value: f }, uFar: { value: far }, uAspect: { value: w / h } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: NOISE + /* glsl */`
        varying vec2 vUv; uniform vec3 cHaze,cSun; uniform float uSeed,uF,uFar,uGlow,uTime,uAspect,uMix,uDip; uniform sampler2D tR; uniform vec4 uTile;
        float ridge(float x){ float a=0.; a+=.55*pow(vn(vec2(x*1.15+uSeed,3.)),1.6); a+=.3*pow(vn(vec2(x*3.1+uSeed,9.)),1.3); a+=.11*vn(vec2(x*9.+uSeed,5.)); a+=.05*vn(vec2(x*27.,uSeed)); a+=.02*vn(vec2(x*80.,uSeed)); return a; }
        void main(){ float x=(vUv.x-.5)*uAspect*uF; float mid=abs(vUv.x-.5)*2.;
          vec4 nw=vec4(0.); if(uMix>.002){ float vy=vUv.y*uTile.z*(1.+uDip*exp(-mid*mid*13.)); vec4 t=texture2D(tR,vec2((vUv.x-.5)*uTile.x+.5+uTile.y,vy)); if(vy>.985) t.a=0.; float a2=t.a*uMix; if(a2<.004){ if(uMix>.99) discard; } 
            float air=clamp(uFar*.62+t.b*.20,0.,1.), lee=exp(-mid*mid*5.); vec3 rock=vec3(.0045,.0045,.0065)+cHaze*(.030+.085*t.g*t.g);
            vec3 c=rock*(.45+.95*t.g)+cSun*pow(t.r,1.5)*(.05+.34*lee)*(1.-uFar*.55); c=mix(c,cHaze*(.22+.36*air)+cSun*lee*.04*air,air*.70);
            float lie=fbm(vec2(x*1.4+uTime*.018,vUv.y*6.+uTime*.006)); float m=smoothstep(.34,.0,vUv.y+.16*(lie-.5)); c=mix(c,cHaze*(.62+.55*lie)+cSun*lee*.05,m*.86);
            float band=smoothstep(.10,.0,abs(vUv.y-.27-.05*sin(x*.7+uSeed)-.07*(lie-.5)))*smoothstep(.45,.75,lie); c=mix(c,cHaze*.95+cSun*lee*.06,band*.42);
            nw=vec4(c*uGlow,t.a); if(uMix>.99){ gl_FragColor=nw; ${OUT} return; } }
          float top=ridge(x)*mix(.62,1.12,smoothstep(.04,.42,mid));
          float d=top-vUv.y; float a=smoothstep(0.,.006,d); if(a<.01&&uMix<.002) discard;
          float ink=fbm(vec2(x*7.,vUv.y*20.+x*3.)); vec3 c=mix(vec3(.004,.005,.007),cHaze*.55,uFar)*(.55+.9*ink);
          c+=cSun*exp(-d*46.)*.16*(1.-mid*.6)*(1.-uFar*.4);
          float m=smoothstep(.40,.0,vUv.y+.13*(fbm(vec2(x*1.6+uTime*.02,vUv.y*5.))-.5)); c=mix(c,cHaze*(.75+.4*ink),m*.85);
          float na=nw.a*uMix, oa=a*(1.-uMix), ta=na+oa; if(ta<.004) discard; gl_FragColor=vec4((nw.rgb*na+c*uGlow*oa)/ta,ta); ${OUT} }`
    }));
    m.position.set(0, h / 2 - 1.2, z); m.renderOrder = -9 + (3 - k) * 0.1 + 0; m.renderOrder = -9 + (3 - k); g.add(m);
  });
  g.userData.u = shared;
  return g;
}

/* ───────── still black water ───────── */
export function makeWater(tier, haze) {
  const shader = {
    name: 'Water',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uPulse: { value: new THREE.Vector4(0, 0, 0, 0) }, cHaze: { value: new THREE.Color(haze) }, cSun: { value: new THREE.Color('#ffc25a') }, cPulse: { value: new THREE.Color('#ffcf87') }, uGlow: { value: 1 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vS; varying vec3 vW; void main(){ vS=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: NOISE + /* glsl */`
      uniform sampler2D tDiffuse; uniform float uTime,uGlow; uniform vec4 uPulse; uniform vec3 cHaze,cSun,cPulse; varying vec4 vS; varying vec3 vW;
      void main(){ vec2 p=vW.xz; vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW);
        float n1=vn(p*vec2(.9,2.6)+vec2(uTime*.13,uTime*.32)), n2=vn(p*vec2(2.7,6.)-vec2(uTime*.2,uTime*.5));
        float r=length(p-uPulse.xy), w=exp(-pow((r-uPulse.z)*1.5,2.))*uPulse.w;
        vec2 off=(vec2(n1,n2)-.5)*vec2(.022,.05)/(1.+dist*.02)+normalize(p-uPulse.xy+.001)*w*.035;
        float fr=.1+.9*pow(clamp(1.-V.y,0.,1.),3.4); vec3 deep=vec3(.0025,.0035,.005);
        #ifdef REFLECT
          vec2 uv=vS.xy/vS.w+off; vec3 ref=texture2D(tDiffuse,uv).rgb*.7+texture2D(tDiffuse,uv+vec2(0.,.012)).rgb*.3;
        #else
          vec3 R=reflect(-V,normalize(vec3(off.x*3.,1.,off.y*3.))); vec3 ref=mix(cHaze*1.1,cHaze*.18,smoothstep(0.,.4,R.y))+cSun*pow(max(0.,1.-abs(R.x)*3.),3.)*.35*smoothstep(-.2,1.,-R.z);
        #endif
        vec3 c=mix(deep,ref,fr)+cPulse*w*.55; c=mix(c,cHaze*uGlow*.8,smoothstep(26.,64.,dist)*.8);
        gl_FragColor=vec4(c,1.); ${OUT} }`
  };
  let mesh;
  const geo = new THREE.PlaneGeometry(260, 260);
  if (tier.reflect) {
    mesh = new Reflector(geo, { textureWidth: Math.round(innerWidth * tier.reflect), textureHeight: Math.round(innerHeight * tier.reflect), clipBias: 0.002, shader, multisample: 0 });
    mesh.material.defines = { REFLECT: 1 };
  } else mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...shader, uniforms: THREE.UniformsUtils.merge([shader.uniforms, { textureMatrix: { value: new THREE.Matrix4() } }]) }));
  mesh.material.uniforms.tN = NOISE_TEX;
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* ───────── drifting mist banks ───────── */
export function makeMist(color, banks) {
  const g = new THREE.Group(), u = { tN: NOISE_TEX, uTime: { value: 0 }, cMist: { value: new THREE.Color(color) }, uGlow: { value: 1 } };
  banks.forEach(([x, y, z, w, h, o], k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...u, uO: { value: o }, uS: { value: k * 7.3 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: NOISE + `varying vec2 vUv; uniform vec3 cMist; uniform float uTime,uO,uS,uGlow; void main(){ vec2 e=smoothstep(0.,.32,vUv)*smoothstep(1.,.62,vUv); float n=fbm(vec2(vUv.x*4.+uTime*.03+uS,vUv.y*3.-uTime*.01+uS)); gl_FragColor=vec4(cMist*uGlow,smoothstep(.34,.85,n)*e.x*e.y*uO); ${OUT} }`
    }));
    m.position.set(x, y, z); m.layers.set(NOT_REFLECTED); m.renderOrder = 5; g.add(m);
  });
  g.userData.u = u;
  return g;
}

/* ───────── sparks: all motion on the GPU ───────── */
export function makeSparks(n, size, colorA, colorB, scale = 1) {
  const p = new Float32Array(n * 3), s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * size[0]; p[i * 3 + 1] = Math.random() * size[1]; p[i * 3 + 2] = (Math.random() - 0.5) * size[2]; s[i * 2] = Math.random(); s[i * 2 + 1] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
  const u = { uTime: { value: 0 }, uH: { value: size[1] }, cA: { value: new THREE.Color(colorA) }, cB: { value: new THREE.Color(colorB) }, uPx: { value: 1 }, uGain: { value: 1 }, uSwirl: { value: 0 }, uScale: { value: scale } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aS; uniform float uTime,uH,uPx,uSwirl,uScale; varying float vA; varying float vM;
      void main(){ vec3 p=position; float t=uTime*(.12+aS.x*.3); p.y=mod(p.y+t*1.1,uH); p.x+=sin(t*1.7+aS.y*40.)*.7+sin(p.y*1.3+aS.x*20.)*.3; p.z+=cos(t*1.3+aS.x*40.)*.7;
        float a=uSwirl*(.6+aS.x)/(1.+length(p.xz)*.12); p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
        vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(uPx*uScale*(14.+34.*aS.y*aS.y)/max(1.,-q.z),22.*uPx);
        vA=smoothstep(0.,.12,p.y/uH)*smoothstep(1.,.7,p.y/uH)*(.35+.65*pow(.5+.5*sin(uTime*(1.+aS.x*3.)+aS.y*50.),2.)); vM=aS.x; }`,
    fragmentShader: `uniform vec3 cA,cB; uniform float uGain; varying float vA,vM; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(mix(cA,cB,vM)*(1.+2.*smoothstep(.16,0.,d)),a*a*vA*uGain); ${OUT} }`
  }));
  m.frustumCulled = false; m.layers.set(NOT_REFLECTED); m.renderOrder = 6; m.userData.u = u;
  return m;
}

/* soft round glow */
let glowTex = null;
export function glow(color, size, opacity) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.42)'); g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c); glowTex.userData.shared = true;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size); s.layers.enable(0); return s;
}

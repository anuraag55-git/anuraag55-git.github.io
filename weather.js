/* One body of light that changes shape with the page. The same motes are embers at the start, six streams for
   the six projects, lanterns along a river of years, a lattice of stars, two strands for work and study,
   brush strokes for the artist, and at the end a spiral drawn into the rings. All motion runs on the GPU. */
import * as THREE from 'three';
import { NOT_REFLECTED } from './stage.js';
const KIND = { top: 0, rings: 1, projects: 2, evidence: 3, journey: 4, skills: 5, experience: 6, artist: 7, contact: 8 };
const TONE = { top: ['#ffb45a', '#ffe3b0'], rings: ['#ffc870', '#6fa8ff'], projects: ['#5fa8ff', '#ffd089'], evidence: ['#cfe0ff', '#8fb4ff'], journey: ['#ffae4e', '#ffdc9a'], skills: ['#9cc4ff', '#ffffff'], experience: ['#ffc76a', '#7fb0ff'], artist: ['#c9a2ff', '#ffd9f0'], contact: ['#ffc066', '#fff0cf'] };
export class Weather {
  constructor(n) {
    const s = new Float32Array(n * 4), g = new THREE.BufferGeometry(); for (let i = 0; i < n * 4; i++) s[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(s, 4));
    const u = this.u = { uT: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uM: { value: 1 }, uP: { value: 0 }, uPx: { value: 1 }, uGain: { value: 0 }, uNarrow: { value: 0 }, uDir: { value: 0 }, c0: { value: new THREE.Color(TONE.top[0]) }, c1: { value: new THREE.Color(TONE.top[1]) } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aR; uniform float uT,uA,uB,uM,uP,uPx,uGain,uNarrow,uDir; varying float vA,vC,vS;
        const float TAU=6.2831853;
        /* xyz = place, w = size. b = brightness */
        vec4 place(float k, vec4 r, out float b){ vec3 p; float s=1.; b=1.; float t=uT;
          if(k<.5){ float y=fract(r.x+t*(.035+r.y*.05)); float a=r.z*TAU+y*2.2; float q=mix(3.6,7.5,r.w)*(1.-y*.35); p=vec3(cos(a)*q+sin(t*.6+r.w*30.)*.3,y*9.,sin(a)*q-2.); b=smoothstep(0.,.08,y)*smoothstep(1.,.45,y); s=.8+r.y; }
          else if(k<1.5){ float a=r.x*TAU+t*(.10+.05*r.y); float q=4.9+(r.y-.5)*(r.z-.5)*2.4; p=vec3(3.15+sin(a)*q,2.6+sin(a*2.+t*.2)*.35+(r.w-.5)*.7,-3.3+cos(a)*q); s=.7+r.z*.6; }
          else if(k<2.5){ float n=floor(r.x*6.), y=fract(r.y+t*(.03+.012*n)); float a=n/6.*TAU+.5; p=vec3(mix(cos(a)*15.,0.,y*y)+sin(y*9.+n)*.9,mix(1.2+n*1.25,6.6,y)+sin(y*7.+n*2.+t*.3)*.35,mix(1.,-15.,y)); p+=(r.zwz-.5)*.32; b=smoothstep(0.,.15,y)*smoothstep(1.,.8,y); s=.8+.5*r.z; }
          else if(k<3.5){ p=vec3((r.x-.5)*20.,r.y*9.,-9.+r.z*13.); p.x+=sin(t*.12+r.w*20.)*.6; p.y+=cos(t*.1+r.z*20.)*.4; float beam=smoothstep(2.6,0.,abs(p.x*.8+p.y-5.2)); b=.18+beam; s=.5+r.w*.6; }
          else if(k<4.5){ float y=fract(r.x+t*.008+uP*.5); float z=mix(-42.,5.,y); float bank=(r.y<.5?-1.:1.)*(1.5+r.z*1.5); p=vec3(sin(z*.16+1.)*4.2+bank*(1.+y*.6),.22+.10*sin(t*1.3+r.w*20.)+r.w*r.w*1.1,z); b=smoothstep(0.,.1,y)*smoothstep(1.,.86,y)*(.75+.25*sin(t*3.+r.w*40.)); s=2.1+r.w*1.6; }
          else if(k<5.5){ vec3 c=floor(vec3(r.x*9.,r.y*6.,r.z*4.)); p=(c-vec3(4.,2.5,1.5))*vec3(2.5,1.7,3.6)+vec3(0.,4.2,-5.5); float e=fract(r.w*3.), ax=floor(r.w*3.); float run=fract(e+t*.05); p+=ax<.5?vec3(run*2.5,0.,0.):ax<1.5?vec3(0.,run*1.7,0.):vec3(0.,0.,run*3.6); float node=smoothstep(.10,.0,min(run,1.-run)); b=.30+node*1.3; s=.55+node*1.1; }
          else if(k<6.5){ float y=r.x, sd=r.y<.5?0.:3.14159; float a=y*11.+t*.35+sd; float q=1.75+.25*sin(y*20.+t); p=vec3(mix(-13.,13.,y),3.9+sin(a)*q,-3.6+cos(a)*q)+(r.zwz-.5)*.28; b=smoothstep(0.,.12,y)*smoothstep(1.,.88,y); s=.8+r.z*.5; }
          else if(k<7.5){ float n=floor(r.x*5.), y=r.y, w=clamp((fract(t*.045+n*.2)*1.5-y)*6.,0.,1.); float x=mix(-12.,12.,y); p=vec3(x,3.2+n*.75+sin(x*.32+n*1.7)*2.0*sin(y*3.14159),-4.6-n*.7); float wd=(.12+.75*pow(sin(y*3.14159),1.4))*(.6+.4*sin(n*2.+y*8.)); p.y+=(r.z-.5)*wd*2.; p.x+=(r.w-.5)*.5; b=w*(.45+.55*r.w)*smoothstep(1.,.75,abs(r.z-.5)*2.); s=.75; }
          else { float y=fract(r.x+t*.05); float a=r.y*TAU+(1.-y)*7.+t*.2; float q=mix(.35,9.5,pow(1.-y,1.5)); p=vec3(cos(a)*q,mix(6.55,4.95,1.-uNarrow)+sin(a)*q*.62,-1.8+sin(a*.5)*1.4*(1.-y)); b=smoothstep(0.,.2,y)*smoothstep(1.,.9,y); s=.7+r.z*.8; }
          if(k>1.5&&k<7.5&&abs(k-4.)>.5){ b*=k<3.5&&k>2.5?2.2:3.; s*=1.9; } else if(abs(k-4.)<.5) b*=1.8; return vec4(p,s); }
        void main(){ float b0,b1; vec4 A=place(uA,aR,b0), B=place(uB,aR,b1); float m=clamp(uM*1.7-aR.w*.7,0.,1.); m=m*m*(3.-2.*m); vec3 p=mix(A.xyz,B.xyz,m); float arc=sin(m*3.14159); /* between shapes they swing out and let the wind carry them */
          p+=arc*vec3(sin(aR.x*40.+uT)*2.2,cos(aR.y*40.+uT*.7)*1.2+uDir*2.4,cos(aR.z*40.)*2.4); if(uNarrow>.5) p.x*=.62; vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; float s=mix(A.w,B.w,m); gl_PointSize=clamp(uPx*s*30./max(1.5,-q.z),1.2*uPx,26.*uPx);
          vA=min(mix(b0,b1,m)*(1.+arc*.5)*uGain,1.6)*smoothstep(1.2,4.,-q.z); vC=aR.z; vS=s; }`,
      fragmentShader: `uniform vec3 c0,c1; varying float vA,vC,vS; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*4.5)*smoothstep(1.,.7,d); vec3 c=mix(c0,c1,vC)*(1.+1.6*smoothstep(.35,0.,d)); gl_FragColor=vec4(c,a*vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.layers.set(NOT_REFLECTED); this.now = 'top'; this.at = 0;
  }
  update(t, dt, section, progress, on, px, narrow, still) {
    const u = this.u, k = KIND[section] ?? 0; u.uT.value = still ? 40 : t; u.uP.value = progress; u.uPx.value = px; u.uNarrow.value = narrow ? 1 : 0;
    if (k !== u.uB.value && (u.uM.value > 0.55 || still)) { u.uDir.value = Math.sign(k - u.uB.value) * 0.5; u.uA.value = u.uB.value; u.uB.value = k; u.uM.value = 0; this.now = section; }
    u.uM.value = still ? 1 : Math.min(1, u.uM.value + dt / 1.9); const e = 1 - Math.exp(-dt * 1.8), c = TONE[this.now] || TONE.top; u.c0.value.lerp(_c.set(c[0]), still ? 1 : e); u.c1.value.lerp(_c.set(c[1]), still ? 1 : e);
    const want = on ? (['top', 'rings', 'contact'].includes(section) ? 0.55 : 0.62) * (narrow ? 0.7 : 1) : 0; u.uGain.value += (want - u.uGain.value) * (still ? 1 : e); this.mesh.visible = u.uGain.value > 0.004;
  }
}
const _c = new THREE.Color();

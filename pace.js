/* Keeps motion even. Times the graphics card, picks a frame rate the screen can hold without judder, and trims the
   render resolution in steps too small to see. An even 60 looks smoother than an uneven 90, so evenness comes first. */
const RATES = [6.06, 6.94, 8.33, 10, 11.1, 13.3, 16.67], nearest = (v) => RATES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
/* the screen's own rhythm, read while the page is still quiet and before any 3D is drawn */
const quiet = []; if (typeof requestAnimationFrame === 'function') { let l = 0; const f = (n) => { if (l && n - l > 2) quiet.push(n - l); l = n; if (quiet.length < 24) requestAnimationFrame(f); }; requestAnimationFrame(f); }
export class Pace {
  constructor(gl, { fixed = false, start = 1, floor = 0.62, eager = true } = {}) {
    this.gl = gl; this.fixed = fixed; this.scale = start; this.floor = floor; this.eager = eager; const g = [...quiet].sort((a, b) => a - b); this.refresh = g.length > 7 && g[g.length >> 2] < 20 ? nearest(g[g.length >> 2]) : 0; this.div = this.refresh && this.refresh < 11.5 && !eager ? 2 : 1; this.gpu = 0; this.cpu = 0; this.n = 0; this.odd = 0; this.odder = 0; this.gaps = []; this.dt = 0; this.late = 0; this.since = 0; this.poor = 0; this.calm = 0; this.q = []; this.ext = fixed ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }
  get budget() { return (this.refresh || 16.7) * this.div; }
  /* called on every screen refresh; false means this one is deliberately left alone */
  beat(raw) {
    if (this.fixed) return true;
    if (raw > 2 && raw < 60) { const g = this.gaps; g.push(raw); if (g.length > 60) g.shift(); if (g.length === 60 && ++this.n % 30 === 0) { const s = [...g].sort((a, b) => a - b), fast = s[12]; /* the short gaps show the screen's own rhythm even while frames are being missed */ const r = nearest(fast); if (this.refresh && s[2] > this.refresh * 1.6) { if (++this.odder > 5) { this.refresh = 0; this.odder = 0; } } else this.odder = 0; /* moved to a slower screen */
      if (!this.refresh || r < this.refresh - 0.5) { this.refresh = r; this.div = r < 11.5 && !this.eager ? 2 : 1; } } }
    if (this.div < 2) return true; this.odd = (this.odd + 1) % this.div; return this.odd === 0;
  }
  /* an even time step: small timer noise would otherwise show up as a tremble in slow camera moves */
  step(raw) { if (this.fixed) return raw; const b = this.budget; if (!this.dt || raw > b * 2.5 || raw > 100) { this.dt = raw; return raw; } this.dt += (raw - this.dt) * 0.18; const k = Math.round(raw / b); return k === 1 ? Math.min(raw * 1.25, Math.max(raw * 0.75, this.dt)) : raw; }
  begin() { if (!this.ext || this.open || this.q.length > 3) return; const q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open = q; }
  end() { if (!this.open) return; this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.q.push(this.open); this.open = null; }
  /* after each drawn frame: read finished timings and adjust. Returns true when the resolution changed */
  settle(raw, cpu) {
    if (this.fixed || document.hidden) return false; const gl = this.gl; this.cpu += (cpu - this.cpu) * 0.1; let fresh = false;
    if (this.ext) { const bad = gl.getParameter(this.ext.GPU_DISJOINT_EXT); while (this.q.length && gl.getQueryParameter(this.q[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.q.shift(), ms = Math.min(200, gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); if (!bad && ms > 0.05) { this.gpu = this.gpu ? this.gpu + (ms - this.gpu) * 0.14 : ms; fresh = true; } } }
    const b = this.budget; this.late += ((raw > b * 1.45 ? 1 : 0) - this.late) * 0.04; this.since += raw; if (this.since < 700) return false; // let start-up settle
    /* load: how full the frame is. Without a graphics timer, missed frames stand in for it */
    const seen = this.gpu / b, load = this.ext && this.gpu ? (this.late > 0.15 && seen > 0.5 ? Math.max(seen, 0.95) : seen) : /* the browser's own share of the card is not in the timing, but its missed frames are */ this.late > 0.12 ? 1.05 : this.late < 0.02 ? 0.72 : 0.84; if (this.ext && !fresh) return false; const was = this.scale;
    if (load > 0.86) this.scale = Math.max(this.floor, this.scale * (1 - Math.min(0.02, (load - 0.8) * 0.06))); else if (load < 0.70 && this.late < 0.05) this.scale = Math.min(1, this.scale * 1.0025);
    /* 120 Hz screens: full rate only while it can really be held */
    if (this.refresh && this.refresh < 11.5) { this.poor = this.div === 1 && (load > 0.98 || this.late > 0.2) && this.scale < 0.80 ? this.poor + raw : 0; this.calm = this.div === 2 && load < 0.36 && this.scale > 0.98 && this.cpu < this.refresh * 0.5 ? this.calm + raw : 0; if (this.poor > 900) { this.div = 2; this.poor = this.calm = 0; this.wait = (this.wait || 3000) * 2; } else if (this.calm > (this.wait || 3000)) { this.div = 1; this.calm = this.poor = 0; } }
    this.strain = this.scale <= this.floor + 0.005 && load > 1.02 ? (this.strain || 0) + raw : 0; if (this.div === 2 && this.refresh < 9 && this.strain > 2500) { this.div = 3; this.strain = 0; } // an even 40 before an uneven 50 return Math.abs(was - this.scale) > 1e-5;
  }
  report() { return { refresh: this.refresh, every: this.div, scale: +this.scale.toFixed(3), gpu: +this.gpu.toFixed(2), cpu: +this.cpu.toFixed(2), late: +this.late.toFixed(3), timer: !!this.ext }; }
}

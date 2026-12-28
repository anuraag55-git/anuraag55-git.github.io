/* The Artist section: two studies drawn live by code, and a sheet for the visitor.
   They are experiments in tone and line. None of them is presented as Anuraag's own artwork. */
import { fitCanvas, whileVisible, reduced } from './features.js';
const TAU = Math.PI * 2;

/* Tone: a still life shaded with thousands of short strokes. The pointer is the lamp. */
export function tone(canvas) {
  const S = fitCanvas(canvas); let lx = 0.32, ly = 0.24, tx = lx, ty = ly, touched = false;
  const move = (e) => { const r = canvas.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; touched = true; kick(); }; canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', move);
  const paper = () => { S.k.fillStyle = '#e9e4da'; S.k.fillRect(0, 0, S.w, S.h); S.changed = false; };
  /* a sphere, a tilted ring and a table edge, as height and normal at any point */
  const hit = (x, y) => { // x, y in units of canvas height, origin centre
    const sx = x + 0.34, sy = y + 0.02, sr = 0.27, d = sx * sx + sy * sy; if (d < sr * sr) { const z = Math.sqrt(sr * sr - d); return [sx / sr, sy / sr, z / sr, 1]; }
    const c = 0.92, s = 0.39, rx = (x - 0.4) * c + (y - 0.06) * s, ry = (-(x - 0.4) * s + (y - 0.06) * c) / 0.62, l = Math.hypot(rx, ry), q = (l - 0.27) / 0.085; if (Math.abs(q) < 1) { const nx = (rx / l) * q, ny = (ry / l) * q; return [nx * c - ny * s, nx * s + ny * c, Math.sqrt(1 - q * q), 1]; }
    return y > 0.24 ? [0, -0.93, 0.36, 2] : [0, 0, 1, 0];
  };
  let warm = 0;
  const kick = whileVisible(canvas, (t) => {
    const k = S.k, H = S.h, W = S.w; if (S.changed) { paper(); warm = 0; } if (!touched && !reduced) { tx = 0.5 + Math.cos(t * 0.35) * 0.32; ty = 0.25 + Math.sin(t * 0.5) * 0.14; } const mv = Math.hypot(tx - lx, ty - ly); lx += (tx - lx) * (reduced ? 1 : 0.09); ly += (ty - ly) * (reduced ? 1 : 0.09);
    if (reduced) paper(); else { k.fillStyle = `rgba(233,228,218,${0.014 + Math.min(0.09, mv * 0.5)})`; k.fillRect(0, 0, W, H); }
    const U = Math.min(H, W / 1.55), X = (lx * W - W / 2) / U, Y = (ly * H - H / 2) / U, n = reduced ? 14000 : warm++ < 60 ? 2200 : 900; k.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const px = Math.random() * W, py = Math.random() * H, x = (px - W / 2) / U, y = (py - H / 2) / U, h = hit(x, y); let dx = X - x, dy = Y - y, dz = 0.42; const m = Math.hypot(dx, dy, dz); dx /= m; dy /= m; dz /= m; let v = Math.max(0, h[0] * dx + h[1] * dy + h[2] * dz);
      if (h[3] === 0) v = 0.78 + 0.22 * v; if (h[3] !== 1) { const g = (px2, py2, r) => { const ex = x - px2 - (px2 - X) * 0.42, ey = y - py2 - 0.05; return Math.max(0, 1 - Math.hypot(ex, ey * 2.6) / r); }; if (h[3] === 2) v -= g(-0.34, 0.27, 0.36) * 0.75 + g(0.4, 0.28, 0.36) * 0.6; }
      const dark = Math.pow(1 - Math.max(0, Math.min(1, v)), 1.35); if (Math.random() > dark * 1.3) continue;
      const a = h[3] === 1 ? Math.atan2(h[0], -h[1]) + 0.25 : h[3] === 2 ? 0.06 : -0.75, len = (h[3] === 1 ? 10 : 17) * (0.5 + Math.random()), j = (Math.random() - 0.5) * 0.3; k.strokeStyle = Math.random() > 0.93 ? 'rgba(74,58,150,.34)' : `rgba(24,22,32,${0.2 + dark * 0.42})`; k.lineWidth = 0.6 + Math.random() * 1.5 * dark; k.beginPath(); k.moveTo(px - Math.cos(a + j) * len / 2, py - Math.sin(a + j) * len / 2); k.lineTo(px + Math.cos(a + j) * len / 2, py + Math.sin(a + j) * len / 2); k.stroke();
    }
  });
}

/* Line: a comic page with no characters, only the energy. Every panel aims at the pointer. */
export function line(canvas) {
  const S = fitCanvas(canvas); let mx = 0.6, my = 0.42, ax = mx, ay = my, hit = 0, touched = false; const seeds = Array.from({ length: 170 }, () => [Math.random(), Math.random(), Math.random()]);
  const move = (e) => { const r = canvas.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; touched = true; kick(); }; canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', (e) => { move(e); hit = 1; });
  const kick = whileVisible(canvas, (t, dt) => {
    const k = S.k, W = S.w, H = S.h; if (!touched && !reduced) { mx = 0.55 + Math.sin(t * 0.6) * 0.28; my = 0.45 + Math.cos(t * 0.47) * 0.22; } ax += (mx - ax) * (reduced ? 1 : 0.13); ay += (my - ay) * (reduced ? 1 : 0.13); hit = Math.max(0, hit - dt * 1.8); const f = Math.floor(t * 12), px = ax * W, py = ay * H, g = 9, sk = W * 0.09;
    k.fillStyle = '#f4f2ee'; k.fillRect(0, 0, W, H); const c1 = W * (0.6 + (ax - 0.5) * 0.12), c2 = H * (0.56 + (ay - 0.5) * 0.12);
    const panels = [[[0, 0], [c1 + sk, 0], [c1 - sk * 0.2, c2], [0, c2 + sk * 0.35]], [[c1 + sk + g, 0], [W, 0], [W, H], [c1 - sk * 0.9 + g, H]], [[0, c2 + sk * 0.35 + g], [c1 - sk * 0.2 - g * 0.3, c2 + g], [c1 - sk * 0.9, H], [0, H]]];
    panels.forEach((P, n) => {
      k.save(); k.beginPath(); P.forEach((q, i) => k[i ? 'lineTo' : 'moveTo'](q[0], q[1])); k.closePath(); k.clip(); k.fillStyle = n === 1 ? '#0c0a18' : '#fbfaf7'; k.fillRect(0, 0, W, H);
      if (n === 0) { // focus lines
        k.fillStyle = '#0c0a18'; const R = Math.hypot(W, H), r0 = H * (0.17 + hit * 0.12 + 0.012 * Math.sin(t * 9)); seeds.forEach((s, i) => { const a = (i / seeds.length) * TAU + (reduced ? 0 : Math.sin(f * 1.7 + i) * 0.008), w = 0.004 + s[0] * 0.02, r = r0 * (1 + s[1] * 1.1); k.beginPath(); k.moveTo(px + Math.cos(a) * r * 1.25, py + Math.sin(a) * r); k.lineTo(px + Math.cos(a - w) * R, py + Math.sin(a - w) * R); k.lineTo(px + Math.cos(a + w) * R, py + Math.sin(a + w) * R); k.fill(); });
      } else if (n === 1) { // speed
        const a = Math.atan2(py - H * 0.5, px - W * 1.25), c = Math.cos(a), s = Math.sin(a); seeds.forEach((q, i) => { const o = (q[0] - 0.5) * H * 2.4, p = ((q[1] + (reduced ? 0 : t * (0.5 + q[2] * 1.4))) % 1) * W * 2.2 - W * 1.1, len = 60 + q[2] * 260; const x = W * 0.82 + c * p - s * o, y = H * 0.5 + s * p + c * o; k.strokeStyle = q[2] > 0.86 ? '#a98bff' : q[2] > 0.74 ? '#ffd27a' : '#f4f2ee'; k.lineWidth = 0.6 + q[0] * 2.8; k.beginPath(); k.moveTo(x, y); k.lineTo(x + c * len, y + s * len); k.stroke(); });
      } else { // halftone, swelling away from the pointer
        k.fillStyle = '#0c0a18'; const d = 13; for (let y = c2 - sk; y < H + d; y += d * 0.86) for (let x = (Math.round(y / (d * 0.86)) % 2) * d * 0.5; x < c1; x += d) { const q = Math.min(1, Math.hypot(x - px, (y - py) * 1.1) / (H * 0.8)), r = d * 0.62 * Math.pow(q, 1.25) * (1 + 0.18 * Math.sin(q * 14 - t * 3) * (reduced ? 0 : 1)); if (r > 0.5) { k.beginPath(); k.arc(x, y, r, 0, TAU); k.fill(); } }
      }
      k.restore(); k.strokeStyle = '#0c0a18'; k.lineWidth = 4; k.beginPath(); P.forEach((q, i) => k[i ? 'lineTo' : 'moveTo'](q[0], q[1])); k.closePath(); k.stroke();
    });
  });
}

/* Did this stroke close into a circle? Used for the hidden gesture on the drawing sheet. */
export function isCircle(p) {
  if (p.length < 14) return false; const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length, R = p.map((q) => Math.hypot(q[0] - cx, q[1] - cy)), m = R.reduce((a, b) => a + b) / R.length; if (m < 45) return false;
  const dev = Math.sqrt(R.reduce((s, r) => s + (r - m) ** 2, 0) / R.length) / m, gap = Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) / m; let turn = 0; for (let i = 1; i < p.length; i++) { let d = Math.atan2(p[i][1] - cy, p[i][0] - cx) - Math.atan2(p[i - 1][1] - cy, p[i - 1][0] - cx); if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; turn += d; }
  return dev < 0.24 && gap < 0.75 && Math.abs(turn) > 5.2;
}

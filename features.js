/* Interactive pieces of the page: technology constellation, timeline, name seal,
   architecture traces and the dial navigation. Each draws only while it is on screen. */
import { RINGS, PROJECTS, PROJECT_ORDER, SKILLS, FLOWS, TIMELINE } from './data.js';

export const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'style') n.style.cssText = v; else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v); } n.append(...kids); return n; };
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;

/* run draw(t, dt) only while the element is visible */
export function whileVisible(node, draw) {
  let on = false, raf = 0, last = 0;
  const loop = (now) => { raf = 0; if (!on || document.hidden) return; draw(now / 1000, Math.min(0.05, (now - last) / 1000)); last = now; if (!reduced) raf = requestAnimationFrame(loop); };
  const kick = () => { if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  new IntersectionObserver((e) => { on = e[0].isIntersecting; kick(); }).observe(node);
  document.addEventListener('visibilitychange', kick);
  return kick; // with reduced motion, call this after a change to redraw once
}
export function fitCanvas(c) {
  const k = c.getContext('2d'), size = { w: 1, h: 1, k };
  const set = () => { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return; size.w = r.width; size.h = r.height; c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); k.setTransform(d, 0, 0, d, 0, 0); size.changed = true; };
  new ResizeObserver(set).observe(c); set(); return size;
}

/* ═════════ technology constellation ═════════
   Every tool is a star; the six projects sit in the middle in their ring colours.
   A thread joins a tool to each project whose own stack lists it. */
export function constellation(canvas, onPick) {
  const S = fitCanvas(canvas), tools = SKILLS.flatMap((s, a) => s.items.map((name) => ({ name, area: a })));
  const uses = (n) => PROJECT_ORDER.filter((k) => PROJECTS[k].tech.includes(n) || (n === 'SQLite' && k === 'aegis'));
  tools.forEach((t, i) => { const y = 1 - ((i + 0.5) / tools.length) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; t.v = [Math.cos(a) * r, y, Math.sin(a) * r]; t.uses = uses(t.name); t.lit = 0; });
  const hubs = PROJECT_ORDER.map((k, i) => ({ k, color: RINGS[PROJECTS[k].ring].color, v: [Math.cos(i / 6 * TAU) * 0.44, Math.sin(i / 6 * TAU * 2) * 0.2, Math.sin(i / 6 * TAU) * 0.44], lit: 0 }));
  let ry = 0.4, rx = -0.25, vy = 0, drag = null, area = 0, hover = -1, pinned = -1, mx = -1, my = -1;
  const proj = (v) => { const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx); const x = v[0] * cy + v[2] * sy, z = -v[0] * sy + v[2] * cy, y = v[1] * cx - z * sx, zz = v[1] * sx + z * cx, R = Math.min(S.w, S.h) * 0.37, p = 2.6 / (2.6 - zz); return [S.w / 2 + x * R * p, S.h / 2 - y * R * p, zz, p]; };
  const kick = whileVisible(canvas, (t, dt) => {
    const k = S.k; if (!drag) { ry += (0.16 + vy) * dt * (reduced ? 0 : 1); vy *= 0.95; } k.clearRect(0, 0, S.w, S.h);
    const P = tools.map((o) => proj(o.v)), H = hubs.map((h) => proj(h.v)); if (!drag && mx >= 0) { hover = -1; let best = 26; P.forEach((p, i) => { const d = Math.hypot(p[0] - mx, p[1] - my); if (d < best && p[2] > -0.5) { best = d; hover = i; } }); }
    const f = hover >= 0 ? hover : pinned; canvas.style.cursor = hover >= 0 ? 'pointer' : drag ? 'grabbing' : 'grab';
    tools.forEach((o, i) => { const on = f >= 0 ? i === f || (o.uses.some((u) => tools[f].uses.includes(u)) && tools[f].uses.length ? 0.45 : 0) : o.area === area; o.lit += ((on === true ? 1 : +on) - o.lit) * (reduced ? 1 : Math.min(1, dt * 7)); });
    hubs.forEach((h) => { const on = tools.some((o) => o.lit > 0.7 && o.uses.includes(h.k)); h.lit += ((on ? 1 : 0.25) - h.lit) * (reduced ? 1 : Math.min(1, dt * 7)); });
    k.lineCap = 'round';
    tools.forEach((o, i) => o.uses.forEach((u) => { const h = PROJECT_ORDER.indexOf(u), a = P[i], b = H[h], q = 0.2 + o.lit * 0.7; k.strokeStyle = hubs[h].color; k.globalAlpha = q * (0.45 + 0.55 * (a[2] + 1) / 2); k.lineWidth = 0.6 + o.lit * 1.1; const cx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.16, cy = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.16; k.beginPath(); k.moveTo(a[0], a[1]); k.quadraticCurveTo(cx, cy, b[0], b[1]); k.stroke();
      if (o.lit > 0.5 && !reduced) { const s = (t * 0.45 + i * 0.13) % 1, w = 1 - s; k.globalAlpha = o.lit; k.fillStyle = '#fff'; k.beginPath(); k.arc(w * w * a[0] + 2 * w * s * cx + s * s * b[0], w * w * a[1] + 2 * w * s * cy + s * s * b[1], 1.7, 0, TAU); k.fill(); } }));
    H.forEach((p, i) => { const h = hubs[i]; k.globalAlpha = 0.6 + h.lit * 0.4; k.strokeStyle = h.color; k.lineWidth = 3 + h.lit * 1.5; k.beginPath(); k.arc(p[0], p[1], (8 + h.lit * 3) * p[3], 0, TAU); k.stroke(); });
    P.map((p, i) => [p, i]).sort((a, b) => a[0][2] - b[0][2]).forEach(([p, i]) => { const o = tools[i], d = (p[2] + 1) / 2; k.globalAlpha = Math.min(1, 0.4 + d * 0.5 + o.lit * 0.5); k.fillStyle = o.lit > 0.3 ? '#ffe3a3' : '#9db2e8'; k.beginPath(); k.arc(p[0], p[1], (2.6 + o.lit * 2.6) * p[3], 0, TAU); k.fill(); if (o.lit > 0.2 || d > 0.6) { k.font = `${o.lit > 0.6 ? 700 : 500} ${(12.5 + o.lit * 4.5) * (0.85 + d * 0.2)}px Manrope, sans-serif`; k.globalAlpha = Math.min(1, o.lit * 1.1 + (d - 0.5) * 1.5); k.textAlign = 'center'; k.fillStyle = '#05060c'; k.lineWidth = 4; k.strokeStyle = 'rgba(5,6,14,.85)'; k.strokeText(o.name, p[0], p[1] - 11); k.fillStyle = o.lit > 0.3 ? '#fff3d3' : '#c3cff0'; k.fillText(o.name, p[0], p[1] - 11); } }); k.globalAlpha = 1;
  });
  const at = (e) => { const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; kick(); };
  canvas.addEventListener('pointermove', (e) => { at(e); if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; ry += dx * 0.006; rx = Math.max(-1, Math.min(1, rx + dy * 0.004)); vy = dx * 0.25; drag = [e.clientX, e.clientY, drag[2] + Math.abs(dx) + Math.abs(dy)]; } });
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); at(e); drag = [e.clientX, e.clientY, 0]; });
  const up = (e) => { if (drag && drag[2] < 8) { at(e); let best = 30, hit = -1; tools.forEach((o, i) => { const p = proj(o.v), d = Math.hypot(p[0] - mx, p[1] - my); if (d < best && p[2] > -0.5) { best = d; hit = i; } }); pinned = hit; if (hit >= 0) onPick(tools[hit]); } drag = null; kick(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; }); canvas.addEventListener('pointerleave', () => { mx = -1; hover = -1; });
  return { area(i) { area = i; pinned = -1; const c = tools.filter((o) => o.area === i), m = c.reduce((s, o) => [s[0] + o.v[0], s[1] + o.v[2]], [0, 0]); const to = -Math.atan2(m[0], m[1]); let d = (to - ry) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; if (reduced) ry += d; else vy = d * 3; kick(); }, debug: () => tools.map((o) => [o.name, ...proj(o.v).slice(0, 3)]) };
}

/* ═════════ timeline: drag through the years ═════════ */
export function timeline(root) {
  const A = 2023, B = 2027.6, big = el('p', { className: 't-year', 'aria-hidden': 'true' }), title = el('h3'), text = el('p'), range = el('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Move through the years' });
  const x = (at) => ((at - A) / (B - A)) * 100, line = el('div', { className: 't-line' }, el('i')), marks = TIMELINE.map((e, i) => el('button', { type: 'button', style: `left:${x(e.at)}%`, onclick: () => go(e.at, true) }, el('span', { textContent: e.label })));
  line.append(...marks, range); root.append(big, el('div', { className: 't-copy', 'aria-live': 'polite' }, title, text), line);
  let cur = -1, val = A, want = A, held = false, raf = 0;
  const paint = () => { range.value = ((val - A) / (B - A)) * 1000; line.style.setProperty('--p', x(val) + '%'); big.textContent = Math.min(2027, Math.floor(val + 0.001)); let i = 0; TIMELINE.forEach((e, k) => { if (val >= e.at - 0.12) i = k; }); if (i !== cur) { cur = i; title.textContent = TIMELINE[i].title; text.textContent = TIMELINE[i].text; marks.forEach((m, k) => { if (k === i) m.setAttribute('aria-current', 'true'); else m.removeAttribute('aria-current'); }); if (window.gsap && !reduced) window.gsap.fromTo([title, text], { opacity: 0, x: 18 }, { opacity: 1, x: 0, duration: 0.5, stagger: 0.06, ease: 'power3.out' }); } range.setAttribute('aria-valuetext', `${TIMELINE[i].label}: ${TIMELINE[i].title}`); };
  const run = () => { raf = 0; val += (want - val) * (reduced ? 1 : 0.12); if (Math.abs(want - val) < 0.004) val = want; paint(); if (val !== want) raf = requestAnimationFrame(run); };
  const go = (v, hold) => { if (hold) held = true; else if (held) return; want = Math.max(A, Math.min(B, v)); if (!raf) raf = requestAnimationFrame(run); };
  range.addEventListener('input', () => { held = true; want = val = A + (range.value / 1000) * (B - A); paint(); });
  range.addEventListener('change', () => { const near = TIMELINE.reduce((a, b) => (Math.abs(b.at - val) < Math.abs(a.at - val) ? b : a)); go(near.at, true); });
  paint(); return { scroll: (p) => go(A + p * (2026.98 - A)) }; // follows the page until the visitor takes hold
}

/* ═════════ a seal drawn from the letters of a name: same name, same seal ═════════ */
export function seal(canvas, name) {
  const S = fitCanvas(canvas), L = [...name.toUpperCase()].filter((c) => /\S/.test(c)); let start = 0, mx = 0, my = 0;
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; });
  const kick = whileVisible(canvas, (t) => {
    if (!start) start = t; const k = S.k, R = Math.min(S.w, S.h) / 2, age = reduced ? 9 : t - start; k.clearRect(0, 0, S.w, S.h); k.save(); k.translate(S.w / 2, S.h / 2); k.lineCap = 'round';
    L.forEach((c, i) => {
      const n = c.charCodeAt(0), r = R * (0.24 + 0.68 * (i + 0.5) / L.length), band = R * 0.6 / L.length, grow = Math.max(0, Math.min(1, age * 0.9 - i * 0.22)), e = 1 - Math.pow(1 - grow, 3), dir = i % 2 ? -1 : 1;
      const petals = 3 + (n % 7), sub = 2 + (n % 5), rot = dir * (reduced ? 0 : t * (0.05 + (n % 4) * 0.018)) + n; k.save(); k.translate(mx * (L.length - i) * 5, my * (L.length - i) * 5); k.rotate(rot);
      k.strokeStyle = i % 3 === 1 ? '#8ea6ff' : i % 3 === 2 ? '#b79bff' : '#f0c36a'; k.lineWidth = 1.5; k.beginPath(); const steps = 240; for (let s = 0; s <= steps * e; s++) { const a = (s / steps) * TAU, q = r + Math.sin(a * petals) * band * 0.36 + Math.sin(a * petals * sub) * band * 0.13; k[s ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } k.stroke();
      k.fillStyle = k.strokeStyle; for (let s = 0; s < petals * e; s++) { const a = ((s + 0.25) / petals) * TAU; k.beginPath(); k.arc(Math.cos(a) * (r + band * 0.36), Math.sin(a) * (r + band * 0.36), 2.1, 0, TAU); k.fill(); }
      k.restore();
    });
    k.fillStyle = '#ffe9b8'; k.font = `400 ${R * 0.2}px Aboreto, serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.globalAlpha = Math.min(1, age * 0.7); k.fillText(L[0] || '', 0, R * 0.015); k.restore();
  });
  return { kick };
}

/* ═════════ architecture trace ═════════ */
export function trace(key) {
  const f = FLOWS[key], how = PROJECTS[key].how, rows = Math.max(...f.nodes.map((n) => n[3])) + 1, at = Object.fromEntries(f.nodes.map((n) => [n[0], [(n[2] + 0.5) * 25, ((n[3] + 0.5) / rows) * 100]]));
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  const E = f.edges.map((e) => { const [a, b] = e.split('>'), p = document.createElementNS(NS, 'path'), [x1, y1] = at[a], [x2, y2] = at[b], m = (x1 + x2) / 2; p.setAttribute('d', x1 === x2 ? `M${x1} ${y1}C${x1 + 9} ${y1} ${x2 + 9} ${y2} ${x2} ${y2}` : `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`); svg.append(p); return { a, b, p }; });
  const N = f.nodes.map((n) => el('span', { textContent: n[1], style: `left:${at[n[0]][0]}%;top:${at[n[0]][1]}%` })), map = el('div', { className: 'flow', style: `--rows:${rows}`, 'aria-hidden': 'true' }, svg, ...N);
  const B = how.map((t, i) => el('li', {}, el('button', { type: 'button', textContent: t, onclick: () => { clearInterval(timer); show(i); } })));
  let timer = 0; const show = (i) => { const s = f.steps[i]; N.forEach((n, k) => n.classList.toggle('on', s.includes(f.nodes[k][0]))); E.forEach((e) => e.p.classList.toggle('on', s.includes(e.a) && s.includes(e.b))); B.forEach((b, k) => { const q = b.firstChild; if (k === i) q.setAttribute('aria-current', 'step'); else q.removeAttribute('aria-current'); }); };
  show(0); const node = el('div', { className: 'trace' }, map, el('ol', {}, ...B)); let i = 0;
  new IntersectionObserver((e) => { clearInterval(timer); if (e[0].isIntersecting && !reduced && !node.matches(':hover')) timer = setInterval(() => { if (!node.isConnected) return clearInterval(timer); i = (i + 1) % how.length; show(i); }, 2600); }).observe(node);
  node.addEventListener('pointerenter', () => clearInterval(timer)); return node;
}

/* ═════════ dial navigation ═════════ */
export function dial(root, onGo) {
  const face = el('div', { className: 'dial-face', 'aria-hidden': 'true' }), name = el('b'), list = el('ul'); const go = [];
  const light = (i) => { face.style.setProperty('--turn', `${-i * 36}deg`); face.style.setProperty('--c', RINGS[i].color); name.textContent = RINGS[i].name; [...face.querySelectorAll('i')].forEach((n, k) => n.classList.toggle('on', k === i)); go.forEach((b, k) => b.classList.toggle('on', k === i)); };
  const ring = el('div', { className: 'dial-ring' }, ...RINGS.map((r, i) => { const n = el('i', { style: `--a:${i * 36}deg;--rc:${r.color}`, onclick: () => onGo(i), onpointerenter: () => light(i) }); return n; }));
  face.append(ring, name);
  RINGS.forEach((r, i) => { const b = el('button', { type: 'button', textContent: r.name, style: `--rc:${r.color}`, onclick: () => onGo(i), onfocus: () => light(i), onpointerenter: () => light(i) }); go.push(b); list.append(el('li', {}, b)); });
  root.append(face, list); light(0); return { light };
}

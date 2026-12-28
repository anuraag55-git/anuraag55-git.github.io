/* Page behaviour: gate, scrolling, ring wheel, project worlds, galleries, sound controls. */
import { RINGS, RING_TEXT, PROJECTS, PROJECT_ORDER, SKILLS } from './data.js';
import { Soundtrack } from './audio.js';
import { el, reduced, constellation, timeline, seal, trace, dial } from './features.js';
import { tone, line, isCircle } from './artist.js';

const $ = (id) => document.getElementById(id);
const body = document.body, page = $('page');
const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
let scene = null;               // the 3D module, once it has started
let toastT; const toast = (m) => { $('toast').textContent = m; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 4500); };

/* ═════════ scrolling: one ticker for Lenis, GSAP and ScrollTrigger ═════════ */
let lenis = null;
if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
if (window.Lenis && gsap && !reduced) {
  lenis = new window.Lenis({ duration: 1.1, smoothWheel: true });
  lenis.on('scroll', () => ScrollTrigger.update());
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const goTo = (y, now) => { if (lenis) lenis.scrollTo(y, { immediate: !!now, force: true, duration: 1.3 }); else scrollTo({ top: typeof y === 'number' ? y : y.getBoundingClientRect().top + scrollY, behavior: now || reduced ? 'auto' : 'smooth' }); };
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const t = $(a.getAttribute('href').slice(1)); if (!t) return;
  e.preventDefault(); if (!$('mobileNav').hidden) menu(false);
  goTo(t); t.tabIndex = -1; t.focus({ preventScroll: true });
});

/* ═════════ dialogs: focus stays inside, returns to where it was ═════════ */
const stack = [];
function openDialog(node, { focus, onClose, keepPage } = {}) {
  stack.push({ node, onClose, back: document.activeElement });
  node.hidden = false; body.classList.add('locked'); if (lenis) lenis.stop();
  if (!keepPage) page.inert = true;
  if (stack.length > 1) stack[stack.length - 2].node.inert = true;
  (focus || node.querySelector('button')).focus({ preventScroll: true });
}
function closeDialog() {
  const d = stack.pop(); if (!d) return; d.node.hidden = true;
  if (stack.length) stack[stack.length - 1].node.inert = false;
  else { page.inert = false; body.classList.remove('locked'); if (lenis) lenis.start(); }
  if (d.back && d.back.isConnected) d.back.focus({ preventScroll: true });
}
document.addEventListener('keydown', (e) => {
  const d = stack[stack.length - 1]; if (!d) return;
  if (e.key === 'Escape') { e.preventDefault(); d.onClose(); }
  if (e.key === 'Tab') {
    const f = [...d.node.querySelectorAll('a[href],button:not([disabled]),input,[tabindex="0"]')].filter((n) => n.offsetParent !== null);
    const list = f.concat([$('playBtn'), $('muteBtn'), $('vol')]); if (!f.length) return;
    const i = list.indexOf(document.activeElement); const n = i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + list.length) % list.length; e.preventDefault(); list[n].focus();
  }
});

/* ═════════ soundtrack ═════════ */
const music = new Soundtrack('assets/soundtrack.m4a');
const player = $('player');
music.onChange((m) => {
  const on = m.state === 'playing' || m.state === 'loading';
  player.classList.toggle('on', on); player.classList.toggle('muted', m.muted);
  $('playBtn').setAttribute('aria-label', on ? 'Pause soundtrack' : 'Play soundtrack');
  $('muteBtn').setAttribute('aria-label', m.muted ? 'Unmute soundtrack' : 'Mute soundtrack'); $('muteBtn').setAttribute('aria-pressed', String(m.muted));
  $('soundToggle').setAttribute('aria-pressed', String(on)); $('soundLabel').textContent = m.state === 'loading' ? (m.progress ? `Sound ${Math.round(m.progress * 100)}%` : 'Sound loading') : on ? 'Sound on' : m.state === 'error' ? 'Sound unavailable' : 'Sound off';
  $('playerState').textContent = { off: 'Sound off', loading: m.progress ? `Loading ${Math.round(m.progress * 100)}%` : 'Loading', playing: m.muted ? 'Muted' : 'Playing', paused: 'Paused', error: 'Sound unavailable' }[m.state];
  if (m.state === 'error' && !m.told) { m.told = true; toast('The soundtrack could not be played in this browser. Everything else still works.'); }
});
$('playBtn').onclick = () => music.toggle();
$('muteBtn').onclick = () => music.setMuted(!music.muted);
$('vol').oninput = (e) => music.setVolume(e.target.value / 100);

/* ═════════ opening slide ═════════ */
const gate = $('gate'), enterBtn = $('enter'); let choice = null, sceneReady = false, entered = false;
const progress = (p) => { enterBtn.style.setProperty('--load', p * 100); if (p >= 1) { enterBtn.classList.add('ready'); $('gateStatus').textContent = ''; } };
let lit = false; const light = () => { if (lit) return; lit = true; enterBtn.classList.add('lit'); $('gateStatus').textContent = 'Turn the lock'; };
const splitter = document.querySelector('[data-split]');
const letters = [...splitter.textContent].map((c) => el('span', { className: 'ch', textContent: c })); splitter.replaceChildren(...letters);
if (gsap && !reduced) gsap.set(letters, { yPercent: 60, opacity: 0, rotationX: -70, transformPerspective: 600 });
/* ENTER sits exactly in the bore of the 3D lock, and leans towards the pointer */
let pull = [0, 0], lean = [0, 0];
const placeEnter = (x, y, d) => { lean[0] += (pull[0] - lean[0]) * 0.14; lean[1] += (pull[1] - lean[1]) * 0.14; enterBtn.style.setProperty('--d', Math.round(d) + 'px'); enterBtn.style.transform = `translate(${(x + lean[0]).toFixed(1)}px,${(y + lean[1]).toFixed(1)}px)`; };
gate.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = enterBtn.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, near = Math.hypot(dx, dy) < r.width * 0.9; pull = near && !reduced ? [dx * 0.16, dy * 0.16] : [0, 0]; });
[['pointerenter', 1], ['pointerleave', 0], ['focus', 1], ['blur', 0]].forEach(([n, v]) => enterBtn.addEventListener(n, () => { if (n !== 'focus' || enterBtn.matches(':focus-visible')) scene && scene.setEnterHover(v); }));
function arrive() { // the rings have locked together
  if (body.classList.contains('arrived')) return; body.classList.add('arrived');
  if (gsap && !reduced) { gsap.to(letters, { yPercent: 0, opacity: 1, rotationX: 0, duration: 1.5, ease: 'expo.out', stagger: { each: 0.07, from: 'center' } }); setTimeout(() => letters.forEach((l) => { l.style.opacity = 1; }), 3000); }
}
function release() { $('skipIntro').hidden = true; if (stack.length) return; body.classList.remove('locked'); if (lenis) lenis.start(); }
function begin() {
  if (entered || !choice || !sceneReady) return; entered = true;
  gate.classList.add('open'); body.classList.add('entered'); page.inert = false;
  const direct = location.hash.startsWith('#project-') ? location.hash.slice(9) : null;
  const skip = choice === 'skip' || reduced || !!location.hash;
  if (scene) scene.enter(skip); if (skip || !scene) { arrive(); release(); $('topbar').querySelector('a').focus({ preventScroll: true }); } else { $('skipIntro').hidden = false; $('skipIntro').focus({ preventScroll: true }); setTimeout(release, 5000); }
  if (PROJECTS[direct]) openProject(direct, true); else if (location.hash.length > 1 && $(location.hash.slice(1))) goTo($(location.hash.slice(1)), true);
}
function choose(c) { if (choice) return; if (c === 'enter' && !lit) return scene && scene.hurry(); /* Enter pressed during the film: go to the button */ choice = c; if (c === 'enter') enterBtn.classList.add('go'); if (!sceneReady) $('gateStatus').textContent = 'Almost ready'; begin(); }
enterBtn.onclick = () => choose('enter');
$('gateSkip').onclick = () => choose('skip');
$('soundToggle').onclick = () => music.toggle(); // the click is the visitor's consent
$('skipIntro').onclick = () => { if (scene) scene.finishIntro(true); arrive(); release(); $('topbar').querySelector('a').focus({ preventScroll: true }); };
page.inert = true; gate.tabIndex = -1; gate.focus({ preventScroll: true });
gate.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === gate) choose('enter'); });
gate.addEventListener('keydown', (e) => { if (e.key === 'Escape') choose('skip'); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && entered && !$('skipIntro').hidden) $('skipIntro').click(); });

import('./three-scene.js').then(async (m) => {
  await m.boot({ canvas: $('c'), level: () => music.bass(), onProgress: progress, onAssembled: arrive, onSeal: placeEnter, onLock: light,
    onHover: (i, x, y) => { const t = $('ringTip'); if (i < 0) return t.classList.remove('show'); t.textContent = RINGS[i].name; t.style.setProperty('--tip', RINGS[i].color); t.style.transform = `translate(${Math.min(x + 18, innerWidth - 220)}px,${y + 18}px)`; t.classList.add('show'); } });
  scene = m; window.TenRings = m; anchors(); sync();
}).catch((err) => { console.warn('3D scene unavailable; showing the page without it.', err); body.classList.add('no-webgl'); progress(1); light(); placeEnter(innerWidth / 2, innerHeight * 0.42, 170); }).finally(() => { sceneReady = true; begin(); });

/* ═════════ content from data.js ═════════ */
const techList = (t) => el('ul', { className: 'tech' }, ...t.map((x) => el('li', { textContent: x })));
PROJECT_ORDER.forEach((key) => {
  const p = PROJECTS[key];
const row = el('article', { className: 'project', style: `--ring:${RINGS[p.ring].color}` },
    el('button', { type: 'button', className: 'porthole', 'data-world': key, 'data-ring': p.ring, 'data-ring-scale': 1.4, 'data-ring-yaw': 0.12, 'aria-label': `Enter the ${p.title} world`, onclick: () => openProject(key) }, el('img', { src: `assets/world-${key}.jpg`, alt: '', width: 720, height: 720, loading: 'lazy', decoding: 'async' })),
    el('div', {}, el('h3', { textContent: p.title }), el('p', { className: 'short', textContent: p.short }), el('p', { className: 'body', textContent: RING_TEXT[key] }), techList(p.tech),
      el('div', { className: 'actions' }, el('button', { type: 'button', className: 'btn primary', textContent: 'Enter this world', 'data-world': key, onclick: () => openProject(key) }), el('a', { className: 'btn', href: p.links[0].href, target: '_blank', rel: 'noopener noreferrer', textContent: p.links[0].text }))));
  $('projectList').append(row);
});
function shot(g, title, list, i) {
  const im = el('img', { src: g.src, alt: g.cap || g.title, width: g.w, height: g.h, loading: 'lazy', decoding: 'async' });
  im.onerror = () => { im.replaceWith(el('span', { className: 'cap', textContent: 'This image could not be loaded.' })); };
  return el('button', { type: 'button', className: 'shot', 'aria-label': `View larger: ${g.cap || g.title}`, onclick: () => openViewer(list, i) }, el('span', { className: 'mat' }, im), el('b', { textContent: title }), el('span', { className: 'cap', textContent: g.cap || '' }));
}
const evidence = PROJECT_ORDER.flatMap((k) => PROJECTS[k].gallery.filter((g) => g.kind !== 'Artwork').map((g) => ({ ...g, of: PROJECTS[k].title })));
evidence.push({ src: 'assets/activity-dashboard.png', w: 1600, h: 900, kind: 'Data snapshot', cap: 'GitHub activity, generated from the contribution calendar on 26 December 2026', of: 'GitHub activity' });
$('wall').append(...evidence.map((g, i) => shot(g, g.of, evidence, i)));

/* skills: constellation and list say the same thing */
const projectButtons = (keys) => $('skillLinks').replaceChildren(...keys.map((k) => el('button', { type: 'button', className: 'btn', textContent: `Open ${RINGS[PROJECTS[k].ring].name}`, onclick: () => openProject(k) })));
const stars = constellation($('stars'), (t) => { $('skillTools').textContent = t.name; $('skillWhere').textContent = t.uses.length ? `Used in ${t.uses.map((k) => RINGS[PROJECTS[k].ring].name).join(', ')}.` : SKILLS[t.area].where; projectButtons(t.uses); if (scene) scene.pulse(7); });
function skill(i) {
  const s = SKILLS[i]; $('skillTools').textContent = s.items.join(', '); $('skillWhere').textContent = s.where; projectButtons(PROJECT_ORDER.filter((k) => s.items.some((t) => PROJECTS[k].tech.includes(t))));
  [...$('skillList').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); stars.area(i); if (scene) scene.pulse(7);
}
$('skillList').append(...SKILLS.map((s, i) => el('button', { type: 'button', textContent: s.title, onclick: () => skill(i) }))); skill(0);
const years = timeline($('timeline')); seal($('seal'), 'ANURAAG'); tone($('tone')); line($('line'));

/* ═════════ the ring wheel ═════════ */
const wheel = $('rings'); let ringNow = -1;
$('ringPicker').append(...RINGS.map((r, i) => el('li', {}, el('button', { type: 'button', 'aria-label': r.name, title: r.name, style: `--c:${r.color}`, onclick: () => toRing(i) }, el('span', {})))));
const wheelSpan = () => wheel.offsetHeight - innerHeight;
function toRing(i) { i = (i + 10) % 10; if (reduced) return showRing(i); goTo(wheel.offsetTop + ((i + 0.5) / 10) * wheelSpan()); }
function showRing(i) {
  if (scene && reduced) scene.setWheel(i); if (i === ringNow) return; ringNow = i; const r = RINGS[i];
  wheel.style.setProperty('--ring', r.color); $('ringName').textContent = r.name; $('ringText').textContent = RING_TEXT[r.key]; $('ringForm').textContent = r.form; $('ringGo').textContent = r.kind === 'project' ? 'Enter this world' : 'Go to this section';
  [...$('ringPicker').querySelectorAll('button')].forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  if (gsap && !reduced && entered) gsap.fromTo('.wheel-copy > *', { opacity: 0, x: -26 }, { opacity: 1, x: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out', overwrite: true });
}
function activate(i) { const r = RINGS[i]; if (scene) { scene.markVisited(i); scene.pulse(i); } if (r.kind === 'project') openProject(r.key); else goTo($(r.key)); }
$('ringPrev').onclick = () => toRing(ringNow - 1); $('ringNext').onclick = () => toRing(ringNow + 1); $('ringGo').onclick = () => activate(ringNow);
addEventListener('keydown', (e) => { if (stack.length || !entered || body.dataset.scene !== 'rings' || e.target.matches('input')) return; if (e.key === 'ArrowRight') toRing(ringNow + 1); if (e.key === 'ArrowLeft') toRing(ringNow - 1); });
showRing(0);

/* clicking or tapping a ring anywhere in the scene */
let down = null;
addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; }, { passive: true });
addEventListener('click', (e) => {
  if (!scene || !entered || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return;
  if (e.target.closest('a,button,input,p,h1,h2,h3,li,canvas#ink,#viewer,#gate')) return;
  const i = scene.pickAt(e.clientX, e.clientY, e.target); if (i < 0) return;
  if (body.dataset.scene === 'rings' && i !== ringNow) toRing(i); else activate(i);
});

/* ═════════ section state, read from the layout on scroll ═════════ */
const sections = [...document.querySelectorAll('main > section')], navs = [...document.querySelectorAll('.topnav a')];
function anchors() { const list = []; document.querySelectorAll('[data-ring]').forEach((n) => { list[+n.dataset.ring] = n; }); scene.setAnchors(list); }
function sync() {
  const mid = innerHeight * 0.52; let cur = sections[0];
  for (const s of sections) if (s.getBoundingClientRect().top < mid) cur = s;
  const r = cur.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  if (body.dataset.scene !== cur.dataset.scene) {
    body.dataset.scene = cur.dataset.scene;
    const id = cur.id === 'evidence' ? 'projects' : cur.id; navs.forEach((a) => { if (a.hash === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (scene) scene.setSection(cur.dataset.scene);
  }
  if (cur === wheel && !reduced) { const f = p * 10 - 0.5, i = Math.min(9, Math.max(0, Math.round(f))), d = f - i, e = Math.sign(d) * Math.max(0, Math.abs(d) - 0.27) / 0.23 * 0.5; if (scene) scene.setWheel(Math.min(9, Math.max(0, i + e))); showRing(i); } // rests on each ring, then moves on
  if (scene) scene.setProgress(p);
  if (cur.id === 'journey') { const t = $('timeline').getBoundingClientRect(); years.scroll(Math.min(1, Math.max(0, (innerHeight * 0.8 - t.top) / (innerHeight * 0.55)))); }
  $('topbar').classList.toggle('scrolled', scrollY > 60);
}
let ticking = false; const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; sync(); }); } };
addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); sync();
if (gsap && ScrollTrigger && !reduced) { // headings are uncovered as they arrive
  document.querySelectorAll('.chapter h2').forEach((h) => gsap.fromTo(h, { clipPath: 'inset(-10% 100% -10% 0)' }, { clipPath: 'inset(-10% -5% -10% 0)', duration: 1.2, ease: 'power3.inOut', scrollTrigger: { trigger: h, start: 'top 90%', once: true } }));
}

/* ═════════ project worlds ═════════ */
const W = $('world'), WS = $('worldScroll'); let openKey = null, busy = false, savedY = 0;
const PARTS = ['Introduction', 'Try it', 'The problem', 'How it works', 'Gallery'];
const LABS = {
  marketing: [['revenue', 'Revenue'], ['spend', 'Spend'], ['conversions', 'Conversions']],
  aeromind: [['procedure', 'What are the return-to-home procedures?'], ['mission', 'Create an inspection mission for the north warehouse.'], ['image', 'Analyse the inspection image.'], ['low', 'Is a 10-metre waypoint safe?']],
  jarvis: [['idle', 'Idle'], ['listening', 'Listening'], ['thinking', 'Thinking'], ['verifying', 'Verifying']],
  houseai: [['back', 'Back one'], ['next', 'Next feature'], ['all', 'Play all'], ['reset', 'Start again']],
  aegis: [['clear', 'All clear'], ['battery', 'Low battery'], ['fence', 'Geofence crossed']],
  neurobeats: [['play', 'Play the sequence']]
};
function buildWorld(key) {
  const p = PROJECTS[key], toggles = ['marketing', 'jarvis', 'aegis'].includes(key), say = el('p', { className: 'lab-say', 'aria-live': 'polite' });
  const btns = LABS[key].map(([v, t], i) => el('button', { type: 'button', className: 'btn' + (key === 'neurobeats' || v === 'next' ? ' primary' : ''), textContent: t, onclick: () => { if (toggles) btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btns[i]))); if (W.api) W.api.action('set', v); else say.textContent = 'This interaction needs 3D graphics, which are not available in this browser.'; } }));
  if (toggles) btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === (key === 'jarvis' ? 1 : 0))));
  const links = p.links.map((l) => el('a', { className: 'btn', href: l.href, textContent: l.text, ...(l.download ? { download: 'neurobeats-example.mid' } : { target: '_blank', rel: 'noopener noreferrer' }) }));
  const next = PROJECT_ORDER[(PROJECT_ORDER.indexOf(key) + 1) % 6], part = (...k) => el('section', { className: 'w-part' }, ...k.filter(Boolean));
  const gal = el('div', { className: 'w-gallery', tabIndex: 0, role: 'group', 'aria-label': 'Project images' }, ...p.gallery.map((g, i) => shot(g, g.kind, p.gallery, i)));
  WS.replaceChildren(
    part(el('h2', { id: 'worldTitle', textContent: p.title }), el('p', { className: 'big', textContent: p.short }), techList(p.tech), p.note && el('p', { className: 'w-note', textContent: p.note }), el('div', { className: 'actions' }, el('button', { type: 'button', className: 'btn primary', textContent: 'Look around', onclick: () => toPart(1) }), links[0].cloneNode(true))),
    part(el('h2', { textContent: p.lab }), el('div', { className: 'actions' }, ...btns), say, el('p', { className: 'w-note', textContent: p.labNote })),
    part(el('h3', { textContent: 'The problem' }), el('p', { className: 'big', textContent: p.problem }), el('h3', { textContent: 'Objective' }), el('p', { textContent: p.objective }), el('h3', { textContent: 'My contribution' }), el('p', { textContent: p.contribution })),
    part(el('h3', { textContent: 'How it works' }), trace(key), el('h3', { textContent: 'Key features' }), el('ul', { className: 'feat' }, ...p.features.map((t) => el('li', { textContent: t })))),
    part(el('h2', { textContent: 'Gallery' }), gal, el('div', { className: 'actions' }, ...links, el('button', { type: 'button', className: 'btn primary', textContent: `Next: ${RINGS[PROJECTS[next].ring].name}`, onclick: () => swapProject(next) }))));
  W.style.setProperty('--ring', RINGS[p.ring].color); W.say = say; W.btns = btns;
  $('worldDots').replaceChildren(...PARTS.map((t, i) => el('button', { type: 'button', textContent: t, onclick: () => toPart(i) })));
}
const toPart = (i) => WS.scrollTo({ top: WS.children[i].offsetTop, behavior: reduced ? 'auto' : 'smooth' });
function onWorldScroll() {
  const y = WS.scrollTop, parts = [...WS.children]; let u = 0;
  parts.forEach((s, i) => { const n = parts[i + 1]; if (y >= s.offsetTop - 1) u = i + (n ? Math.min(1, Math.max(0, (y - Math.max(s.offsetTop, n.offsetTop - innerHeight)) / Math.min(innerHeight, n.offsetTop - s.offsetTop))) : 0); });
  if (scene) scene.setWorldProgress(u / (parts.length - 1));
  [...$('worldDots').children].forEach((b, i) => { if (i === Math.round(u)) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
}
WS.addEventListener('scroll', () => requestAnimationFrame(onWorldScroll), { passive: true });
const remember = (hash) => { try { history.pushState(null, '', hash); } catch (e) { /* some preview frames forbid it */ } };
/* reaching for a project button is enough notice to have its world ready before the click lands */
const reach = (e) => { const b = e.target.closest && e.target.closest('button[data-world]'); if (b && scene && scene.prepareWorld) scene.prepareWorld(b.dataset.world); };
['pointerover', 'pointerdown', 'focusin'].forEach((n) => document.addEventListener(n, reach, { passive: true }));
async function openProject(key, fromUrl) {
  if (busy || openKey) return; busy = true; savedY = scrollY; if (lenis) lenis.stop();
  const back = document.activeElement; page.style.transition = 'opacity .5s'; page.style.opacity = 0;
  let api = null; try { if (scene) api = await scene.openWorld(key); } catch (err) { console.warn(err); }
  buildWorld(key); W.api = api || null; if (api) wire(api); openKey = key; body.classList.add('in-world'); back && back.focus && back.focus({ preventScroll: true });
  openDialog(W, { focus: $('worldClose'), onClose: closeProject }); WS.scrollTop = 0; onWorldScroll();
  if (gsap && !reduced) gsap.fromTo(WS.children[0].children, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, delay: 0.15, ease: 'power3.out' });
  if (location.hash !== '#project-' + key) remember('#project-' + key);
  busy = false;
}
function wire(api) { api.onInfo((t) => { W.say.textContent = t; }); api.onPlay((on) => { music.duck(on); W.btns[0].textContent = on ? 'Stop' : 'Play the sequence'; }); }
async function closeProject(fromPop) {
  if (busy || !openKey) return; busy = true; if (scene && W.api) await scene.closeWorld();
  openKey = null; W.api = null; body.classList.remove('in-world'); page.style.opacity = 1; closeDialog(); WS.replaceChildren(); goTo(savedY, true); busy = false;
  if (fromPop !== true && location.hash.startsWith('#project-')) remember('#projects');
  sync();
}
async function swapProject(key) { await closeProject(true); await openProject(key); }
$('worldClose').onclick = () => closeProject();
addEventListener('popstate', () => { const k = location.hash.startsWith('#project-') ? location.hash.slice(9) : null; if (!k && openKey) { while (stack.length > 1) closeDialog(); closeProject(true); } else if (PROJECTS[k] && !openKey) openProject(k); });

/* ═════════ image viewer: zoom, pan, keys, swipe ═════════ */
const V = $('viewer'), img = $('vImg'), stage = $('vStage'); let list = [], at = 0, z = 1, px = 0, py = 0;
const fit = () => { img.style.transform = `translate(${px}px,${py}px) scale(${z})`; stage.style.cursor = z > 1 ? 'grab' : 'zoom-in'; };
const zoom = (k, x = 0, y = 0) => { const n = Math.min(5, Math.max(1, z * k)); px = n === 1 ? 0 : x - (x - px) * (n / z); py = n === 1 ? 0 : y - (y - py) * (n / z); z = n; fit(); };
function show(i) {
  at = (i + list.length) % list.length; const g = list[at]; z = 1; px = py = 0; fit(); img.src = g.src; img.alt = g.cap || ''; $('vKind').textContent = g.kind; $('vCap').textContent = g.cap || ''; $('vCount').textContent = `${at + 1} of ${list.length}`; $('vPrev').disabled = $('vNext').disabled = list.length < 2;
  if (gsap && !reduced) gsap.fromTo(img, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.out' });
}
function openViewer(l, i) { list = l; openDialog(V, { focus: $('vClose'), onClose: closeDialog }); if (scene) scene.setPaused(true); show(i); }
new MutationObserver(() => { if (V.hidden && scene) scene.setPaused(false); }).observe(V, { attributes: true, attributeFilter: ['hidden'] });
$('vClose').onclick = closeDialog; $('vPrev').onclick = () => show(at - 1); $('vNext').onclick = () => show(at + 1); $('vIn').onclick = () => zoom(1.5); $('vOut').onclick = () => zoom(1 / 1.5);
addEventListener('keydown', (e) => { if (V.hidden) return; if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); if (e.key === '+' || e.key === '=') zoom(1.5); if (e.key === '-') zoom(1 / 1.5); });
const rel = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
stage.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, ...rel(e)); }, { passive: false });
const pts = new Map(); let pinch = 0, sx = 0, moved = 0;
stage.addEventListener('pointerdown', (e) => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); sx = e.clientX; moved = 0; pinch = 0; });
stage.addEventListener('pointermove', (e) => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; } else if (z > 1) { px += dx; py += dy; fit(); }
});
const up = (e) => { if (!pts.delete(e.pointerId)) return; if (pts.size) return; if (moved < 8) { if (e.target === stage && z === 1) closeDialog(); else z > 1 ? zoom(0.01) : zoom(2.4, ...rel(e)); } else if (z === 1 && !pinch && Math.abs(e.clientX - sx) > 60) show(at + (e.clientX < sx ? 1 : -1)); };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));

/* ═════════ ring map ═════════ */
const map = dial($('dial'), (i) => { menu(false); if (RINGS[i].kind === 'project') openProject(RINGS[i].key); else goTo($(RINGS[i].key)); });
function menu(open) { $('menuBtn').setAttribute('aria-expanded', String(open)); if (open) { openDialog($('mobileNav'), { focus: $('mobileClose'), onClose: () => menu(false) }); map.light(Math.max(0, body.dataset.scene === 'rings' ? ringNow : RINGS.findIndex((r) => r.key === body.dataset.scene))); } else closeDialog(); }
$('menuBtn').onclick = () => menu(true); $('mobileClose').onclick = () => menu(false);

/* ═════════ the eleventh ring ═════════ */
$('forge').addEventListener('submit', (e) => {
  e.preventDefault(); const name = $('guest').value.trim().replace(/\s+/g, ' '); if (!name) { $('guest').focus(); return; }
  if (scene) scene.forge(name); $('endTitle').textContent = `Welcome, ${name}`; $('endText').textContent = scene ? 'Eleven rings now. Yours is the outer one.' : 'Your ring needs 3D graphics to appear, but the invitation stands.';
  $('mailBtn').href = 'mailto:anupopuri889@gmail.com?subject=' + encodeURIComponent(`Hello from ${name}`);
});

/* ═════════ ink ═════════ */
{
  const c = $('ink'), k = c.getContext('2d'); let last = null, w = 6, gold = false;
  const paper = () => { k.fillStyle = '#efe5cf'; k.fillRect(0, 0, c.width, c.height); }; paper();
  const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  let path = [];
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); last = pos(e); path = [last]; w = 4; });
  c.addEventListener('pointermove', (e) => { if (!last) return; for (const q of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { const p = pos(q), v = Math.hypot(p[0] - last[0], p[1] - last[1]); w += (Math.max(2.5, 34 - v * 0.7) - w) * 0.18; k.strokeStyle = gold ? '#a8741c' : '#17120e'; k.lineCap = 'round'; k.lineWidth = w; k.beginPath(); k.moveTo(...last); k.lineTo(...p); k.stroke(); last = p; path.push(p); } });
  c.addEventListener('pointerup', () => { if (isCircle(path)) { if (scene) scene.salute(); toast('You drew a ring. The other ten noticed.'); } path = []; }); // the hidden gesture
  ['pointerup', 'pointercancel'].forEach((n) => c.addEventListener(n, () => { last = null; }));
  $('wipe').onclick = paper; $('inkGold').onclick = (e) => { gold = !gold; e.target.setAttribute('aria-pressed', String(gold)); };
}

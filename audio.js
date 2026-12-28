/* Soundtrack engine.

   The visitor only ever hears 02:35.00 to the end of the file, looping back to 02:35.00.

   Primary path (Web Audio): the original file is downloaded untouched and decoded in memory,
   then ONLY the samples from 155 s onward are copied into the playback buffer. The opening
   02:35 is not in the buffer at all, so no seek, stall or loop can ever play it, and the loop
   is sample-accurate with no gap.

   Fallback path (<audio>): used if Web Audio cannot decode the file. It stays muted until the
   seek to 155 s is confirmed, and guards the boundary on every time update.               */

export const LOOP_START = 155;
const SEAM = 0.006; // 6 ms ramp either side of the loop point, so the splice cannot click

let ctx = null;
export function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export class Soundtrack {
  constructor(url) {
    this.url = url;
    this.state = 'off';          // off | loading | playing | paused | error
    this.progress = 0;
    this.volume = 0.7;
    this.muted = false;
    this.wanted = false;         // does the visitor currently want music?
    this.offset = 0;             // seconds into the loop region
    this.listeners = new Set();
    this.level = 0;
  }
  onChange(fn) { this.listeners.add(fn); }
  set(state) { this.state = state; this.listeners.forEach((f) => f(this)); }

  /* Must be called from a click, so the browser lets sound start. */
  async play() {
    this.wanted = true;
    const c = audioContext();
    if (c && c.state !== 'running') c.resume().catch(() => {});
    if (this.state === 'playing' || this.state === 'loading') return;
    if (this.buffer) return this.startBuffer();
    if (this.el) return this.startElement();
    this.set('loading');
    try {
      if (!c) throw new Error('Web Audio unavailable');
      await this.load(c);
      if (this.wanted) this.startBuffer(); else this.set('paused');
    } catch (err) {
      console.warn('Soundtrack: using the <audio> fallback.', err);
      this.startElement();
    }
  }

  async load(c) {
    const res = await fetch(this.url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const total = Number(res.headers.get('content-length')) || 0;
    let bytes;
    if (res.body && total) {
      const reader = res.body.getReader();
      const parts = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        this.progress = Math.min(1, got / total);
        this.listeners.forEach((f) => f(this));
      }
      bytes = new Uint8Array(got);
      let at = 0; for (const p of parts) { bytes.set(p, at); at += p.length; }
      bytes = bytes.buffer;
    } else bytes = await res.arrayBuffer();

    const full = await new Promise((ok, no) => {
      const p = c.decodeAudioData(bytes, ok, no);
      if (p && p.then) p.then(ok, no);
    });
    if (full.duration <= LOOP_START + 1) throw new Error('File is shorter than the start point');
    const sr = full.sampleRate, from = Math.round(LOOP_START * sr), n = full.length - from;
    const tail = c.createBuffer(full.numberOfChannels, n, sr);
    const ramp = Math.round(SEAM * sr);
    for (let ch = 0; ch < full.numberOfChannels; ch++) {
      const d = tail.getChannelData(ch);
      d.set(full.getChannelData(ch).subarray(from));
      for (let i = 0; i < ramp; i++) { d[i] *= i / ramp; d[n - 1 - i] *= i / ramp; }
    }
    this.fileDuration = full.duration;
    this.buffer = tail;           // `full` goes out of scope here and is released
    this.master = c.createGain(); this.master.gain.value = 0;
    this.duckGain = c.createGain();
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 256; this.analyser.smoothingTimeConstant = 0.8;
    this.bins = new Uint8Array(this.analyser.frequencyBinCount);
    this.master.connect(this.duckGain); this.duckGain.connect(this.analyser); this.analyser.connect(c.destination);
  }

  startBuffer() {
    const s = ctx.createBufferSource();
    s.buffer = this.buffer;
    s.loop = true; s.loopStart = 0; s.loopEnd = this.buffer.duration;
    s.connect(this.master);
    s.start(0, this.offset);
    this.source = s; this.startedAt = ctx.currentTime;
    this.fade(this.muted ? 0 : this.volume, 1.6);
    this.set('playing');
  }

  startElement() {
    if (!this.el) {
      const a = new Audio(); this.el = a;
      a.preload = 'auto'; a.loop = false; a.muted = true; a.src = this.url;
      const home = () => { a.muted = true; a.currentTime = LOOP_START; };
      const audible = () => { a.muted = this.muted || a.currentTime < LOOP_START - 0.05; };
      a.addEventListener('loadedmetadata', () => { this.fileDuration = a.duration; home(); });
      a.addEventListener('seeked', () => { audible(); if (this.wanted && a.paused) a.play().catch(() => this.set('error')); });
      a.addEventListener('timeupdate', () => { if (a.currentTime < LOOP_START - 0.05) home(); else audible(); });
      a.addEventListener('ended', home);
      a.addEventListener('playing', () => this.set('playing'));
      a.addEventListener('error', () => this.set('error'));
      this.set('loading');
    } else {
      this.el.play().catch(() => this.set('error'));
    }
    this.el.volume = this.volume;
  }

  pause() {
    this.wanted = false;
    if (this.source) {
      const s = this.source; this.source = null;
      this.offset = this.regionTime(true);
      this.fade(0, 0.4);
      setTimeout(() => { try { s.stop(); } catch (e) { /* already stopped */ } s.disconnect(); }, 420);
      this.set('paused');
    } else if (this.el) { this.el.pause(); this.set('paused'); }
  }
  toggle() { if (this.state === 'playing' || (this.state === 'loading' && this.wanted)) this.pause(); else this.play(); }

  fade(to, secs) {
    if (!this.master) return;
    const g = this.master.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + secs);
  }
  setVolume(v) {
    this.volume = v;
    if (v > 0) this.muted = false;
    if (this.el) { this.el.volume = v; this.el.muted = this.muted; }
    if (this.source) this.fade(v, 0.08);
    this.set(this.state);
  }
  setMuted(m) {
    this.muted = m;
    if (this.el) this.el.muted = m;
    if (this.source) this.fade(m ? 0 : this.volume, 0.25);
    this.set(this.state);
  }
  /* lower the music while another sound plays */
  duck(on) {
    if (!this.duckGain) return;
    const g = this.duckGain.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? 0.12 : 1, t + 0.5);
  }

  regionTime(force) {
    if (!this.buffer) return this.el ? this.el.currentTime - LOOP_START : 0;
    if (!force && !this.source) return this.offset;
    return (this.offset + ctx.currentTime - this.startedAt) % this.buffer.duration;
  }
  /* Position in the ORIGINAL file, in seconds: always between 155 and the end. */
  position() { return LOOP_START + this.regionTime(); }

  /* 0..1 low-frequency energy, for the visuals */
  bass() {
    if (!this.analyser || this.state !== 'playing' || this.muted) { this.level *= 0.94; return this.level; }
    this.analyser.getByteFrequencyData(this.bins);
    let s = 0; for (let i = 1; i < 9; i++) s += this.bins[i];
    this.level += (s / (8 * 255) - this.level) * 0.25;
    return this.level;
  }
}

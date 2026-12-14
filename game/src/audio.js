// audio.js — synthesised sound, zero files. One job: Web Audio ambience + cues.
export class SoundEngine {
  constructor() { this.ctx = null; this.muted = false; this.wind = null; }
  ensure() {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  toggleMute() { this.muted = !this.muted; if (this.muted) this.stopWind(); return this.muted; }
  tone(freq, dur = 0.25, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
    const ctx = this.ensure(); if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination); osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  noiseBurst(dur = 0.15, gain = 0.1, freq = 400) {
    const ctx = this.ensure(); if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(ctx.destination); src.start();
  }
  startWind() {
    const ctx = this.ensure(); if (!ctx || this.wind) return;
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; data[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0.045;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.13; lg.gain.value = 190;
    lfo.connect(lg).connect(f.frequency);
    src.connect(f).connect(g).connect(ctx.destination); src.start(); lfo.start();
    this.wind = { src, lfo, g };
  }
  stopWind() { if (this.wind) { try { this.wind.src.stop(); this.wind.lfo.stop(); } catch {} this.wind = null; } }
  step() { this.noiseBurst(0.07, 0.05, 700); }
  horn() { this.tone(98, 1.4, 'sawtooth', 0.10); this.tone(147, 1.4, 'sawtooth', 0.07, 0.05); this.tone(196, 1.2, 'triangle', 0.09, 0.1); }
  hit() { this.noiseBurst(0.18, 0.16, 300); this.tone(70, 0.2, 'sine', 0.14, 0, 45); }
  chime() { this.tone(880, 0.7, 'sine', 0.09); this.tone(1320, 0.9, 'sine', 0.06, 0.12); }
  pickup() { this.tone(520, 0.15, 'triangle', 0.1); this.tone(780, 0.2, 'triangle', 0.1, 0.09); }
  victory() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.11, i * 0.17)); }
  death() { [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.6, 'sine', 0.1, i * 0.2)); }
}

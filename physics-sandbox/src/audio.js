// LOADLINE — tiny WebAudio sound kit. All sounds are synthesised in code;
// no audio files are loaded. Written fresh for this entry.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = on;
    if (on) this.ensure();
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    let node = src;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      src.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  click() { this.tone(660, 0.06, 'triangle', 0.25); }
  place() { this.tone(340, 0.09, 'triangle', 0.35, 220); }
  snap() { this.noise(0.12, 0.5, 900); this.tone(180, 0.12, 'sawtooth', 0.25, 70); }
  thud(strength) {
    const v = Math.min(1, 0.25 + (strength || 0) * 0.0012);
    this.tone(95, 0.14, 'sine', v, 45);
    this.noise(0.08, v * 0.5, 500);
  }
  boom() {
    this.noise(0.55, 0.9, 420);
    this.tone(70, 0.5, 'sine', 0.8, 30);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.4), i * 95);
    });
  }
  fail() {
    [330, 262, 196].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.25, 'sawtooth', 0.25), i * 120);
    });
  }
  crack() { this.noise(0.09, 0.6, 2400); }
}

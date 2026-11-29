// Harbour Run — sound: WebAudio only, no audio files.
// The engine hum, ring chime, landing thump and crash noise are all
// synthesised. Audio starts on the first user gesture; M mutes.
import { clamp } from './random.js';

export const audio = {
  ctx: null,
  master: null,
  engineOsc: null,
  engineGain: null,
  engineFilter: null,
  muted: false,

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: a sawtooth through a low-pass filter, pitch follows throttle.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 52;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
  },

  setEngine(throttle, speed, flying) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 48 + throttle * 70 + speed * 0.35;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(240 + throttle * 700, t, 0.1);
    const target = flying || speed > 2 ? 0.05 + throttle * 0.075 : 0.0;
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : target, t, 0.1);
  },

  blip(freq, delay, dur, vol) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  },

  ring() {
    this.blip(880, 0, 0.22, 0.32);
    this.blip(1318, 0.09, 0.3, 0.28);
  },

  land() {
    this.blip(72, 0, 0.35, 0.5);
    this.blip(660, 0.05, 0.18, 0.2);
  },

  crash() {
    if (!this.ctx) return;
    const dur = 0.7;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.5;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) {
      this.master.gain.value = this.muted ? 0 : 0.5;
    }
    return this.muted;
  },
};

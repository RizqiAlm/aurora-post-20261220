// Procedural WebAudio for AURORA POST: engine drone, polar wind, ring chimes,
// parcel whistle and landing thuds. No audio files, everything synthesized.

export class PostAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.windFilter = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineFilter.Q.value = 2.2;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 31;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    this.engineOsc.connect(engineFilter);
    sub.connect(subGain).connect(engineFilter);
    engineFilter.connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();
    sub.start();
    this.subOsc = sub;

    // Wind: looped noise buffer through a bandpass that opens with speed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 1.6;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 480;
    this.windFilter.Q.value = 0.7;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0;
    noise.connect(this.windFilter).connect(this.windGain).connect(ctx.destination);
    noise.start();
  }

  setFlight(throttle, speed01, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 54 + throttle * 74 + speed01 * 16;
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.09);
    this.subOsc.frequency.setTargetAtTime(base * 0.5, t, 0.09);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.045 + throttle * 0.05, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(340 + speed01 * 950, t, 0.15);
    this.windGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.012 + speed01 * 0.075, t, 0.18);
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  ring() {
    this.tone(880, 0.34, 'sine', 0.16);
    setTimeout(() => this.tone(1318, 0.42, 'sine', 0.13), 70);
    setTimeout(() => this.tone(1760, 0.5, 'triangle', 0.08), 150);
  }

  drop() {
    this.tone(1250, 0.55, 'sine', 0.07, 320);
  }

  thud(soft) {
    this.tone(soft ? 96 : 64, 0.28, 'sine', soft ? 0.14 : 0.3, 38);
  }

  fanfare() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.55, 'triangle', 0.14), i * 130));
  }

  stallWarn() {
    this.tone(392, 0.16, 'square', 0.045);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}

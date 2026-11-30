// EMBERFALL audio: WebAudio synthesis only, no asset files, no network.
// Chop thock, pickup blip, craft chime, wolf growl, night wind. M mutes.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch (e) {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },
    blip(freq, dur, type, vol) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    },
    chop() {
      // Short filtered noise thock: low square blip + fast decay.
      this.blip(140, 0.09, 'square', 0.16);
      this.blip(70, 0.12, 'triangle', 0.14);
    },
    pickup() {
      this.blip(660, 0.09, 'sine', 0.12);
      setTimeout(() => this.blip(880, 0.1, 'sine', 0.1), 55);
    },
    craft() {
      this.blip(523, 0.12, 'triangle', 0.12);
      setTimeout(() => this.blip(659, 0.12, 'triangle', 0.12), 80);
      setTimeout(() => this.blip(784, 0.18, 'triangle', 0.12), 160);
    },
    growl() {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(82, ctx.currentTime);
      o.frequency.linearRampToValueAtTime(55, ctx.currentTime + 0.55);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.65);
    },
    wind() {
      // Night ambient: a soft looping filtered-noise bed, started once.
      if (this.muted || this.windOn) return;
      const ctx = this.ensure();
      if (!ctx) return;
      this.windOn = true;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.12;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 320;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start();
      this.windSrc = src;
      this.windGain = g;
    },
  };
  return audio;
}

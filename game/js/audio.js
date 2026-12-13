/* Tideglass Descent — every sound is synthesized with WebAudio; no files. */
"use strict";
const Sound = {
  ctx: null, muted: false,
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },
  tone(freq, dur, type, vol, slideTo, delay) {
    if (this.muted) return;
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type || "sine"; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  play(name) {
    if (this.muted) return;
    switch (name) {
      case "card": this.tone(620, 0.09, "triangle", 0.08, 900); break;
      case "hit": this.tone(180, 0.16, "sawtooth", 0.14, 60); this.tone(90, 0.2, "square", 0.08, 45); break;
      case "bigHit": this.tone(130, 0.3, "sawtooth", 0.18, 40); this.tone(520, 0.18, "triangle", 0.1, 160, 0.03); break;
      case "block": this.tone(340, 0.12, "square", 0.07, 300); this.tone(510, 0.1, "triangle", 0.06); break;
      case "venom": this.tone(300, 0.22, "sine", 0.1, 110); break;
      case "heal": this.tone(523, 0.18, "sine", 0.09); this.tone(659, 0.2, "sine", 0.09, null, 0.1); this.tone(784, 0.26, "sine", 0.09, null, 0.2); break;
      case "gold": this.tone(1180, 0.09, "square", 0.05); this.tone(1560, 0.14, "square", 0.05, null, 0.07); break;
      case "power": this.tone(392, 0.24, "triangle", 0.1, 784); break;
      case "hurt": this.tone(220, 0.2, "sawtooth", 0.13, 90); break;
      case "die": this.tone(420, 0.5, "triangle", 0.12, 60); break;
      case "win": [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.11, null, i * 0.13)); break;
      case "lose": [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.36, "triangle", 0.11, null, i * 0.17)); break;
      case "click": this.tone(760, 0.05, "triangle", 0.05); break;
      case "turn": this.tone(440, 0.1, "sine", 0.06, 554); break;
    }
  },
};

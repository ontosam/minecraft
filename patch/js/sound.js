// Tiny WebAudio synth for Ezra's Pumpkin Patch — every sound is made in code
// (no audio files). Must be resumed on a user gesture (iOS autoplay policy).

export class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.lastBonk = 0;
  }

  resume() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(this.ctx.destination);
    }
    // 'suspended' at start, 'interrupted' after a call/Siri on iPad: try again.
    if (this.ctx.state !== 'running') { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => {}); }
  }

  tone(freq, dur, type = 'sine', gain = 0.15, slideTo = 0, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.03);
  }

  // A soft, low thump (a goodie landing in the soil).
  thump(gain = 0.2, freq = 120) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, dur = 0.09;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
    this.tone(freq, 0.1, 'sine', gain * 0.8, freq * 0.6);
  }

  // Pentatonic note n (0 = G4): every pop sounds friendly, bigger goodies sing lower and rounder.
  note(n) {
    const scale = [0, 2, 4, 7, 9];
    const oct = Math.floor(n / 5), s = scale[((n % 5) + 5) % 5];
    return 392 * Math.pow(2, oct + s / 12);
  }

  play(name, arg = 0) {
    switch (name) {
      case 'drop': this.tone(520, 0.1, 'sine', 0.1, 300); break;
      case 'land': {
        const now = (this.ctx && this.ctx.currentTime) || 0;
        if (now - this.lastBonk < 0.06) break;
        this.lastBonk = now;
        this.thump(Math.min(0.26, 0.08 + arg * 0.00018), 150 - Math.min(60, arg * 0.03));
        break;
      }
      case 'merge': {           // a bubbly two-note pop; arg = the goodie that grew (1..10)
        const n = 9 - Math.min(9, arg);
        this.tone(this.note(n), 0.13, 'triangle', 0.16, this.note(n) * 1.5);
        this.tone(this.note(n + 2), 0.2, 'sine', 0.14, 0, 0.07);
        break;
      }
      case 'new':               // first time growing this goodie
        [0, 2, 4, 5, 7].forEach((s, i) => this.tone(this.note(s + 3), 0.18, 'triangle', 0.12, 0, 0.1 + i * 0.07));
        break;
      case 'harvest':
        [0, 2, 4, 5, 7, 9, 10].forEach((s, i) => this.tone(this.note(s), 0.24, 'triangle', 0.13, 0, i * 0.08));
        this.tone(this.note(10), 0.6, 'sine', 0.1, 0, 0.6);
        break;
      case 'warn': this.tone(330, 0.12, 'triangle', 0.08); this.tone(330, 0.12, 'triangle', 0.08, 0, 0.2); break;
      case 'over':              // a soft "aww", not a scary buzzer
        [7, 5, 4, 2].forEach((s, i) => this.tone(this.note(s), 0.22, 'sine', 0.12, 0, i * 0.14));
        break;
      case 'best':
        [0, 2, 4, 7, 9].forEach((s, i) => this.tone(this.note(s + 5), 0.2, 'triangle', 0.12, 0, i * 0.09));
        break;
      case 'click': this.tone(640, 0.06, 'sine', 0.09, 820); break;
      case 'deny': this.tone(180, 0.1, 'triangle', 0.06); break;
    }
  }
}

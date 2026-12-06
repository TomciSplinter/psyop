// Sound, all made in the browser: a slow dream pad, glassy bells, wind, a low robot chant, tape hiss,
// and small interface noises. Nothing is downloaded.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.mood = 'day'; this.started = false; try { this.muted = localStorage.getItem('psyop_mute') === '1'; } catch (e) { } }
  preload() { }
  init() {
    if (this.ctx) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = .01; comp.release.value = .3;
    this.master.connect(comp); comp.connect(c.destination);
    // a long washed-out room
    const len = c.sampleRate * 4.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (1 + .5 * Math.sin(i * .0007 + ch)); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = c.createGain(); this.revG.gain.value = .55; this.rev.connect(this.revG); this.revG.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0; this.music.connect(this.master); this.music.connect(this.rev);
    this.sfxG = c.createGain(); this.sfxG.gain.value = .8; this.sfxG.connect(this.master); this.sfxG.connect(this.rev);
    const n = c.sampleRate * 2, nb = this.noiseBuf = c.createBuffer(1, n, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < n; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  setMuted(m) { this.muted = m; try { localStorage.setItem('psyop_mute', m ? '1' : '0'); } catch (e) { } if (this.master) this.master.gain.setTargetAtTime(m ? 0 : .9, this.ctx.currentTime, .05); }
  noise(loop = true) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = loop; return s; }
  /* ----- the bed: starts once, then drifts for ever ----- */
  start() {
    if (!this.ctx || this.started) return; this.started = true; const c = this.ctx, t = c.currentTime;
    this.music.gain.setTargetAtTime(.62, t, 1.2);
    // tape wobble shared by everything pitched
    const wob = c.createOscillator(); wob.frequency.value = .23; const wobG = this.wobG = c.createGain(); wobG.gain.value = 5; wob.connect(wobG); wob.start();
    // pad: three detuned saw voices per note through a slow filter
    this.padF = c.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 620; this.padF.Q.value = .6;
    const padG = this.padG = c.createGain(); padG.gain.value = .11; this.padF.connect(padG); padG.connect(this.music);
    const lfo = c.createOscillator(); lfo.frequency.value = .05; const lg = c.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(this.padF.frequency); lfo.start();
    this.voices = [];
    for (let i = 0; i < 4; i++) { const v = { o: [], g: c.createGain() }; v.g.gain.value = 0; v.g.connect(this.padF);
      for (const d of [-7, 0, 6]) { const o = c.createOscillator(); o.type = i % 2 ? 'sawtooth' : 'triangle'; o.detune.value = d; wobG.connect(o.detune); o.connect(v.g); o.start(); v.o.push(o); }
      this.voices.push(v); }
    // wind
    const w = this.noise(), wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = .7; const wg = this.windG = c.createGain(); wg.gain.value = .05;
    const wl = c.createOscillator(); wl.frequency.value = .09; const wlg = c.createGain(); wlg.gain.value = 240; wl.connect(wlg); wlg.connect(wf.frequency); wl.start();
    w.connect(wf); wf.connect(wg); wg.connect(this.music); w.start();
    // tape hiss
    const h = this.noise(), hf = c.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 5200; const hg = c.createGain(); hg.gain.value = .012; h.connect(hf); hf.connect(hg); hg.connect(this.master); h.start();
    // the chant: a low saw through "oh"-shaped resonances
    const ch = this.chantO = c.createOscillator(); ch.type = 'sawtooth'; ch.frequency.value = 65.4; wobG.connect(ch.detune);
    const cg = this.chantG = c.createGain(); cg.gain.value = 0; cg.connect(this.music);
    for (const [f, q, g] of [[380, 9, 1], [820, 11, .5], [2500, 12, .16]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const gg = c.createGain(); gg.gain.value = g; ch.connect(b); b.connect(gg); gg.connect(cg); }
    ch.start();
    this.step = 0; this.nextT = t + .2; this.bellT = t + 3; this.tick();
  }
  // chords per mood, as semitone offsets from a root
  prog() {
    const P = { day: { root: 53, ch: [[0, 7, 11, 16], [-3, 4, 9, 12], [-5, 2, 7, 11], [-7, 0, 5, 9]], sc: [0, 2, 4, 7, 9], chant: .035 },
      dusk: { root: 50, ch: [[0, 7, 10, 15], [-4, 3, 8, 12], [-2, 5, 10, 14], [-7, 0, 3, 10]], sc: [0, 3, 5, 7, 10], chant: .06 },
      night: { root: 45, ch: [[0, 7, 12, 14], [1, 8, 12, 15], [-2, 5, 10, 13], [0, 6, 12, 15]], sc: [0, 1, 3, 6, 7, 10], chant: .1 } };
    return P[this.mood] || P.day;
  }
  setMood(m) { this.mood = m; if (this.chantG) { const p = this.prog(); this.chantG.gain.setTargetAtTime(p.chant, this.ctx.currentTime, 2); this.chantO.frequency.setTargetAtTime(440 * Math.pow(2, (p.root - 12 - 69) / 12), this.ctx.currentTime, 1.5); } }
  tick() {
    if (!this.ctx) return; const c = this.ctx, now = c.currentTime;
    if (now > this.nextT - .3) {
      const p = this.prog(), ch = p.ch[this.step % p.ch.length], at = this.nextT, len = 9;
      this.voices.forEach((v, i) => { const f = 440 * Math.pow(2, (p.root + ch[i] - 69) / 12); v.o.forEach(o => o.frequency.setTargetAtTime(f, at, .9)); v.g.gain.setTargetAtTime(.5 + (i === 0 ? .3 : 0), at, 1.6); });
      this.chantG.gain.setTargetAtTime(p.chant * (this.step % 2 ? 1 : .55), at, 2.5);
      this.step++; this.nextT += len;
    }
    if (now > this.bellT) { const p = this.prog(); const n = p.sc[(Math.random() * p.sc.length) | 0] + 12 * (1 + ((Math.random() * 2) | 0)); this.bell(p.root + n, .05 + Math.random() * .05); if (Math.random() < .35) this.bell(p.root + n + 7, .03, .35); this.bellT = now + 1.8 + Math.random() * 4.5; }
    clearTimeout(this.tm); this.tm = setTimeout(() => this.tick(), 250);
  }
  bell(midi, vol = .06, delay = 0, dest = this.music) {
    const c = this.ctx, t = c.currentTime + delay, f = 440 * Math.pow(2, (midi - 69) / 12), g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + 3.2);
    for (const [m, a] of [[1, 1], [2.76, .35], [5.4, .12]]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; if (this.wobG) this.wobG.connect(o.detune); const og = c.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 3.3); }
    g.connect(dest);
  }
  /* ----- interface noises ----- */
  env(node, t, a, d, vol) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0006, t + a + d); node.connect(g); g.connect(this.sfxG); return g; }
  tone(f, dur = .12, vol = .12, type = 'square', slide = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur); this.env(o, t, .004, dur, vol); o.start(t); o.stop(t + dur + .05); }
  burst(dur = .25, vol = .2, f0 = 3000, f1 = 300, q = 1.2) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = this.noise(false), f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f); this.env(f, t, .01, dur, vol); s.start(t, Math.random()); s.stop(t + dur + .1); }
  blip() { this.tone(880, .07, .07, 'square'); }
  click() { this.tone(1900, .025, .05, 'square'); }
  whoosh() { this.burst(.7, .16, 300, 2600, .8); }
  pop() { this.tone(240, .16, .12, 'sine', 3.2); this.burst(.12, .08, 5000, 2000, 2); }
  zap() { this.burst(.45, .22, 6000, 900, 3); this.tone(1400, .3, .05, 'sawtooth', .2); }
  stare() { this.tone(98, .9, .1, 'sawtooth', .98); this.burst(.3, .08, 1200, 500, 4); }
  pull() { this.tone(180, 1.1, .08, 'triangle', 1.9); }
  ding() { for (const [f, d] of [[1046, 0], [1318, .09], [1568, .18]]) setTimeout(() => this.tone(f, .5, .07, 'sine'), d * 1000); }
  // the boot chord when the feed opens
  boot() { if (!this.ctx) return; [57, 64, 69, 73, 76, 81].forEach((m, i) => this.bell(m, .09, i * .11, this.sfxG)); this.burst(1.6, .1, 200, 5000, .6); }
  play(name) { if (this.ctx && typeof this[name] === 'function') this[name](); }
}

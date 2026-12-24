// Everything you hear is synthesised here. No samples.
const BPM = 150, BEAT = 60 / BPM, S16 = BEAT / 4;
const hz = m => 440 * 2 ** ((m - 69) / 12);
const CHORDS = [[53, 56, 60, 63], [49, 53, 56, 60], [56, 60, 63, 67], [51, 55, 58, 62]]; // Fm7 Dbmaj7 Abmaj7 Ebmaj7
const HOOK = [[0, 84], [1.5, 80], [2, 82], [3, 79], [4, 80], [5.5, 77], [6, 79], [7, 75],
  [8, 84], [9.5, 87], [10, 84], [11, 82], [12, 82], [13, 79], [14, 80], [15, 82]];
// Each element has its own key, progression, groove and lead.
const STYLE = {
  lightning: { shift: 0, chords: CHORDS, hook: HOOK, kicks: b => b % 2 ? [0, 1.5, 2.75] : [0, 2.5], rates: [2, 4, 3, 6], cut: 6500, lead: 'pluck', growl: 1500 },
  fire: { shift: -2, chords: [[53, 56, 60, 65], [54, 58, 61, 65], [53, 56, 60, 65], [51, 55, 58, 63]], kicks: () => [0, 1, 2, 3], rates: [4, 3, 4, 6], cut: 5200, lead: 'pluck', growl: 2600,
    hook: [[0, 77], [.75, 77], [1.5, 80], [2.5, 77], [4, 78], [4.75, 78], [5.5, 82], [6.5, 80], [8, 77], [8.75, 80], [9.5, 84], [10.5, 82], [12, 87], [13, 84], [14, 82], [15, 79]] },
  ice: { shift: 3, chords: [[49, 53, 56, 60], [51, 55, 58, 62], [53, 56, 60, 63], [56, 60, 63, 67]], kicks: b => b % 2 ? [0, 2.75] : [0, 2.5], rates: [1, 2, 1, 2], cut: 8000, lead: 'bell', growl: 800,
    hook: [[0, 84], [.5, 87], [1, 92], [2.5, 91], [3, 87], [4, 86], [4.5, 87], [5, 91], [6.5, 87], [8, 84], [8.5, 87], [9, 92], [10.5, 94], [11, 91], [12, 96], [13.5, 94], [14, 91], [15, 87]] },
  void: { shift: -5, chords: [[53, 56, 60, 67], [49, 53, 56, 63], [46, 53, 56, 61], [48, 52, 55, 58]], kicks: b => b % 2 ? [0, 3.25] : [0, 1.75], rates: [1, 3, 2, 3], cut: 3600, lead: 'bell', growl: 1100,
    hook: [[0, 79], [3, 80], [4, 77], [7, 75], [8, 73], [11, 77], [12, 76], [14, 79]] },
  kame: { shift: 2, chords: [[49, 53, 56, 60], [51, 55, 58, 63], [53, 56, 60, 65], [56, 60, 63, 68]], kicks: b => b % 2 ? [0, 1, 2, 3] : [0, 1, 2, 2.75], rates: [4, 4, 2, 6], cut: 7500, lead: 'pluck', growl: 1900,
    hook: [[0, 80], [.75, 84], [1.5, 87], [2.5, 84], [4, 82], [4.75, 87], [5.5, 91], [6.5, 87], [8, 84], [8.75, 89], [9.5, 92], [10.5, 89], [12, 92], [13, 91], [13.75, 92], [14.5, 96]] },
  rasengan: { shift: 0, chords: [[53, 56, 60, 63], [51, 55, 58, 63], [49, 53, 56, 61], [51, 55, 58, 63]], kicks: b => [0, .75, 1.5, 2.5], rates: [3, 6, 3, 6], cut: 6000, lead: 'pluck', growl: 1700,
    hook: [[0, 84], [.5, 82], [1, 80], [1.5, 79], [2, 77], [3, 80], [4, 82], [4.5, 80], [5, 79], [5.5, 75], [6, 79], [8, 80], [8.5, 82], [9, 84], [10, 87], [12, 87], [12.5, 84], [13, 82], [14, 84]] },
  spirit: { shift: -3, chords: [[56, 60, 63, 68], [51, 55, 58, 63], [53, 56, 60, 65], [49, 53, 56, 61]], kicks: b => b % 2 ? [0, 2, 3] : [0, 2], rates: [2, 2, 4, 4], cut: 9000, lead: 'bell', growl: 1200,
    hook: [[0, 80], [1, 84], [2, 87], [3, 92], [4, 91], [5.5, 87], [6.5, 82], [8, 84], [9, 89], [10, 92], [11, 96], [12, 96], [13, 92], [14, 89], [15, 92]] },
  saiyan: { shift: 4, chords: [[49, 53, 56, 61], [51, 55, 58, 63], [53, 56, 60, 65], [56, 60, 63, 68]], kicks: () => [0, 1, 2, 3], rates: [4, 6, 4, 8], cut: 9000, lead: 'pluck', growl: 2700,
    hook: [[0, 85], [.5, 85], [1, 87], [1.5, 92], [3, 89], [4, 87], [4.5, 87], [5, 89], [5.5, 94], [7, 91], [8, 92], [9, 89], [10, 94], [11, 92], [12, 97], [13.5, 96], [14, 94], [15, 92]] },
  shrine: { shift: -7, chords: [[53, 60, 65, 66], [54, 58, 61, 66], [53, 60, 65, 66], [52, 58, 61, 67]], kicks: b => [0, .5, 1.5, 2.5, 3.5], rates: [2, 3, 2, 8], cut: 2800, lead: 'pluck', growl: 2300,
    hook: [[0, 77], [1, 78], [1.5, 77], [4, 82], [5, 78], [5.5, 77], [8, 89], [9, 90], [9.5, 89], [12, 88], [13, 85], [14, 82]] },
};
export const DROP_LENGTH = 16 * BEAT + 1.4;

export class Sound {
  constructor() {
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.limiter = new DynamicsCompressorNode(c, { threshold: -10, ratio: 12, attack: .002, release: .16, knee: 6 });
    this.out = new GainNode(c, { gain: .8 });
    this.limiter.connect(this.out).connect(c.destination);
    this.rec = c.createMediaStreamDestination();
    this.out.connect(this.rec);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    const ir = c.createBuffer(2, c.sampleRate * 3, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2;
    }
    this.verb = new ConvolverNode(c, { buffer: ir });
    this.verb.connect(new GainNode(c, { gain: .5 })).connect(this.limiter);

    this.build = new GainNode(c, { gain: 0 });   // charging music
    this.build.connect(this.limiter);
    this.build.connect(new GainNode(c, { gain: .35 })).connect(this.verb);
    this.fx = new GainNode(c, { gain: 1 });      // crackle and impacts
    this.fx.connect(this.limiter);
    this.fx.connect(new GainNode(c, { gain: .4 })).connect(this.verb);

    // Drone that opens up with charge
    this.droneLP = new BiquadFilterNode(c, { type: 'lowpass', frequency: 90, Q: 5 });
    this.droneLP.connect(new GainNode(c, { gain: .2 })).connect(this.build);
    for (const [m, det] of [[29, -7], [29, 8], [36, 3], [41, -4]]) {
      const o = new OscillatorNode(c, { type: 'sawtooth', frequency: hz(m), detune: det });
      o.connect(this.droneLP); o.start();
    }
    // Riser
    const rn = new AudioBufferSourceNode(c, { buffer: this.noise, loop: true });
    this.riseBP = new BiquadFilterNode(c, { type: 'bandpass', frequency: 300, Q: 1.6 });
    this.rise = new GainNode(c, { gain: 0 });
    rn.connect(this.riseBP).connect(this.rise).connect(this.build); rn.start();
    const bn = new AudioBufferSourceNode(c, { buffer: this.noise, loop: true });  // roar, wind or rumble under your hand
    this.bedF = new BiquadFilterNode(c, { type: 'lowpass', frequency: 400, Q: 1 }); this.bedG = new GainNode(c, { gain: 0 });
    bn.connect(this.bedF).connect(this.bedG).connect(this.fx); bn.start();
    this.style = STYLE.lightning; this.name = 'lightning'; this.step = 0; this.next = 0; this.muted = false;
  }

  async listen() { // your voice: measured here, added to clips, never played back and never sent
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }), c = this.ctx;
    const src = c.createMediaStreamSource(s), hp = new BiquadFilterNode(c, { type: 'highpass', frequency: 250 });
    this.ear = new AnalyserNode(c, { fftSize: 1024 }); this.wave = new Float32Array(1024); this.floor = -58;
    src.connect(hp).connect(this.ear); src.connect(new GainNode(c, { gain: .8 })).connect(this.rec); this.mic = s;
  }
  loud(dt, busy) { // 0 = quiet, 1 = screaming
    if (!this.ear) return 0;
    this.ear.getFloatTimeDomainData(this.wave); let e = 0; for (const v of this.wave) e += v * v;
    const db = 10 * Math.log10(e / this.wave.length + 1e-9);
    this.floor = db < this.floor ? this.floor + (db - this.floor) * .2 : Math.min(-45, this.floor + dt * .8); // learns how noisy the room is
    return Math.max(0, Math.min(1, (db - Math.max(-42, this.floor + 15) - (busy ? 6 : 0)) / 18));
  }
  chime(stars) { const t = this.ctx.currentTime; [0, 7, 12, 16, 19].slice(0, stars).forEach((n, i) => this.bell(t + i * .05, 72 + n, .12, this.fx)); }
  fanfare(stars) {
    const t = this.ctx.currentTime, run = stars > 4 ? [0, 4, 7, 12, 16, 19, 24, 28, 31] : stars > 3 ? [0, 3, 7, 12, 15] : [0, 7, 12];
    this.kick(t, .8, this.fx); this.hit(t, .5, 300, 1.2, this.fx, 'lowpass'); run.forEach((n, i) => { this.bell(t + .3 + i * .07, 72 + n, .13, this.fx); this.pluck(t + .3 + i * .07, 60 + n, .07, 5000, this.fx); });
  }
  boom() { const t = this.ctx.currentTime; this.kick(t, 1, this.fx); this.hit(t, 1, 3500, .5, this.fx, 'lowpass'); this.hit(t, .8, 240, 2.4, this.fx, 'lowpass'); }

  setElement(k) { this.style = STYLE[k] ?? this.style; this.name = k; }
  bed(k, p, surge) {
    const t = this.ctx.currentTime, [type, f, q, g] = { lightning: ['lowpass', 200, 1, 0], fire: ['lowpass', 420 + 500 * p + 900 * surge, 1, .34], ice: ['bandpass', 2600 + 900 * Math.sin(t * .9), 5, .16], void: ['lowpass', 95 + 25 * Math.sin(t * 5), 7, .5], kame: ['bandpass', 350 + 900 * p + 900 * surge, 1.2, .5], rasengan: ['bandpass', 1300 + 500 * Math.sin(t * 34), 3, .42], shrine: ['lowpass', 130, 4, .4], spirit: ['lowpass', 160 + 260 * p + 1100 * surge, 2, .55], saiyan: ['lowpass', 240 + 700 * p + 900 * surge, 2, .5], wish: ['bandpass', 1800, 4, .1] }[k];
    this.bedF.type = type; this.bedF.frequency.setTargetAtTime(f, t, .06); this.bedF.Q.setTargetAtTime(q, t, .06); this.bedG.gain.setTargetAtTime(g * Math.min(1.3, p + surge * .3), t, .06);
    if (p > .1 && k === 'fire' && Math.random() < .12) this.hit(t, .12 * p, 700 + Math.random() * 1800, .03, this.fx, 'bandpass', 2);
    if (p > .1 && k === 'ice' && Math.random() < .035) this.bell(t, 96 + [0, 3, 5, 7, 10, 12][Math.random() * 6 | 0], .035 * p, this.fx);
  }
  slash(g) { // a blade: bright, fast, falling
    const c = this.ctx, t = c.currentTime, s = new AudioBufferSourceNode(c, { buffer: this.noise }), f = new BiquadFilterNode(c, { type: 'bandpass', Q: 5 }), a = new GainNode(c, { gain: 0 });
    f.frequency.setValueAtTime(9000, t); f.frequency.exponentialRampToValueAtTime(1100, t + .13); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0005, t + .16);
    s.connect(f).connect(a).connect(this.fx); s.start(t, Math.random()); s.stop(t + .18);
  }
  bell(t, m, g, dest) {
    const c = this.ctx, f = hz(m), o = new OscillatorNode(c, { frequency: f }), mod = new OscillatorNode(c, { frequency: f * 3.5 }), mg = new GainNode(c, { gain: 0 }), a = new GainNode(c, { gain: 0 });
    mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + .35); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0004, t + 1.1);
    mod.connect(mg).connect(o.frequency); o.connect(a).connect(dest); for (const x of [o, mod]) { x.start(t); x.stop(t + 1.15); }
  }

  charge(v) { // every frame
    const c = this.ctx, t = c.currentTime;
    if (this.muted) return;
    this.build.gain.setTargetAtTime(Math.min(1, .12 + v * 1.1) * .8, t, .08);
    this.droneLP.frequency.setTargetAtTime(90 + 2600 * v ** 2.2, t, .1);
    this.rise.gain.setTargetAtTime(.22 * v ** 2, t, .1);
    this.riseBP.frequency.setTargetAtTime(300 + 5200 * v * v, t, .1);
    if (this.next < t) this.next = t + .05;
    while (this.next < t + .12) {
      const i = this.step++, at = this.next; this.next += S16;
      const every = v > .7 ? 1 : v > .35 ? 2 : 4;
      if (v > .06 && i % every === 0) {
        const S = this.style, ch = S.chords[Math.floor(i / 16) % 2 ? 1 : 0], bell = S.lead === 'bell';
        this[bell ? 'bell' : 'pluck'](at, ch[(i / every) % 4 | 0] + S.shift + 12 + (v > .5 && i % 3 === 0 ? 12 : 0), .05 + .09 * v, ...(bell ? [this.build] : [500 + 5000 * v, this.build]));
      }
      const k = v > .85 ? 4 : 8;
      if (v > .2 && i % k === 0) this.kick(at, .35 + .3 * v, this.build);
      if (v > .6 && i % 2 === 0) this.hit(at, .05 * v, 7000, .04, this.build);
    }
  }

  pluck(t, m, g, cut, dest) {
    const c = this.ctx, a = new GainNode(c, { gain: 0 });
    const f = new BiquadFilterNode(c, { type: 'lowpass', frequency: cut, Q: 4 });
    f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(200, t + .2);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0005, t + .24);
    f.connect(a).connect(dest);
    for (const d of [-9, 9]) { const o = new OscillatorNode(c, { type: 'sawtooth', frequency: hz(m), detune: d }); o.connect(f); o.start(t); o.stop(t + .26); }
  }
  kick(t, g, dest) {
    const c = this.ctx, o = new OscillatorNode(c), a = new GainNode(c, { gain: 0 });
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(43, t + .11);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + .42);
    o.connect(a).connect(dest); o.start(t); o.stop(t + .45);
  }
  hit(t, g, freq, len, dest, type = 'highpass', q = .7) {
    const c = this.ctx, s = new AudioBufferSourceNode(c, { buffer: this.noise }), a = new GainNode(c, { gain: 0 });
    const f = new BiquadFilterNode(c, { type, frequency: freq, Q: q });
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0005, t + len);
    s.connect(f).connect(a).connect(dest); s.start(t, Math.random()); s.stop(t + len + .02);
  }
  crackle(pan, g) {
    const c = this.ctx, t = c.currentTime, p = new StereoPannerNode(c, { pan: Math.max(-1, Math.min(1, pan)) });
    p.connect(this.fx);
    let at = t;
    for (let i = 0; i < 3; i++) { this.hit(at, g * (.4 + Math.random() * .6), 1800 + Math.random() * 5000, .012 + Math.random() * .03, p, 'bandpass', 1.2); at += .008 + Math.random() * .03; }
    setTimeout(() => p.disconnect(), 400);
  }

  freeze() { // the music is ripped away
    const c = this.ctx, t = c.currentTime;
    this.muted = true;
    this.build.gain.cancelScheduledValues(t); this.build.gain.setTargetAtTime(0, t, .012);
    this.hit(t, .5, 900, .09, this.fx, 'bandpass');
    this.kick(t, .7, this.fx);
    const o = new OscillatorNode(c, { frequency: hz(101) }), a = this.ring = new GainNode(c, { gain: 0 });
    a.gain.setTargetAtTime(.022, t + .1, .15);
    o.connect(a).connect(this.fx); o.start(t); o.stop(t + 5);
    this.hit(t + .36, .3, 2600, .3, this.fx, 'bandpass', .8); // cut-in slides past
    this.kick(t + .42, .55, this.fx);
  }

  // Returns drop start and the beats that visuals should land on.
  drop() {
    const c = this.ctx, t0 = c.currentTime + .02;
    this.ring?.gain.cancelScheduledValues(t0); this.ring?.gain.setTargetAtTime(0, t0, .01);
    const bus = new GainNode(c, { gain: .8 }), duck = new GainNode(c);
    duck.connect(bus); bus.connect(this.limiter); bus.connect(new GainNode(c, { gain: .3 })).connect(this.verb);
    // Thunder
    this.hit(t0, 1, 3500, .5, this.fx, 'lowpass'); this.hit(t0, .8, 240, 2.4, this.fx, 'lowpass');
    const sub = new OscillatorNode(c), sg = new GainNode(c, { gain: 0 });
    sub.frequency.setValueAtTime(130, t0); sub.frequency.exponentialRampToValueAtTime(29, t0 + 1.1);
    sg.gain.setValueAtTime(.9, t0); sg.gain.exponentialRampToValueAtTime(.001, t0 + 1.5);
    sub.connect(sg).connect(this.fx); sub.start(t0); sub.stop(t0 + 1.6);

    const strikes = [], S = this.style;
    for (let bar = 0; bar < 4; bar++) {
      const b = t0 + bar * 4 * BEAT, ch = S.chords[bar].map(m => m + S.shift);
      for (const k of S.kicks(bar)) {
        this.kick(b + k * BEAT, .95, bus);
        duck.gain.setValueAtTime(.25, b + k * BEAT); duck.gain.linearRampToValueAtTime(1, b + k * BEAT + .24);
      }
      strikes.push(b, b + 2 * BEAT);
      this.hit(b + 2 * BEAT, .55, 1700, .24, bus, 'bandpass', .5); this.hit(b + 2 * BEAT, .3, 5000, .16, bus);
      for (let i = 0; i < 16; i++) this.hit(b + i * S16, i % 4 === 2 ? .12 : .05, 8500, .035, bus);
      // Supersaw chord
      const lp = new BiquadFilterNode(c, { type: 'lowpass', frequency: S.cut, Q: .5 }), a = new GainNode(c, { gain: 0 });
      a.gain.setValueAtTime(.05, b); a.gain.setValueAtTime(.05, b + 3.8 * BEAT); a.gain.linearRampToValueAtTime(0, b + 4 * BEAT);
      lp.connect(a).connect(duck);
      for (const m of ch) for (const d of [-16, -6, 5, 15]) {
        const o = new OscillatorNode(c, { type: 'sawtooth', frequency: hz(m + 12), detune: d }); o.connect(lp); o.start(b); o.stop(b + 4 * BEAT);
      }
      // Growling bass
      const o = new OscillatorNode(c, { type: 'sawtooth', frequency: hz(ch[0] - 24) }), sq = new OscillatorNode(c, { type: 'square', frequency: hz(ch[0] - 24), detune: 9 });
      const wf = new BiquadFilterNode(c, { type: 'lowpass', frequency: 300, Q: 9 }), wg = new GainNode(c, { gain: .27 });
      const rates = S.rates;
      for (let i = 0; i < 4; i++) { const n = rates[(i + bar) % 4]; for (let j = 0; j < n; j++) { const at = b + (i + j / n) * BEAT; wf.frequency.setValueAtTime(S.growl, at); wf.frequency.exponentialRampToValueAtTime(130, at + BEAT / n * .95); } }
      o.connect(wf); sq.connect(wf); wf.connect(wg).connect(duck);
      o.start(b); sq.start(b); o.stop(b + 4 * BEAT); sq.stop(b + 4 * BEAT);
    }
    for (const [at, m] of S.hook) for (const [d, g, cut] of [[0, .15, 8000], [.75, .05, 4000]]) { const n = t0 + (at + d) * BEAT; if (S.lead === 'bell') this.bell(n, m + S.shift, g, bus); else this.pluck(n, m + S.shift, g, cut, bus); }
    const end = t0 + 16 * BEAT;
    this.kick(end, .9, bus); this.hit(end, .4, 300, 1.4, bus, 'lowpass'); this.pluck(end, S.chords[0][0] + S.shift + 24, .2, 6000, bus);
    strikes.push(end);
    setTimeout(() => { this.muted = false; bus.disconnect(); }, DROP_LENGTH * 1000 + 1500);
    return { t0, strikes };
  }
}

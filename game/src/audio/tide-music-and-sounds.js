// All sound is made here, from oscillators and noise: surf that follows the real shoreline, wind,
// wheels, footsteps, great bells, and a slow score that gains one voice for every bell woken.
import { clamp } from '../core/noise-and-math.js';

const ROOT = 146.83; // D3
const MODE = [0, 2, 4, 7, 9]; // the Choir's five notes
const CHORDS = [[0, 7, 14, 16], [-3, 4, 12, 16], [-7, 5, 9, 12], [-5, 2, 11, 14]];
const hz = (semitones, base = ROOT) => base * 2 ** (semitones / 12);
const degree = (n) => MODE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5);

export class TideMusicAndSounds {
  constructor() {
    this.ctx = null;
    this.voices = 0;
    this.volume = 0.8;
    this.musicVolume = 0.7;
    this.beat = 0;
    this.nextBeat = 0;
  }

  /** Browsers only allow sound after a click, so this runs from the first menu button. */
  wake() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    // The instruments are written quietly; this lifts them to a normal listening level.
    const lift = ctx.createGain();
    lift.gain.value = 5.5;
    this.output = limiter;
    this.master.connect(lift).connect(limiter).connect(ctx.destination);
    this.space = ctx.createConvolver();
    this.space.buffer = this.makeHall(3.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    this.space.connect(wet).connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = this.musicVolume;
    this.music.connect(this.master);
    this.music.connect(this.space);
    this.noise = this.makeNoise(4);
    this.surf = this.loopNoise('lowpass', 520, 0.6);
    this.hiss = this.loopNoise('bandpass', 2600, 0.7);
    this.wind = this.loopNoise('bandpass', 420, 1.4);
    this.wheels = this.loopNoise('bandpass', 170, 1.1);
    this.nextBeat = ctx.currentTime + 0.4;
  }

  makeNoise(seconds) {
    const { ctx } = this;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buffer;
  }

  makeHall(seconds) {
    const { ctx } = this;
    const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buffer.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / d.length;
        soft += ((Math.random() * 2 - 1) - soft) * (0.7 - t * 0.55);
        d[i] = soft * (1 - t) ** 3.1;
      }
    }
    return buffer;
  }

  loopNoise(type, frequency, q) {
    const { ctx } = this;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(0, Math.random() * 3);
    return { filter, gain };
  }

  /** Called every frame with what the ears should know. */
  listen({ shore, wind, speed, riding, afloat, gliding, night }) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const swell = 0.62 + 0.38 * Math.sin(now * 0.62);
    const to = (param, value, lag = 0.25) => param.setTargetAtTime(value, now, lag);
    to(this.surf.gain.gain, shore * 0.22 * swell);
    to(this.hiss.gain.gain, shore * 0.035 * (1 - swell * 0.6));
    to(this.wind.gain.gain, 0.02 + wind * 0.03 + (gliding ? 0.12 : 0) + (riding ? clamp(speed / 30, 0, 1) * 0.07 : 0));
    to(this.wind.filter.frequency, 300 + wind * 160 + speed * 18);
    to(this.wheels.gain.gain, riding ? clamp(speed / 22, 0, 1) * (afloat ? 0.1 : 0.17) : 0, 0.12);
    to(this.wheels.filter.frequency, afloat ? 640 + speed * 20 : 110 + speed * 9);
    this.playScore(night);
  }

  tone({ f, at = 0, length = 1, gain = 0.1, type = 'sine', attack = 0.01, out = this.music, glide = 0, pan = 0 }) {
    if (!this.ctx) return;
    const { ctx } = this;
    const t = Math.max(ctx.currentTime, at || ctx.currentTime);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(out);
    o.start(t);
    o.stop(t + length + 0.05);
  }

  /** A slow walking score: pad, bass, then harp, reeds, bells, high strings as bells wake. */
  playScore(night) {
    const { ctx } = this;
    const step = 0.46;
    while (this.nextBeat < ctx.currentTime + 0.25) {
      const t = this.nextBeat;
      const b = this.beat;
      const chord = CHORDS[Math.floor(b / 16) % 4];
      if (b % 16 === 0) {
        chord.forEach((n, i) => {
          for (const detune of [-1, 1]) this.tone({ f: hz(n) * (1 + detune * 0.0022), at: t, length: step * 18, gain: 0.017, type: i ? 'triangle' : 'sine', attack: 2.4, pan: detune * 0.5 });
        });
        this.tone({ f: hz(chord[0] - 12), at: t, length: step * 14, gain: 0.05, attack: 0.5 });
      }
      const seed = Math.sin(b * 12.9898 + Math.floor(b / 64) * 4.1) * 43758.5453;
      const luck = seed - Math.floor(seed);
      const pick = Math.floor(luck * 7);
      const thin = night > 0.5 ? 0.3 : 0;
      if (luck > 0.42 + thin) this.tone({ f: hz(degree(pick + 3)), at: t, length: 1.9, gain: 0.05, type: 'triangle', attack: 0.006, pan: luck - 0.7 });
      if (this.voices >= 1 && b % 8 === 4) this.tone({ f: hz(chord[1] + 12), at: t, length: 2.6, gain: 0.034, type: 'triangle', attack: 0.25, pan: -0.4 });
      if (this.voices >= 2 && b % 4 === 0) this.tone({ f: hz(chord[(b / 4) % 4] - 12), at: t, length: 0.7, gain: 0.06, type: 'triangle', attack: 0.01 });
      if (this.voices >= 3 && b % 2 === 0) this.tone({ f: hz(chord[(b / 2) % 4] + 12), at: t, length: 1.1, gain: 0.022, attack: 0.008, pan: 0.45 });
      if (this.voices >= 4 && b % 16 === 8) this.tone({ f: hz(degree(8 - pick)), at: t, length: 5, gain: 0.03, type: 'sawtooth', attack: 1.2, pan: 0.2 });
      if (this.voices >= 5 && b % 32 === 0) this.strike(hz(-12), 0.09, t);
      this.beat++;
      this.nextBeat += step;
    }
  }

  addVoice(n) {
    this.voices = Math.max(this.voices, n);
  }

  /** Bronze: a hum, a prime, a minor third and a ragged crown of partials. */
  strike(f, gain, at = 0) {
    for (const [ratio, level, length] of [[0.5, 0.8, 9], [1, 1, 7], [1.19, 0.6, 5], [1.5, 0.42, 4], [2, 0.6, 3.6], [2.52, 0.28, 2.2], [3.01, 0.22, 1.7], [4.16, 0.14, 1.1]]) {
      this.tone({ f: f * ratio, at, length, gain: gain * level, attack: 0.004, out: this.space ?? this.music });
      this.tone({ f: f * ratio * 1.0015, at, length: length * 0.8, gain: gain * level * 0.6, attack: 0.004 });
    }
  }

  bell(pitch = 1) {
    this.strike(130.8 * pitch, 0.24);
    this.burst(1800, 0.06, 0.16);
  }

  burst(frequency, gain, length, type = 'bandpass') {
    if (!this.ctx) return;
    const { ctx } = this;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 3, length + 0.05);
  }

  footstep(surface) {
    const [f, g] = { road: [1150, 0.07], sand: [480, 0.09], water: [900, 0.12], wood: [260, 0.14] }[surface] ?? [500, 0.08];
    this.burst(f * (0.85 + Math.random() * 0.3), g, surface === 'water' ? 0.2 : 0.08);
  }

  thud(power) {
    this.burst(150, 0.3 * power, 0.22, 'lowpass');
    this.tone({ f: 90, length: 0.2, gain: 0.16 * power + 0.001, glide: 0.5, out: this.master });
  }

  creak() {
    this.tone({ f: 130 + Math.random() * 60, length: 0.16, gain: 0.03, type: 'sawtooth', glide: 1.25, out: this.master });
  }

  splash() {
    this.burst(1300, 0.2, 0.5);
  }

  moonHorn() {
    for (const [n, g] of [[-12, 0.16], [0, 0.12], [7, 0.06]]) this.tone({ f: hz(n), length: 3.1, gain: g, type: 'sawtooth', attack: 0.35, glide: 1.012, out: this.softHorn() });
  }

  softHorn() {
    if (!this.ctx) return this.music;
    if (!this.horn) {
      this.horn = this.ctx.createBiquadFilter();
      this.horn.type = 'lowpass';
      this.horn.frequency.value = 720;
      this.horn.connect(this.master);
      this.horn.connect(this.space);
    }
    return this.horn;
  }

  shellTone(i) {
    const f = hz(degree(i * 2 + 1));
    this.tone({ f, length: 1.7, gain: 0.2, attack: 0.03, out: this.music });
    this.tone({ f: f * 2.005, length: 1.1, gain: 0.07, attack: 0.02, out: this.music });
    this.tone({ f: f * 3.01, length: 0.6, gain: 0.03, attack: 0.02, out: this.music });
  }

  chime(notes) {
    const now = this.ctx?.currentTime ?? 0;
    notes.forEach((n, i) => this.tone({ f: hz(n + 12), at: now + i * 0.09, length: 1.4, gain: 0.09, type: 'triangle', attack: 0.005 }));
  }

  pearl() {
    this.chime([12, 19, 24]);
  }

  paper() {
    this.burst(3200, 0.09, 0.22);
  }

  /** A voice without words. */
  murmur(who) {
    const base = 150 + ((who * 47) % 130);
    const now = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 5; i++) this.tone({ f: base * (1 + Math.random() * 0.4), at: now + i * 0.095, length: 0.13, gain: 0.045, type: 'triangle', attack: 0.02, glide: 0.9 + Math.random() * 0.25, out: this.master });
  }

  finale() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [[0, 0], [2.2, 4], [4.4, 7], [6.6, 12], [9, 16], [11.5, 19], [14.5, 24]].forEach(([t, n]) => {
      this.strike(hz(n - 12), 0.07, now + t);
      this.tone({ f: hz(n), at: now + t, length: 7, gain: 0.05, type: 'triangle', attack: 1 });
    });
  }

  setVolume(volume, music) {
    this.volume = volume;
    this.musicVolume = music;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.05);
    this.music.gain.setTargetAtTime(music, this.ctx.currentTime, 0.05);
  }
}

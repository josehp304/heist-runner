/**
 * Synthesises the HEIST teaser's soundtrack: background music + sound effects, timed to the frame.
 *
 *   npx tsx video/audio/make-heist-audio.ts      (from the repo root; or `npm run audio:heist` in video/)
 *   → video/public/audio/heist-music.wav, video/public/audio/heist-sfx.wav
 *
 * Same toolkit as make-audio.ts (the main teaser): everything is generated in code (oscillators, filters,
 * noise, a small drum kit and a Schroeder reverb), no samples or licences. The score is a 120 BPM caper groove
 * in A minor (sneaky plucked bass ostinato, finger snaps, swung hats, a spy-ish square lead) that resolves to
 * A major for the wins. Every shot of the Heist teaser starts on a multiple of 0.5 s, so cuts land on the beat.
 * The lead is ducked while a voice-over line plays (voActive from src/heist/voiceover.ts) and its phrases sit in
 * the gaps between lines. Sound-effect cues are listed by teaser frame (30 fps) in CUES below.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { voActive } from '../src/heist/voiceover';

const SR = 44100;
const FPS = 30;
const LENGTH_S = 31;
const N = SR * LENGTH_S;
const OUT = 'video/public/audio';

/* ============================== DSP toolkit ============================== */

type Buf = Float32Array;
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const fr = (frame: number) => frame / FPS; // teaser frame → seconds

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** Stereo mix bus with a reverb send. */
class Bus {
  L = new Float32Array(N);
  R = new Float32Array(N);
  sendL = new Float32Array(N);
  sendR = new Float32Array(N);
  add(src: Buf, at: number, gain = 1, pan = 0, send = 0) {
    const i0 = Math.round(at * SR);
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < src.length; i++) {
      const j = i0 + i;
      if (j < 0 || j >= N) continue;
      this.L[j] += src[i] * gl;
      this.R[j] += src[i] * gr;
      if (send) {
        this.sendL[j] += src[i] * gl * send;
        this.sendR[j] += src[i] * gr * send;
      }
    }
  }
}

/** ADSR envelope value at time t (s) for a note held for `hold` seconds. */
function adsr(t: number, hold: number, a: number, d: number, s: number, r: number) {
  if (t < a) return t / a;
  if (t < a + d) return 1 - (1 - s) * ((t - a) / d);
  if (t < hold) return s;
  const rt = t - hold;
  return rt < r ? s * (1 - rt / r) : 0;
}

type Wave = 'sine' | 'square' | 'saw' | 'tri';
function osc(wave: Wave, ph: number) {
  const p = ph - Math.floor(ph);
  switch (wave) {
    case 'sine':
      return Math.sin(p * 2 * Math.PI);
    case 'square':
      return p < 0.5 ? 0.8 : -0.8;
    case 'saw':
      return 2 * p - 1;
    case 'tri':
      return 4 * Math.abs(p - 0.5) - 1;
  }
}

/** One-pole lowpass/highpass helper (in place). */
function onePole(buf: Buf, cutoff: number | ((t: number) => number), high = false) {
  let y = 0;
  let x1 = 0;
  for (let i = 0; i < buf.length; i++) {
    const c = typeof cutoff === 'number' ? cutoff : cutoff(i / SR);
    const a = 1 - Math.exp((-2 * Math.PI * c) / SR);
    y += a * (buf[i] - y);
    if (high) {
      const out = buf[i] - y;
      x1 = buf[i];
      buf[i] = out;
    } else buf[i] = y;
  }
  void x1;
  return buf;
}

/** Biquad bandpass (RBJ), cutoff may sweep. */
function bandpass(buf: Buf, f0: (t: number) => number, q = 2) {
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  let b0 = 0,
    b2 = 0,
    a1 = 0,
    a2 = 0,
    a0 = 1;
  for (let i = 0; i < buf.length; i++) {
    if (i % 32 === 0) {
      const w = (2 * Math.PI * Math.min(f0(i / SR), SR * 0.45)) / SR;
      const al = Math.sin(w) / (2 * q);
      b0 = al;
      b2 = -al;
      a0 = 1 + al;
      a1 = -2 * Math.cos(w);
      a2 = 1 - al;
    }
    const x = buf[i];
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

interface ToneOpts {
  freq: number | ((t: number) => number);
  dur: number;
  wave?: Wave;
  a?: number;
  d?: number;
  s?: number;
  r?: number;
  vib?: number; // vibrato depth in semitones
  detune?: number[]; // extra voices in cents
  lp?: number | ((t: number) => number);
  gain?: number;
}
function tone(o: ToneOpts): Buf {
  const { dur, wave = 'sine', a = 0.005, d = 0.1, s = 0.7, r = 0.15, vib = 0, detune = [0], lp, gain = 1 } = o;
  const len = Math.ceil((dur + r) * SR);
  const out = new Float32Array(len);
  const phases = detune.map(() => rand());
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const base = typeof o.freq === 'number' ? o.freq : o.freq(t);
    const f = base * Math.pow(2, (vib * Math.sin(2 * Math.PI * 5.5 * t)) / 12);
    let v = 0;
    detune.forEach((c, k) => {
      phases[k] += (f * Math.pow(2, c / 1200)) / SR;
      v += osc(wave, phases[k]);
    });
    out[i] = (v / detune.length) * adsr(t, dur, a, d, s, r) * gain;
  }
  if (lp !== undefined) onePole(out, lp);
  return out;
}

function noise(dur: number, env: (t: number) => number): Buf {
  const len = Math.ceil(dur * SR);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = (rand() * 2 - 1) * env(i / SR);
  return out;
}

/** Schroeder reverb of the send buses, mixed into the dry bus. */
function reverb(bus: Bus, wet = 0.35) {
  const combs = [1557, 1617, 1491, 1422];
  const allp = [225, 556];
  for (const [src, dst, spread] of [
    [bus.sendL, bus.L, 0],
    [bus.sendR, bus.R, 23],
  ] as const) {
    const acc = new Float32Array(N);
    for (const d0 of combs) {
      const d = d0 + spread;
      const line = new Float32Array(d);
      let idx = 0;
      let lp = 0;
      for (let i = 0; i < N; i++) {
        const y = line[idx];
        lp = y * 0.8 + lp * 0.2;
        line[idx] = src[i] + lp * 0.84;
        acc[i] += y;
        idx = (idx + 1) % d;
      }
    }
    for (const d0 of allp) {
      const d = d0 + spread;
      const line = new Float32Array(d);
      let idx = 0;
      for (let i = 0; i < N; i++) {
        const b = line[idx];
        const y = -acc[i] + b;
        line[idx] = acc[i] + b * 0.5;
        acc[i] = y;
        idx = (idx + 1) % d;
      }
    }
    for (let i = 0; i < N; i++) dst[i] += acc[i] * wet * 0.25;
  }
}

function writeWav(path: string, L: Buf, R: Buf, targetPeak = 0.89) {
  let peak = 0;
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak > 0 ? targetPeak / peak : 1;
  const data = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    const l = Math.tanh(L[i] * g * 1.1) / Math.tanh(1.1);
    const r = Math.tanh(R[i] * g * 1.1) / Math.tanh(1.1);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l)) * 32767), i * 4);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r)) * 32767), i * 4 + 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([h, data]));
}

/* ============================== instruments ============================== */

const kick = (g = 1) => {
  const len = Math.ceil(0.45 * SR);
  const out = new Float32Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += (45 + 110 * Math.exp(-t * 28)) / SR;
    out[i] = Math.sin(ph * 2 * Math.PI) * Math.exp(-t * 7) * g + (i < 120 ? (rand() - 0.5) * 0.4 * g : 0);
  }
  return out;
};
const clap = (g = 1) => bandpass(noise(0.22, (t) => (t < 0.012 ? 1 : t < 0.024 ? 0.6 : 0) + Math.exp(-t * 22) * 0.7), () => 1500, 1.1).map((v) => v * g * 2.2);
const hat = (g = 1, open = false) => onePole(noise(open ? 0.25 : 0.06, (t) => Math.exp(-t * (open ? 14 : 70))), 7000, true).map((v) => v * g);
const crash = (g = 1) => onePole(noise(1.8, (t) => Math.exp(-t * 2.2)), 5000, true).map((v) => v * g);
const bass = (m: number, dur: number, g = 1) => tone({ freq: mtof(m), dur, wave: 'saw', a: 0.004, d: 0.12, s: 0.55, r: 0.06, lp: 520, detune: [0, 6], gain: g });
const pluck = (m: number, g = 1) => {
  const a = tone({ freq: mtof(m), dur: 0.02, wave: 'sine', a: 0.002, d: 0.3, s: 0, r: 0.35, gain: g });
  const b = tone({ freq: mtof(m + 12), dur: 0.02, wave: 'sine', a: 0.002, d: 0.1, s: 0, r: 0.12, gain: g * 0.35 });
  for (let i = 0; i < b.length && i < a.length; i++) a[i] += b[i];
  return a;
};
const lead = (m: number, dur: number, g = 1) => tone({ freq: mtof(m), dur, wave: 'square', a: 0.01, d: 0.08, s: 0.5, r: 0.08, vib: 0.08, lp: 2600, gain: g * 0.5 });
const pad = (notes: number[], dur: number, g = 1) => {
  const parts = notes.map((m) => tone({ freq: mtof(m), dur, wave: 'saw', a: 0.35, d: 0.3, s: 0.8, r: 0.6, detune: [-9, 0, 9], lp: 1100, gain: g / notes.length }));
  const len = Math.max(...parts.map((p) => p.length));
  const out = new Float32Array(len);
  for (const p of parts) for (let i = 0; i < p.length; i++) out[i] += p[i];
  return out;
};
const bell = (m: number, g = 1) => {
  const f = mtof(m);
  const len = Math.ceil(1.2 * SR);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    out[i] = g * (Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 3) + 0.4 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 6) + 0.2 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t * 9));
  }
  return out;
};
const brass = (m: number, dur: number, g = 1) => tone({ freq: mtof(m), dur, wave: 'saw', a: 0.03, d: 0.15, s: 0.7, r: 0.15, detune: [-7, 0, 7], lp: (t) => 900 + 2500 * Math.min(1, t * 6), gain: g });

/* ============================== heist extras ============================== */

/** Finger snap: a tight click into a short bright noise burst. */
const snap = (g = 1) => {
  const n = bandpass(noise(0.09, (t) => (t < 0.003 ? 1 : Math.exp(-t * 55))), () => 2300, 1.6).map((v) => v * 3.2 * g);
  const c = onePole(noise(0.006, () => 1), 4000, true).map((v) => v * 0.6 * g);
  for (let i = 0; i < c.length; i++) n[i] += c[i];
  return n;
};
/** Plucked upright-ish bass: saw + sine sub, quick decay, no sustain. */
const pizz = (m: number, g = 1) => {
  const a = tone({ freq: mtof(m), dur: 0.02, wave: 'saw', a: 0.003, d: 0.2, s: 0, r: 0.12, lp: (t) => 300 + 1200 * Math.exp(-t * 18), detune: [0, 5], gain: g * 0.9 });
  const b = tone({ freq: mtof(m), dur: 0.02, wave: 'sine', a: 0.003, d: 0.25, s: 0, r: 0.12, gain: g * 0.7 });
  for (let i = 0; i < a.length && i < b.length; i++) a[i] += b[i];
  return a;
};
/** Short brass chord stab. */
const stab = (notes: number[], dur = 0.25, g = 1) => {
  const parts = notes.map((m) => tone({ freq: mtof(m), dur, wave: 'saw', a: 0.006, d: 0.12, s: 0.35, r: 0.14, detune: [-8, 0, 8], lp: (t) => 3600 - 2400 * Math.min(1, t * 4), gain: g / Math.sqrt(notes.length) }));
  const out = new Float32Array(Math.max(...parts.map((p) => p.length)));
  for (const p of parts) for (let i = 0; i < p.length; i++) out[i] += p[i];
  return out;
};
/** Two-tone (hi-lo) siren with a fast glide between the tones; fades out over its last `fade` seconds. */
const siren = (dur: number, fade: number, g = 1, hi = 988, lo = 740, per = 0.36) => {
  const len = Math.ceil(dur * SR);
  const out = new Float32Array(len);
  let ph = 0;
  let f = hi;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const target = Math.floor(t / per) % 2 === 0 ? hi : lo;
    f += (target - f) * 0.0025;
    ph += f / SR;
    const env = Math.min(1, t / 0.03) * (t > dur - fade ? Math.max(0, (dur - t) / fade) : 1);
    out[i] = (0.6 * osc('square', ph) + 0.4 * osc('saw', ph * 2)) * env * g;
  }
  return onePole(out, 2400);
};

/* ============================== music (120 BPM, A minor) ============================== */

const music = new Bus();
const B = 0.5; // one beat in seconds
const CH = {
  Am: [57, 60, 64],
  A: [57, 61, 64],
  F: [53, 57, 60],
  G: [55, 59, 62],
  E: [52, 56, 59],
  Dm: [50, 53, 57],
  C: [60, 64, 67],
};
type Chord = keyof typeof CH;
const SPY_MINOR = [0, 0, 7, 0, 3, 0, 6, 5]; // A A E A C A D# D: the sneaky chromatic ostinato
const SPY_MAJOR = [0, 0, 7, 0, 4, 0, 9, 7];
const duck = (t: number) => (voActive(t) ? 0.45 : 1);

function kit(from: number, to: number, o: { kick?: 'four' | 'half' | 'none'; snaps?: boolean; hats?: 8 | 16 | 0; g?: number; swing?: boolean }) {
  const { kick: k = 'half', snaps = true, hats = 8, g = 1, swing = true } = o;
  for (let t = from; t < to - 0.001; t += B) {
    const beat = Math.round((t - from) / B);
    if (k === 'four' || (k === 'half' && beat % 2 === 0)) music.add(kick(0.85 * g), t);
    if (k === 'half' && beat % 4 === 3) music.add(kick(0.45 * g), t + B / 2); // little pickup into the bar
    if (snaps && beat % 2 === 1) {
      music.add(snap(0.5 * g), t, 1, -0.15, 0.25);
      if (k === 'four') music.add(clap(0.3 * g), t, 1, 0.1, 0.15);
    }
    if (hats) {
      const step = B / (hats / 4);
      for (let h = 0, n = 0; h < B - 0.001; h += step, n++) {
        const sw = swing && hats === 8 && n % 2 === 1 ? 0.04 : 0;
        music.add(hat((n % 2 ? 0.13 : 0.18) * g, false), t + h + sw, 1, 0.3);
      }
    }
  }
}
/** The plucked spy ostinato: 8th notes over [chord, seconds] segments. */
function spy(from: number, segs: [Chord, number][], g = 1, pattern = SPY_MINOR) {
  let t0 = from;
  for (const [ch, dur] of segs) {
    const root = CH[ch][0] - 12;
    for (let k = 0; k < Math.round(dur / (B / 2)); k++) music.add(pizz(root + pattern[k % 8], 0.5 * g), t0 + (k * B) / 2, 1, -0.1, 0.1);
    t0 += dur;
  }
}
function pads(from: number, segs: [Chord, number][], g = 1) {
  let t0 = from;
  for (const [ch, dur] of segs) {
    music.add(pad(CH[ch], dur - 0.1, 0.26 * g), t0, 1, 0, 0.5);
    t0 += dur;
  }
}
/** Spy lead: [midi, start s, length s] notes, ducked under the voice-over. */
function leadLine(notes: [number, number, number][], g = 0.26, pan = 0.2) {
  for (const [m, t, d] of notes) music.add(lead(m, d, g * duck(t)), t, 1, pan, 0.3);
}
function hit(t: number, g = 1, crashG = 0.4) {
  music.add(kick(1.15 * g), t);
  if (crashG) music.add(crash(crashG), t, 1, 0, 0.3);
}
function snapRoll(from: number, to: number, g = 1) {
  const n = Math.round((to - from) / (B / 4));
  for (let i = 0; i < n; i++) music.add(snap((0.15 + (0.45 * i) / n) * g), from + (i * B) / 4, 1, i % 2 ? 0.25 : -0.25, 0.2);
}

// A · 0–3 s: phone lands (f13) → boom, pizz arpeggio, chromatic climb, HEIST slam stab at 1.8 s (f54).
hit(fr(13), 1, 0.25);
pads(0.45, [['Am', 1.35]], 0.6);
[57, 60, 64, 69, 72, 76].forEach((m, i) => music.add(pluck(m, 0.4), 0.5 + i * 0.1, 1, i % 2 ? 0.4 : -0.4, 0.4));
[40, 41, 42, 43, 44].forEach((m, i) => music.add(pizz(m, 0.3 + i * 0.07), 1.15 + i * 0.125));
hit(1.8, 1.1, 0.45);
music.add(stab([57, 60, 64, 69], 0.32, 0.55), 1.8, 1, 0, 0.35);
music.add(bass(33, 0.6, 0.55), 1.8);
kit(2.0, 3.0, { kick: 'none', snaps: true, hats: 8, g: 0.7 });
leadLine([[72, 2.625, 0.1], [75, 2.75, 0.1], [76, 2.875, 0.12]]);
[45, 48, 51, 52].forEach((m, i) => music.add(pizz(m, 0.45), 2.5 + i * 0.125));

// B · 3–6.5 s: crew vs crew. Caper groove (Am · F), 'VS' hit at 5.0 s, snap fill into the white flash.
kit(3, 6, { kick: 'half', hats: 8 });
spy(3, [['Am', 2], ['F', 1.5]]);
pads(3, [['Am', 2], ['F', 1.5]], 0.7);
hit(5.5, 1, 0.4); // VS (crew shot f75)
music.add(stab([53, 57, 60, 65], 0.3, 0.45), 5.5, 1, 0, 0.35);
music.add(kick(0.8), 6.0);
snapRoll(6.0, 6.5, 0.9);

// C · 6.5–10 s: the plan. Sneakier (Dm · E), "crack it!" stab at 8.45 s, lead phrase in the VO gap, roll into mint.
kit(6.5, 8.5, { kick: 'half', hats: 8, g: 0.8 });
spy(6.5, [['Dm', 2], ['E', 1.5]], 0.9);
pads(6.5, [['Dm', 2], ['E', 1.5]], 0.65);
hit(8.45, 0.9, 0.25);
music.add(stab([52, 56, 59, 64], 0.25, 0.4), 8.45, 1, 0, 0.35);
kit(8.5, 9.5, { kick: 'none', hats: 16, g: 0.7 });
leadLine([[76, 8.75, 0.2], [77, 9.0, 0.2], [76, 9.25, 0.2], [80, 9.5, 0.4]]);
snapRoll(9.5, 10, 0.9);

// D · 10–13.5 s: the crack. Quiet drone + ticks, ALARM at 10.8 s (f24): E7 stab, two-tone siren that fades by
// ~13.1 s, a pulsing E pedal; the door swings open at ~12.9 s → bright A major swell and a bell glissando.
pads(10, [['Am', 0.8]], 0.45);
for (let t = 10; t < 10.8; t += B / 2) music.add(hat(0.06), t, 1, 0.4);
hit(10.8, 1.1, 0.5);
music.add(stab([52, 56, 59, 62, 64], 0.35, 0.55), 10.8, 1, 0, 0.35);
music.add(siren(2.3, 1.1, 0.17), 10.8, 1, 0.15, 0.3);
for (let i = 0; i < 16; i++) music.add(pizz(i % 2 ? 52 : 40, 0.42), 10.8 + i * 0.125);
for (let t = 11; t < 12.8; t += B) music.add(kick(0.6), t);
for (let t = 10.8; t < 12.8; t += B / 4) music.add(hat(0.09), t, 1, 0.35);
pads(10.8, [['E', 2.0]], 0.55);
music.add(pad([57, 61, 64, 69], 0.7, 0.32), 12.85, 1, 0, 0.6);
[69, 73, 76, 81, 85, 88].forEach((m, i) => music.add(bell(m, 0.26), 12.95 + i * 0.07, 1, i % 2 ? 0.4 : -0.4, 0.5));

// E · 13.5–16.5 s: grab the bag (light groove), SPOTTED stab at 15.5 s, build into the whip pan (16.3 s).
music.add(bell(88, 0.18), 13.5, 1, 0.3, 0.5);
kit(14, 15.5, { kick: 'half', hats: 8, g: 0.85 });
spy(14, [['Am', 1.5]]);
pads(14, [['Am', 1.5]], 0.6);
hit(15.23, 0.9, 0.3); // SPOTTED (bag shot f52)
music.add(stab([53, 57, 60, 65], 0.25, 0.4), 15.23, 1, 0, 0.35);
music.add(kick(0.7), 16.0);
snapRoll(16.0, 16.5, 1);
[41, 42, 43, 44].forEach((m, i) => music.add(pizz(m, 0.45), 16.0 + i * 0.125));

// F · 16.5–21 s: the chase. Four-on-the-floor, 16th hats, spy riff in the VO gap; full stop on the TAG hit
// (17.7 s, f36), silence under "Caught?", restart when Ben sprints in (18.5 s), relay lift at 20.4 s (f117).
kit(16.5, 17.5, { kick: 'four', hats: 16 });
spy(16.5, [['Am', 1.0]], 1.1);
leadLine([81, 81, 84, 81, 87, 86, 84, 81].map((m, i) => [m, 16.5 + i * 0.125, 0.09] as [number, number, number]), 0.28);
music.add(snap(0.5), 17.5);
music.add(pizz(44, 0.5), 17.5);
hit(17.7, 1.25, 0.5);
music.add(stab([58, 61, 64, 70], 0.3, 0.55), 17.7, 1, 0, 0.4);
music.add(bass(33, 0.5, 0.5), 17.7);
kit(18.5, 20.4, { kick: 'four', hats: 16, g: 0.8 });
spy(18.5, [['Dm', 1.0], ['E', 0.9]], 0.95);
pads(18.5, [['Dm', 1.0], ['E', 0.9]], 0.6);
hit(20.4, 1, 0.4);
[69, 73, 76, 81].forEach((m, i) => music.add(brass(m, 0.14 + (i === 3 ? 0.2 : 0), 0.2), 20.4 + i * 0.06, 1, 0, 0.3));
music.add(pad(CH.A, 0.5, 0.3), 20.4, 1, 0, 0.5);
kit(20.5, 21, { kick: 'four', hats: 16, g: 0.7 });

// G · 21–23.5 s: reboot. Light groove (F · G), a rising pizz arpeggio while the ring fills, A major hit when
// Mia comes back to colour (22.67 s, f50).
kit(21, 22.5, { kick: 'half', hats: 8, g: 0.7 });
spy(21, [['F', 1.0], ['G', 0.67]], 0.8);
pads(21, [['F', 1.0], ['G', 0.67]], 0.6);
[57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76].forEach((m, i) => music.add(pluck(m, 0.22), 21.2 + i * 0.115, 1, i % 2 ? 0.3 : -0.3, 0.4));
hit(22.67, 0.9, 0.3);
music.add(pad(CH.A, 0.55, 0.32), 22.67, 1, 0, 0.5);
[81, 85, 88].forEach((m, i) => music.add(bell(m, 0.2), 22.7 + i * 0.08, 1, 0, 0.5));
for (let t = 22.75; t < 23.25; t += B / 4) music.add(hat(0.1), t, 1, 0.3);

// H · 23.5–27 s: bank run (Am · F), BANKED stamp at 25.17 s (f50), build, RUNNERS WIN fanfare at 26.1 s (f78).
kit(23.5, 25.0, { kick: 'four', hats: 16, g: 0.9 });
spy(23.5, [['Am', 1.0], ['F', 0.67]]);
pads(23.5, [['Am', 1.0], ['F', 0.67]], 0.6);
hit(25.0, 1.15, 0.5); // BANKED (bank shot f45)
music.add(stab([57, 60, 64, 69], 0.3, 0.5), 25.0, 1, 0, 0.35);
pads(25.2, [['E', 0.9]], 0.6);
snapRoll(25.5, 26.1, 1);
[40, 41, 42, 43, 44].forEach((m, i) => music.add(pizz(m, 0.45), 25.5 + i * 0.12));
const WIN = 26.1;
hit(WIN, 1.2, 0.6);
([[69, 0, 0.12], [73, 0.12, 0.12], [76, 0.24, 0.12], [81, 0.36, 0.5]] as const).forEach(([m, d, l]) => {
  music.add(brass(m, l, 0.22), WIN + d, 1, -0.1, 0.3);
  music.add(brass(m - 5, l, 0.14), WIN + d, 1, 0.1, 0.3);
});
kit(WIN, 27, { kick: 'four', hats: 16 });
spy(WIN, [['A', 0.9]], 1, SPY_MAJOR);
pads(WIN, [['A', 0.9]], 0.9);
[81, 85, 88].forEach((m, i) => music.add(bell(m, 0.22), WIN + 0.5 + i * 0.1, 1, i % 2 ? 0.4 : -0.4, 0.45));

// I · 27–30.5 s: end card. Big A major chord, light groove under the VO, end sting + sparkle bells, fade.
hit(27, 1, 0.35);
music.add(pad([45, 52, 57, 61, 64, 69], 2.4, 1.1), 27, 1, 0, 0.6);
kit(27, 29.5, { kick: 'half', hats: 8, g: 0.55 });
spy(27, [['A', 2.5]], 0.55, SPY_MAJOR);
hit(29.5, 0.9, 0.35);
music.add(stab([57, 61, 64, 69, 73], 0.8, 0.45), 29.5, 1, 0, 0.5);
music.add(bass(33, 0.9, 0.45), 29.5);
[81, 85, 88, 93, 97].forEach((m, i) => music.add(bell(m, 0.22), 29.55 + i * 0.1, 1, i % 2 ? 0.5 : -0.5, 0.6));

reverb(music, 0.45);
// fade out from 29.4 s to silence at 30.7 s (the teaser ends at 30.5 s)
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = t > 29.4 ? Math.max(0, (30.7 - t) / 1.3) : 1;
  music.L[i] *= g;
  music.R[i] *= g;
}

/* ============================== sound effects ============================== */

const sfx = new Bus();
const S = {
  whoosh: (dur: number, up = true, g = 1) =>
    bandpass(noise(dur, (t) => Math.sin(Math.min(1, t / dur) * Math.PI) ** 1.5), (t) => (up ? 300 + 3200 * (t / dur) ** 1.6 : 3200 - 2800 * (t / dur)), 1.4).map((v) => v * g * 3),
  pop: (m = 84, g = 1) => tone({ freq: (t) => mtof(m) * (1 + 1.5 * Math.min(1, t * 30)), dur: 0.03, wave: 'sine', a: 0.001, d: 0.05, s: 0, r: 0.06, gain: g }),
  thud: (g = 1) => {
    const k = kick(g);
    const c = noise(0.05, (t) => Math.exp(-t * 80)).map((v) => v * 0.5 * g);
    for (let i = 0; i < c.length; i++) k[i] += c[i];
    return k;
  },
  coin: (g = 1) => {
    const a = tone({ freq: mtof(83), dur: 0.07, wave: 'square', a: 0.001, d: 0.05, s: 0.4, r: 0.05, lp: 5000, gain: g * 0.45 });
    const b = tone({ freq: mtof(88), dur: 0.25, wave: 'square', a: 0.001, d: 0.2, s: 0.2, r: 0.2, lp: 5000, gain: g * 0.45 });
    const out = new Float32Array(Math.floor(0.075 * SR) + b.length);
    out.set(a.subarray(0, Math.min(a.length, out.length)));
    for (let i = 0; i < b.length; i++) out[Math.floor(0.075 * SR) + i] += b[i];
    return out;
  },
  sparkle: (g = 1) => {
    const out = new Float32Array(Math.ceil(0.6 * SR));
    for (let k = 0; k < 6; k++) {
      const b = bell(96 + Math.floor(rand() * 8), g * 0.18);
      const off = Math.floor(rand() * 0.35 * SR);
      for (let i = 0; i < b.length && off + i < out.length; i++) out[off + i] += b[i];
    }
    return out;
  },
  sonar: (g = 1) => {
    const len = Math.ceil(1.6 * SR);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      out[i] = g * Math.sin(2 * Math.PI * 1180 * t) * Math.exp(-t * 3.2) * Math.min(1, t * 400) + g * 0.5 * Math.sin(2 * Math.PI * 590 * t) * Math.exp(-t * 4);
    }
    return out;
  },
  heart: (g = 1) => {
    const one = (f: number) => tone({ freq: (t) => f * (1 - t * 2), dur: 0.02, wave: 'sine', a: 0.003, d: 0.12, s: 0, r: 0.08, gain: g });
    const a = one(70);
    const b = one(60);
    const out = new Float32Array(Math.floor(0.22 * SR) + b.length);
    out.set(a);
    for (let i = 0; i < b.length; i++) out[Math.floor(0.22 * SR) + i] += b[i] * 0.8;
    return out;
  },
  clunk: (g = 1) => {
    const n = bandpass(noise(0.18, (t) => Math.exp(-t * 30)), () => 700, 3).map((v) => v * 2.5 * g);
    const k = kick(g * 0.8);
    for (let i = 0; i < n.length; i++) k[i] += n[i];
    return k;
  },
  tick: (g = 1) => bandpass(noise(0.03, (t) => Math.exp(-t * 200)), () => 3500, 4).map((v) => v * 3 * g),
  boing: (g = 1, up = true) => tone({ freq: (t) => (up ? 180 + 500 * Math.min(1, t * 6) : 520 - 380 * Math.min(1, t * 5)), dur: 0.16, wave: 'tri', a: 0.004, d: 0.1, s: 0.4, r: 0.08, vib: 0.6, gain: g * 0.6 }),
  impact: (g = 1) => {
    const k = kick(g * 1.2);
    const n = onePole(noise(0.5, (t) => Math.exp(-t * 9)), 900).map((v) => v * 1.6 * g);
    const c = crash(g * 0.35);
    for (let i = 0; i < n.length; i++) k[i] += n[i];
    const out = new Float32Array(c.length);
    for (let i = 0; i < c.length; i++) out[i] = c[i] + (k[i] ?? 0);
    return out;
  },
  slide: (from: number, to: number, dur: number, g = 1) => tone({ freq: (t) => from + (to - from) * Math.min(1, t / dur), dur, wave: 'tri', a: 0.02, d: 0.05, s: 0.8, r: 0.08, gain: g * 0.4 }),
  riser: (dur: number, g = 1) => {
    const n = bandpass(noise(dur, (t) => (t / dur) ** 2), (t) => 400 + 6000 * (t / dur) ** 2, 1.2).map((v) => v * 3 * g);
    const s = tone({ freq: (t) => 200 + 900 * (t / dur) ** 2, dur, wave: 'saw', a: 0.05, d: 0.1, s: 1, r: 0.02, lp: 2500, gain: g * 0.18 });
    for (let i = 0; i < s.length && i < n.length; i++) n[i] += s[i];
    return n;
  },
  step: (g = 1) => onePole(noise(0.05, (t) => Math.exp(-t * 90)), 1400).map((v) => v * g * 2),
  uhoh: (g = 1) => {
    const a = tone({ freq: mtof(72), dur: 0.12, wave: 'tri', a: 0.01, d: 0.05, s: 0.7, r: 0.05, gain: g * 0.5 });
    const b = tone({ freq: mtof(67), dur: 0.2, wave: 'tri', a: 0.01, d: 0.05, s: 0.7, r: 0.1, gain: g * 0.5 });
    const out = new Float32Array(Math.floor(0.16 * SR) + b.length);
    out.set(a);
    for (let i = 0; i < b.length; i++) out[Math.floor(0.16 * SR) + i] += b[i];
    return out;
  },
};
const mix = (...parts: [Buf, number][]) => {
  const len = Math.max(...parts.map(([b, off]) => Math.floor(off * SR) + b.length));
  const out = new Float32Array(len);
  for (const [b, off] of parts) {
    const o = Math.floor(off * SR);
    for (let i = 0; i < b.length; i++) out[o + i] += b[i];
  }
  return out;
};
const H = {
  /** Label slam: a pre-whoosh, a punchy thud and a bright pop on top. */
  slam: (g = 1) => mix([S.whoosh(0.12, true, 0.5 * g), 0], [S.thud(g), 0.1], [S.pop(76, 0.5 * g), 0.1]),
  /** The Hunters' phone buzzing in a pocket. */
  buzz: (dur = 0.6, g = 1) => {
    const len = Math.ceil(dur * SR);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const gate = Math.floor(t / 0.12) % 2 === 0 ? 1 : 0.15;
      out[i] = osc('square', t * 150) * gate * Math.min(1, t * 80) * Math.min(1, (dur - t) * 40) * g * 0.35;
    }
    return onePole(out, 900);
  },
  /** Old hinge creak: a slowly falling, jittery bandpassed saw. */
  creak: (dur = 0.45, g = 1) => {
    const t0 = tone({ freq: (t) => 150 - 50 * (t / dur) + 12 * Math.sin(t * 90), dur, wave: 'saw', a: 0.03, d: 0.1, s: 0.8, r: 0.06, gain: g });
    return bandpass(t0, (t) => 900 + 500 * Math.sin(t * 13), 3).map((v) => v * 2.5);
  },
  /** Gold pouring out: a sweep up with a bell shimmer. */
  shimmer: (g = 1) => mix([S.riser(0.35, 0.4 * g), 0], [S.sparkle(g), 0.2], [S.sparkle(0.8 * g), 0.45], [bell(93, 0.2 * g), 0.3]),
  /** Bag caught: soft thud + coin jingle. */
  catch: (g = 1) => mix([S.thud(0.55 * g), 0], [S.coin(0.6 * g), 0.02], [S.tick(0.6 * g), 0.06], [S.tick(0.5 * g), 0.11]),
  /** Relay pickup: whoosh up + coin + pop. */
  pickup: (g = 1) => mix([S.whoosh(0.25, true, 0.6 * g), 0], [S.coin(0.8 * g), 0.15], [S.pop(88, 0.4 * g), 0.15]),
  /** Reboot: rising sweep that blooms into sparkles. */
  reboot: (g = 1) => mix([S.slide(300, 1200, 0.35, 0.8 * g), 0], [S.sparkle(g), 0.3], [bell(91, 0.25 * g), 0.33]),
  /** Bank door wheel spin: a fast run of clicks into a heavy clunk. */
  spin: (g = 1) => mix(...Array.from({ length: 10 }, (_, i) => [S.tick(0.6 * g), i * 0.035 + i * i * 0.0015] as [Buf, number]), [S.clunk(g), 0.45]),
  /** Rubber stamp: a deep thud with a papery slap. */
  stamp: (g = 1) => mix([S.impact(g), 0], [bandpass(noise(0.08, (t) => Math.exp(-t * 50)), () => 1800, 1.2).map((v) => v * 2 * g), 0]),
  /** Confetti cannon: a pop, a burst of noise, then flutter. */
  confetti: (g = 1) =>
    mix(
      [S.thud(0.6 * g), 0],
      [onePole(noise(0.3, (t) => Math.exp(-t * 12)), 2000, true).map((v) => v * 0.8 * g), 0],
      ...Array.from({ length: 14 }, (_, i) => [S.pop(84 + ((i * 5) % 14), 0.18 * g), 0.05 + i * 0.04] as [Buf, number]),
      [S.sparkle(0.8 * g), 0.15],
    ),
  /** Sad trombone-ish wah for the sulking Hunters. */
  sulk: (g = 1) => mix([S.slide(240, 200, 0.2, 0.6 * g), 0], [S.slide(200, 140, 0.4, 0.6 * g), 0.22]),
};

/** Sound-effect cues: [teaser frame, sound, gain, pan]. Shot starts: 0, 90, 195, 300, 405, 495, 630, 705, 810. */
type Cue = [number, Buf, number?, number?];
const CUES: Cue[] = [
  // 1 · phone drops (f13), Pip + bag pop out, HEIST slam (f54), MODE chip, green circle grows (f78)
  [0, S.whoosh(0.43, false, 0.6)],
  [13, S.thud(1)],
  [16, S.pop(79, 0.6)],
  [17, S.boing(0.6, true), 1, 0.4],
  [22, S.coin(0.6), 1, 0.3],
  [24, S.sparkle(0.6), 1, 0.3],
  [51, H.slam(1.1)],
  [54, S.impact(0.8)],
  [62, S.pop(86, 0.5), 1, 0.3],
  [78, S.whoosh(0.4, true, 0.7)],
  // 2 · crew drop in one by one, RUNNERS label, Hunters slide in, HUNTERS label, VS (f150), white flash
  ...[0, 1, 2].map((i) => [96 + i * 7, S.whoosh(0.15, false, 0.4), 1, -0.5 + i * 0.15] as Cue), // crew lands f10/17/24
  ...[0, 1, 2].map((i) => [100 + i * 7, S.boing(0.55, i % 2 === 0), 1, -0.5 + i * 0.15] as Cue),
  [102, S.pop(80, 0.5), 1, -0.4], // RUNNERS label f12
  [128, S.whoosh(0.35, false, 0.6), 1, 0.5], // Hunters slide in f40/45
  [131, S.slide(260, 180, 0.35, 0.5), 1, 0.5],
  [136, S.pop(76, 0.5), 1, 0.4], // HUNTERS label f46
  [165, H.slam(1)], // VS f75
  [168, S.sparkle(0.6)],
  [185, S.whoosh(0.33, true, 0.6)],
  // 3 · plan: vault chips, bank, reboot pad, eye-slash badges, push into vault 1 (f57), mint fill
  [195 + 2, S.sparkle(0.5)],
  ...[0, 1, 2].map((i) => [195 + 14 + i * 5, S.pop(76 + i * 4, 0.5), 1, -0.4 + i * 0.4] as Cue),
  [195 + 30, S.pop(88, 0.45), 1, 0.3],
  [195 + 36, S.pop(84, 0.45), 1, -0.3],
  ...[0, 1, 2].map((i) => [195 + 42 + i * 4, S.tick(0.6), 1, -0.3 + i * 0.3] as Cue),
  ...Array.from({ length: 8 }, (_, i) => [195 + 10 + i * 5, S.step(0.25), 1, i % 2 ? 0.2 : -0.2] as Cue),
  [195 + 50, S.whoosh(0.8, true, 0.8)],
  [195 + 94, S.whoosh(0.3, true, 0.5)],
  // 4 · crack: wheel clicks f12–82, ALARM (f24), phone buzz, ALARM! label, door unlock + creak + gold shimmer
  ...Array.from({ length: 24 }, (_, i) => [300 + 12 + i * 3, S.tick(0.45 + (i % 4 === 0 ? 0.2 : 0)), 1, 0.15] as Cue),
  [300 + 24, S.impact(0.9)],
  [300 + 30, S.whoosh(0.3, false, 0.6), 1, 0.5],
  [300 + 34, H.buzz(0.7, 1), 1, 0.5],
  [300 + 38, H.slam(0.8), 1, -0.2],
  [300 + 82, S.clunk(1)],
  [300 + 84, H.creak(0.4, 0.8), 1, -0.3],
  [300 + 88, H.shimmer(1)],
  [300 + 98, S.whoosh(0.2, true, 0.5)],
  // 5 · bag pops out (arc + spin), Mia catches it, +BAG, pull back to the map, gold rings, SPOTTED, whip pan
  [405 + 4, S.pop(72, 0.6)],
  [405 + 6, S.whoosh(0.4, true, 0.5)],
  [405 + 26, H.catch(1)], // CATCH f26
  [405 + 30, S.pop(88, 0.5), 1, 0.3],
  [405 + 38, S.whoosh(0.6, false, 0.6)],
  [405 + 44, S.sonar(0.6)],
  [405 + 46, S.slide(300, 220, 0.25, 0.5), 1, 0.5],
  [405 + 48, S.slide(300, 220, 0.25, 0.5), 1, -0.5],
  [405 + 52, H.slam(0.9)], // SPOTTED f52
  [405 + 70, S.whoosh(0.65, true, 1.1)],
  // 6 · chase footsteps, TAG (f36), OUT, bag bounces, Ben sprints in (f60), scoops the bag (f117), RELAY!, flash
  ...Array.from({ length: 9 }, (_, i) => [495 + 2 + i * 3.6, S.step(i % 2 ? 0.5 : 0.7), 1, i % 2 ? 0.3 : -0.3] as Cue),
  [495 + 32, S.whoosh(0.15, true, 0.6)],
  [495 + 36, S.impact(1.3)],
  [495 + 36, S.thud(0.6)],
  [495 + 40, S.pop(90, 0.5), 1, 0.3],
  [495 + 46, S.uhoh(0.8), 1, -0.3],
  [495 + 42, S.boing(0.5, true), 1, 0.3],
  [495 + 54, S.boing(0.4, false), 1, 0.35],
  [495 + 62, S.thud(0.35), 1, 0.35],
  ...Array.from({ length: 16 }, (_, i) => [495 + 58 + i * 3.6, S.step(i % 2 ? 0.45 : 0.6), 1, -0.6 + i * 0.05] as Cue),
  [495 + 117, H.pickup(1.1)],
  [495 + 121, H.slam(0.8), 1, 0.2],
  [495 + 127, S.whoosh(0.25, true, 0.6)],
  // 7 · reboot pad hums + ring fill, Mia back in colour (f50), REBOOT!, jump for joy, flash
  [630 + 2, S.sparkle(0.4)],
  [630 + 6, S.riser(1.4, 0.5)],
  [630 + 6, S.slide(110, 160, 1.4, 0.3)],
  [630 + 50, H.reboot(1.1)],
  [630 + 53, H.slam(0.7), 1, -0.2],
  [630 + 58, S.boing(0.6, true), 1, 0.3],
  [630 + 66, S.whoosh(0.28, true, 0.6)],
  // 8 · Ben sprints, dives into the bank, wheel spins shut, BANKED (f50), crew bursts up, RUNNERS WIN (f78)
  ...Array.from({ length: 8 }, (_, i) => [705 + 2 + i * 3.6, S.step(i % 2 ? 0.5 : 0.7), 1, -0.3 + i * 0.08] as Cue),
  [705 + 13, S.boing(0.5, false)], // Ben launches f13
  [705 + 18, S.whoosh(0.35, false, 0.8)], // dive f18–40
  [705 + 45, H.stamp(1.1)], // door slams + BANKED f45
  [705 + 46, H.spin(1)], // wheel spins shut f46–64
  [705 + 64, S.whoosh(0.3, true, 0.6)],
  ...[0, 1, 2].map((i) => [705 + 66 + i * 3, S.pop(80 + i * 4, 0.5), 1, (i - 1) * 0.5] as Cue),
  [705 + 78, H.confetti(1.1)],
  [705 + 78, S.impact(0.8)],
  [705 + 90, H.sulk(0.6), 1, 0.6],
  // 9 · end: reverse dive out of the phone, Pip pops out, logo letters drop in, HEIST MODE, URL
  [810, S.whoosh(1.0, false, 0.9)],
  [810 + 30, S.pop(79, 0.6)],
  [810 + 31, S.boing(0.5)],
  ...Array.from({ length: 12 }, (_, i) => [810 + 32 + i * 1.5, S.pop(72 + i, 0.35), 1, -0.6 + i * 0.11] as Cue), // logo letters from f32
  [810 + 36, S.sparkle(1)],
  [810 + 45, H.slam(0.8)], // HEIST MODE f45
  [810 + 58, S.whoosh(0.4, true, 0.5)], // URL f58
  [810 + 62, S.pop(84, 0.4)],
  [810 + 80, S.sparkle(0.7), 1, 0.4],
];
for (const [frame, buf, gain = 1, pan = 0] of CUES) sfx.add(buf, fr(frame), gain, pan, 0.15);
reverb(sfx, 0.25);

mkdirSync(OUT, { recursive: true });
writeWav(`${OUT}/heist-music.wav`, music.L, music.R, 0.85);
writeWav(`${OUT}/heist-sfx.wav`, sfx.L, sfx.R, 0.95);

/** Prints peak and RMS (dBFS) of a written 16-bit stereo WAV, overall and per second where it peaks. */
function report(path: string) {
  const buf = readFileSync(path);
  const n = (buf.length - 44) / 2;
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = buf.readInt16LE(44 + i * 2) / 32768;
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  const db = (x: number) => (20 * Math.log10(Math.max(x, 1e-9))).toFixed(1);
  console.log(`${path}: ${(n / 2 / SR).toFixed(2)} s, peak ${db(peak)} dBFS, RMS ${db(Math.sqrt(sum / n))} dBFS`);
}
console.log(`wrote ${OUT}/heist-music.wav and ${OUT}/heist-sfx.wav (${LENGTH_S} s, ${CUES.length} sound-effect cues)`);
report(`${OUT}/heist-music.wav`);
report(`${OUT}/heist-sfx.wav`);

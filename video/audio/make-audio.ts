/**
 * Synthesises the teaser's soundtrack: background music + sound effects, timed to the frame.
 *
 *   npx tsx video/audio/make-audio.ts      (from the repo root)
 *   → video/public/audio/music.wav, video/public/audio/sfx.wav
 *
 * Everything is generated in code (no samples, no licences): oscillators, filters, noise, a small
 * drum kit and a Schroeder reverb. Music runs at 120 BPM, so every cut in the teaser (all at multiples
 * of 0.5 s) lands on the beat grid. Sound-effect cues are listed by teaser frame (30 fps) in CUES below.
 * Edit the score or cues and re-run; the teaser picks the files up automatically.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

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

/* ============================== music (120 BPM) ============================== */

const music = new Bus();
const B = 0.5; // one beat in seconds
// chord tables (MIDI)
const CH = {
  C: [60, 64, 67],
  Am: [57, 60, 64],
  F: [53, 57, 60],
  G: [55, 59, 62],
  E: [52, 56, 59],
  Dm: [50, 53, 57],
};
type Chord = keyof typeof CH;

function drums(from: number, to: number, opts: { kick?: boolean; clap?: boolean; hats?: 8 | 16 | 0; g?: number }) {
  const { kick: k = true, clap: c = true, hats = 8, g = 1 } = opts;
  for (let t = from; t < to - 0.001; t += B) {
    const beat = Math.round((t - from) / B);
    if (k) music.add(kick(0.9 * g), t);
    if (c && beat % 2 === 1) music.add(clap(0.55 * g), t, 1, 0.1, 0.15);
    if (hats) {
      const step = B / (hats / 4);
      for (let h = 0; h < B - 0.001; h += step) music.add(hat(0.18 * g, false), t + h, 1, 0.3);
    }
  }
}
function bassline(from: number, chords: Chord[], barLen = 2 * B * 2, g = 1) {
  chords.forEach((ch, ci) => {
    const root = CH[ch][0] - 24;
    for (let k = 0; k < (barLen / B) * 2; k++) {
      const t = from + ci * barLen + (k * B) / 2;
      const m = k % 4 === 2 ? root + 12 : root;
      music.add(bass(m, B / 2 - 0.03, 0.5 * g), t);
    }
  });
}
function pads(from: number, chords: Chord[], barLen: number, g = 1) {
  chords.forEach((ch, ci) => music.add(pad(CH[ch], barLen - 0.1, 0.32 * g), from + ci * barLen, 1, 0, 0.5));
}

// A · 0–3 s: intro. The phone lands at frame 13 → boom, then a rising arpeggio.
music.add(kick(1.1), fr(13));
music.add(crash(0.25), fr(13), 1, 0, 0.3);
[60, 64, 67, 72, 76, 79, 84].forEach((m, i) => music.add(pluck(m, 0.5), fr(16) + i * 0.12, 1, (i % 2 ? 0.4 : -0.4), 0.4));
pads(0.4, ['C'], 2.6, 0.8);
// keep the intro moving while Pip waves: soft 8th-note arpeggio + ticking hats into the groove
[60, 67, 72, 67, 64, 67, 72, 76, 60, 67, 72, 79].forEach((m, i) => music.add(pluck(m, 0.28), 1.5 + i * 0.125, 1, i % 2 ? 0.3 : -0.3, 0.4));
for (let t = 1.5; t < 3; t += B / 2) music.add(hat(0.08), t, 1, 0.4);
music.add(kick(0.7), 2.5);
for (let i = 0; i < 4; i++) music.add(clap(0.25 + i * 0.08), 2.5 + i * 0.125, 1, 0, 0.2); // little fill into bar 1

// B · 3–9.5 s: bright park groove in C (C · Am · F · G).
drums(3, 9.5, { hats: 8 });
bassline(3, ['C', 'Am', 'F'], 2);
music.add(bass(55 - 24, 0.45, 0.5), 9);
pads(3, ['C', 'Am', 'F'], 2, 0.9);
const motif = [72, 76, 79, 76, 74, 72, 74, 76];
for (let bar = 0; bar < 3; bar++) motif.forEach((m, i) => music.add(pluck(m - (bar === 1 ? 3 : bar === 2 ? 5 : 0), 0.42), 3 + bar * 2 + i * 0.25, 1, i % 2 ? 0.35 : -0.35, 0.35));

// C · 9.5–15 s: night (A minor, sparse), ping at 12.5 s.
pads(9.5, ['Am'], 3, 0.8);
pads(12.5, ['E'], 2.5, 0.9);
for (let t = 9.5; t < 15; t += B) music.add(bass(45 - 12, 0.2, 0.45), t);
for (let t = 9.5; t < 15; t += B / 2) music.add(hat(0.1), t, 1, 0.4);
music.add(kick(1), 12.5);
[69, 72, 76, 81, 76, 72].forEach((m, i) => music.add(pluck(m, 0.35), 12.5 + i * 0.25, 1, 0, 0.5));
for (let i = 0; i < 8; i++) music.add(pluck(64 + i, 0.25), 14 + i * 0.125, 1, 0, 0.3); // tension climb into the chase

// D · 15–22 s: chase (Am · F · C · G), driving 16th hats. A stop on the TAG hit (19.6 s).
drums(15, 19.5, { hats: 16 });
drums(20, 22, { hats: 16, g: 0.85 });
bassline(15, ['Am', 'F'], 2);
bassline(20, ['C'], 2);
pads(15, ['Am', 'F'], 2, 0.8);
pads(20, ['C'], 2, 0.8);
const chaseRiff = [69, 69, 72, 69, 74, 72, 69, 67];
for (let bar = 0; bar < 2; bar++) chaseRiff.forEach((m, i) => music.add(lead(m - (bar ? 4 : 0) + 12, 0.18, 0.28), 15 + bar * 2 + i * 0.25, 1, 0.2, 0.25));
chaseRiff.forEach((m, i) => music.add(lead(m + 15, 0.18, 0.24), 20 + i * 0.25, 1, 0.2, 0.25));

// E · 22–23.7 s: the zone closes. Drums out, descending pad, then silence as the iris shuts.
pads(22, ['Dm'], 1.6, 0.7);
[76, 74, 72, 71, 69, 67].forEach((m, i) => music.add(pluck(m, 0.3), 22 + i * 0.25, 1, 0, 0.5));

// F · 23.73–25 s: FRENZY. Crash, brass fanfare, full kit.
const FRENZY = fr(660 + 52);
music.add(crash(0.6), FRENZY, 1, 0, 0.3);
drums(FRENZY, 25, { hats: 16, g: 1.05 });
[[60, 0], [64, 0.125], [67, 0.25], [72, 0.375]].forEach(([m, d]) => music.add(brass(m + 12, 0.5, 0.22), FRENZY + d, 1, 0, 0.3));
music.add(brass(76, 0.6, 0.2), FRENZY + 0.75, 1, 0, 0.3);
bassline(FRENZY, ['C'], 1.3);

// G · 25–28 s: results. Triumphant F · G · C with bells.
drums(25, 28, { hats: 8, g: 0.8 });
pads(25, ['F', 'G', 'C'], 1, 1);
['F', 'G', 'C'].forEach((ch, i) => music.add(bass(CH[ch as Chord][0] - 24, 0.9, 0.5), 25 + i));
[72, 74, 76, 79, 81, 84].forEach((m, i) => music.add(bell(m, 0.32), 25 + i * 0.5, 1, i % 2 ? 0.4 : -0.4, 0.45));

// H · 28–31 s: end card. Big C chord, sparkle arpeggio, fade.
music.add(kick(1), 28);
music.add(crash(0.35), 28, 1, 0, 0.4);
music.add(pad([48, 55, 60, 64, 67, 72], 2.4, 1.2), 28, 1, 0, 0.6);
[72, 76, 79, 84, 88, 91].forEach((m, i) => music.add(bell(m, 0.25), 29 + i * 0.12, 1, i % 2 ? 0.5 : -0.5, 0.6));

reverb(music, 0.45);
// fade out the last 1.5 s
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = t > LENGTH_S - 1.5 ? Math.max(0, (LENGTH_S - t) / 1.5) : 1;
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

/** Sound-effect cues: [teaser frame, sound, gain, pan]. Shot starts: 0, 90, 195, 285, 375, 450, 570, 660, 750, 840. */
type Cue = [number, Buf, number?, number?];
const CUES: Cue[] = [
  // 1 · phone + Pip
  [0, S.whoosh(0.43, false, 0.6)],
  [13, S.thud(1)],
  [16, S.pop(79, 0.6)],
  [17, S.boing(0.6, true), 1, 0.4],
  [20, S.sparkle(0.8), 1, 0.3],
  [26, S.sonar(0.35)],
  [52, S.pop(72, 0.5), 1, 0.3],
  [58, S.whoosh(1.0, true, 0.9)],
  // 2 · park, coins, push into a coin
  [90 + 6, S.tick(0.6)],
  [90 + 28, S.coin(1), 1, -0.2],
  [90 + 52, S.coin(1), 1, 0.1],
  [90 + 70, S.whoosh(1.1, true, 1)],
  // 3 · Vault
  [195 + 2, S.sparkle(0.7)],
  [195 + 14, S.whoosh(0.8, true, 0.7), 1, -0.4],
  [195 + 40, S.clunk(1)],
  ...([0, 1, 2, 3, 4, 5].map((i) => [195 + 42 + i * 2.5, S.tick(0.7)] as Cue)),
  [195 + 54, S.impact(1)],
  [195 + 55, S.sparkle(0.9)],
  [195 + 58, S.coin(0.8)],
  [195 + 76, S.whoosh(0.5, true, 0.8)],
  // 4 · night, red circle, heartbeat
  [285, S.whoosh(0.9, false, 0.8)],
  [285 + 20, S.slide(110, 140, 2.2, 0.35)], // low hum of the searching circle
  [285 + 42, S.heart(1)],
  [285 + 61, S.heart(1.1)],
  [285 + 80, S.heart(1.2)],
  // 5 · PING
  [375, S.sonar(1)],
  [375 + 2, S.whoosh(0.4, true, 0.5)],
  ...([0, 1, 2, 3].map((i) => [375 + 6 + i * 3, S.pop(84 + i * 3, 0.55), 1, (i - 1.5) * 0.4] as Cue)),
  [375 + 22, S.sparkle(0.9), 1, 0.4],
  [375 + 48, S.whoosh(0.9, true, 1.2)],
  // 6 · Hunter + chase
  [450, S.whoosh(0.35, false, 0.7)],
  [450 + 12, S.slide(260, 180, 0.35, 0.6)], // sly "hmm"
  [450 + 26, S.boing(0.7, false)],
  [450 + 36, S.whoosh(0.4, true, 0.8)],
  ...Array.from({ length: 26 }, (_, i) => [450 + 38 + i * 3.2, S.step(i % 2 ? 0.5 : 0.7), 1, i % 2 ? 0.3 : -0.3] as Cue),
  [450 + 70, S.uhoh(0.9), 1, 0.3],
  // 7 · TAG
  ...Array.from({ length: 6 }, (_, i) => [570 + i * 3, S.step(0.6)] as Cue),
  [570 + 12, S.whoosh(0.2, true, 0.6)],
  [570 + 18, S.impact(1.3)],
  ...Array.from({ length: 6 }, (_, i) => [570 + 44 + i * 5, S.coin(0.6), 1, -0.3 + i * 0.1] as Cue),
  [570 + 44, S.pop(88, 0.5)],
  [570 + 64, S.slide(400, 600, 0.12, 0.5)],
  [570 + 72, S.slide(400, 600, 0.12, 0.5)],
  [570 + 80, S.whoosh(0.35, true, 0.6)],
  // 8 · zone → FRENZY
  [660, S.sparkle(0.5)],
  [660, S.slide(520, 380, 0.47, 0.6)],
  [660 + 22, S.slide(380, 260, 0.4, 0.6)],
  [660 + 38, S.slide(260, 110, 0.4, 0.7)],
  [660 + 30, S.riser(0.73, 0.8)],
  [660 + 50, S.thud(0.8)],
  [660 + 52, S.impact(1)],
  ...Array.from({ length: 12 }, (_, i) => [660 + 54 + i * 3, S.coin(0.35), 1, (rand() - 0.5) * 1.6] as Cue),
  [660 + 52 + 16, S.boing(0.5)],
  [660 + 52 + 32, S.boing(0.5)],
  // 9 · podium + stats
  ...[0, 4, 8].map((d) => [750 + d, S.whoosh(0.3, true, 0.4)] as Cue),
  ...[0, 1, 2].map((i) => [750 + 26 + i * 4, S.boing(0.6, i % 2 === 0), 1, (i - 1) * 0.5] as Cue),
  [750 + 26, S.sparkle(0.9)],
  ...[0, 1, 2].map((i) => [750 + 32 + i * 4, S.pop(80 + i * 4, 0.5), 1, (i - 1) * 0.6] as Cue),
  ...Array.from({ length: 12 }, (_, i) => [750 + 36 + i * 2.5, S.tick(0.5)] as Cue),
  [750 + 40, S.whoosh(0.4, false, 0.4), 1, 0.7],
  // 10 · end card
  [840, S.whoosh(1.0, false, 0.9)],
  [840 + 30, S.pop(79, 0.6)],
  [840 + 31, S.boing(0.5)],
  ...Array.from({ length: 13 }, (_, i) => [840 + 34 + i * 1.5, S.pop(72 + i, 0.35), 1, -0.6 + i * 0.1] as Cue),
  [840 + 36, S.sparkle(1)],
  [840 + 52, S.whoosh(0.4, true, 0.5)],
];
for (const [frame, buf, gain = 1, pan = 0] of CUES) sfx.add(buf, fr(frame), gain, pan, 0.15);
reverb(sfx, 0.25);

mkdirSync(OUT, { recursive: true });
writeWav(`${OUT}/music.wav`, music.L, music.R, 0.85);
writeWav(`${OUT}/sfx.wav`, sfx.L, sfx.R, 0.95);
console.log(`wrote ${OUT}/music.wav and ${OUT}/sfx.wav (${LENGTH_S} s, ${CUES.length} sound-effect cues)`);

/**
 * Sound and haptics. Every sound is synthesised with Web Audio, so there are no
 * asset files to download or license. Audio unlocks on the first tap (iOS rule).
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem('tr-muted') === '1';

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem('tr-muted', m ? '1' : '0');
  if (master) master.gain.value = m ? 0 : 0.6;
}
export const isMuted = () => muted;

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; delay?: number; slide?: number; attack?: number } = {}) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t0 + dur);
  const v = opts.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + (opts.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur: number, vol = 0.2, delay = 0, filterHz = 1200) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterHz;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

let combo = 0;
let comboAt = 0;

export const sfx = {
  tap: () => tone(660, 0.06, { type: 'triangle', vol: 0.15 }),
  join: () => {
    tone(523, 0.12, { type: 'triangle', vol: 0.2 });
    tone(784, 0.16, { type: 'triangle', vol: 0.2, delay: 0.08 });
  },
  collect: (big = false) => {
    const now = performance.now();
    combo = now - comboAt < 10000 ? Math.min(combo + 1, 8) : 0;
    comboAt = now;
    const base = 880 * Math.pow(2, combo / 12);
    tone(base, 0.12, { type: 'square', vol: 0.12 });
    tone(base * 1.5, 0.22, { type: 'square', vol: 0.12, delay: 0.07 });
    if (big) [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.25, { type: 'triangle', vol: 0.15, delay: 0.12 + i * 0.07 }));
  },
  bank: () => {
    noise(0.08, 0.25, 0, 5000);
    tone(1318, 0.1, { type: 'square', vol: 0.12, delay: 0.05 });
    tone(1760, 0.35, { type: 'square', vol: 0.12, delay: 0.12 });
    [0, 1, 2, 3, 4].forEach((i) => tone(2000 + i * 180, 0.05, { type: 'triangle', vol: 0.08, delay: 0.2 + i * 0.05 }));
  },
  ping: () => {
    tone(1400, 0.9, { type: 'sine', vol: 0.25, slide: 0.6 });
    tone(1400, 0.6, { type: 'sine', vol: 0.08, delay: 0.35, slide: 0.6 });
  },
  heartbeat: () => {
    tone(70, 0.14, { type: 'sine', vol: 0.6, slide: 0.6 });
    tone(62, 0.16, { type: 'sine', vol: 0.5, delay: 0.2, slide: 0.6 });
  },
  tagged: () => {
    tone(300, 0.5, { type: 'sawtooth', vol: 0.2, slide: 0.3 });
    noise(0.3, 0.3, 0, 900);
  },
  tagMade: () => {
    tone(196, 0.15, { type: 'sawtooth', vol: 0.18 });
    tone(392, 0.3, { type: 'sawtooth', vol: 0.18, delay: 0.1 });
    noise(0.15, 0.2, 0.05, 3000);
  },
  zoneWarn: () => [0, 0.25, 0.5].forEach((d) => tone(440, 0.18, { type: 'square', vol: 0.12, delay: d })),
  publicTreasure: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.16, delay: i * 0.09 })),
  frenzy: () => [0, 0.12, 0.24, 0.36, 0.48].forEach((d, i) => tone(330 * Math.pow(1.12, i), 0.12, { type: 'sawtooth', vol: 0.14, delay: d })),
  countdown: (final = false) => tone(final ? 988 : 660, final ? 0.45 : 0.18, { type: 'square', vol: 0.16 }),
  reveal: () => {
    noise(0.6, 0.35, 0, 400);
    tone(55, 0.9, { type: 'sine', vol: 0.7, slide: 0.7 });
  },
  powerup: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.15, { type: 'sine', vol: 0.18, delay: i * 0.06 })),
  error: () => tone(220, 0.2, { type: 'square', vol: 0.1, slide: 0.8 }),
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.2, delay: i * 0.12 })),
};

/* ---------------- music ---------------- */
// A light synth loop during matches: bass on the beat, a pentatonic arpeggio on top.
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicStep = 0;
let musicBpm = 112;
const BASS = [110, 110, 130.8, 98];
const ARP = [440, 523.3, 587.3, 659.3, 784, 659.3, 587.3, 523.3];

export function startMusic(bpm = 112) {
  musicBpm = bpm;
  if (musicTimer) clearInterval(musicTimer);
  const stepMs = 60000 / musicBpm / 2; // eighth notes
  musicTimer = setInterval(() => {
    if (!ctx || muted) return;
    const bar = Math.floor(musicStep / 8) % BASS.length;
    if (musicStep % 4 === 0) tone(BASS[bar], 0.22, { type: 'triangle', vol: 0.07 });
    if (musicStep % 2 === 1) tone(ARP[(musicStep + bar * 2) % ARP.length], 0.12, { type: 'sine', vol: 0.025 });
    if (musicStep % 8 === 4) noise(0.04, 0.03, 0, 6000);
    musicStep++;
  }, stepMs);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}

/* ---------------- haptics ---------------- */
let iosSwitch: HTMLInputElement | null = null;
let iosLabel: HTMLLabelElement | null = null;

function iosTick() {
  // Safari has no Vibration API; toggling a hidden <input switch> gives a light tick on iOS 18+.
  if (!iosSwitch) {
    iosLabel = document.createElement('label');
    iosLabel.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
    iosSwitch = document.createElement('input');
    iosSwitch.type = 'checkbox';
    iosSwitch.setAttribute('switch', '');
    iosLabel.appendChild(iosSwitch);
    document.body.appendChild(iosLabel);
  }
  iosLabel!.click();
}

export function haptic(pattern: 'light' | 'double' | 'heavy' | 'success') {
  const map = { light: [12], double: [30, 60, 30], heavy: [180], success: [20, 40, 20, 40, 60] };
  if (typeof navigator.vibrate === 'function') navigator.vibrate(map[pattern]);
  else iosTick();
}

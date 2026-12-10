import { Easing, interpolate, spring } from 'remotion';

/** Brand palette for the teaser: the app's colours plus illustration tones. */
export const P = {
  gold: '#FFB800',
  goldDeep: '#F59E0B',
  goldEdge: '#D99A00',
  crimson: '#F43F5E',
  crimsonDeep: '#BE123C',
  mint: '#10B981',
  mintDeep: '#047857',
  violet: '#8B5CF6',
  violetDeep: '#6D28D9',
  sky: '#38BDF8',
  ink: '#0F172A',
  white: '#FFFFFF',
  cream: '#FFF8EC',
  grass: '#7ED957',
  grassDeep: '#58CC02',
  grassDark: '#3FA51C',
  path: '#F7DCA6',
  pathEdge: '#E6BE7A',
  water: '#1CB0F6',
  night: '#0E1A36',
  nightGrass: '#152B52',
  nightPath: '#2A4373',
  skin1: '#A86B4C',
  skin2: '#F2C6A0',
  skin3: '#C98E6B',
};

const ease = Easing.inOut(Easing.cubic);

/**
 * Keyframes: value at each frame in `at`, eased in-between (cubic in-out by default), clamped outside.
 *   kf(f, [0, 20, 40], [0, 1, 0.5])
 */
export function kf(frame: number, at: number[], values: number[], easing: (t: number) => number = ease) {
  return interpolate(frame, at, values, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });
}

/** Springy 0 → 1 (with a little overshoot) starting at `start`. */
export function pop(frame: number, start: number, fps = 30, damping = 11) {
  return spring({ frame: frame - start, fps, config: { damping, stiffness: 170, mass: 0.6 } });
}

/** Smooth 0 → 1 (no overshoot) starting at `start`, lasting about `dur` frames. */
export function glide(frame: number, start: number, dur = 20, fps = 30) {
  return spring({ frame: frame - start, fps, durationInFrames: dur, config: { damping: 200 } });
}

/** Squash & stretch for a landing at `at`: returns [scaleX, scaleY]. */
export function squash(frame: number, at: number, amount = 0.25): [number, number] {
  const d = frame - at;
  if (d < 0 || d > 14) return [1, 1];
  const s = Math.sin((d / 14) * Math.PI) * amount * Math.exp(-d / 8);
  return [1 + s, 1 - s];
}

/** Run cycle pose at `frame` (speed = cycles per second). */
export function run(frame: number, speed = 2.6, fps = 30) {
  const ph = (frame / fps) * speed * Math.PI * 2;
  return {
    legL: Math.sin(ph) * 42,
    legR: -Math.sin(ph) * 42,
    armL: -Math.sin(ph) * 55,
    armR: Math.sin(ph) * 55,
    bob: -Math.abs(Math.sin(ph)) * 14,
    lean: 10,
  };
}

/** Deterministic pseudo-random in [0, 1) from an integer seed. */
export function rnd(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

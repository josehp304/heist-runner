import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

/** Smooth, no-overshoot spring (camera moves, layout changes). 0 → 1 starting at `delay` frames. */
export function useGlide(delay = 0, durationInFrames = 28) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, durationInFrames, config: { damping: 200 } });
}

/** Lively spring with a little overshoot (chips, badges, pops). */
export function usePop(delay = 0) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 13, stiffness: 140, mass: 0.7 } });
}

/** Eased linear progress between two frames (for slow drifts and counters). */
export function useProgress(from: number, to: number, easing = Easing.inOut(Easing.cubic)) {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

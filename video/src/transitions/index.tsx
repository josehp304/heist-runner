import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';
import { springTiming } from '@remotion/transitions';
import { AbsoluteFill, interpolate } from 'remotion';
import { C } from '../theme';

/**
 * Custom scene transitions. All are driven by `presentationProgress` (0 → 1) from a
 * damped spring, so every cut eases in and out without bounce.
 */

/** Default timing for every transition: 20 frames (0.67 s) at 30 fps, no overshoot. */
export const smooth = (durationInFrames = 20) =>
  springTiming({ durationInFrames, config: { damping: 200 }, durationRestThreshold: 0.001 });

/* -------- zoom-through: the old scene pushes toward the viewer and softens; the new one settles -------- */

const ZoomThrough: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({ children, presentationDirection, presentationProgress: p }) => {
  const exiting = presentationDirection === 'exiting';
  const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
  if (exiting) {
    // drawn ABOVE the incoming scene: it flies toward the viewer and fades, while the next scene builds underneath,
    // so there is never a frame with neither scene visible
    return (
      <AbsoluteFill
        style={{
          zIndex: 1,
          transform: `scale(${interpolate(p, [0, 1], [1, 1.16])})`,
          filter: `blur(${interpolate(p, [0, 1], [0, 10])}px)`,
          opacity: interpolate(p, [0.1, 1], [1, 0], clamp),
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ transform: `scale(${interpolate(p, [0, 1], [0.94, 1])})`, filter: `blur(${interpolate(p, [0, 1], [6, 0])}px)` }}>
      {children}
    </AbsoluteFill>
  );
};
export const zoomThrough = (): TransitionPresentation<Record<string, never>> => ({ component: ZoomThrough, props: {} });

/* -------- sonar reveal: a glowing circle opens from a point, like a ping -------- */

type SonarProps = { x: number; y: number; color: string };
const SonarReveal: React.FC<TransitionPresentationComponentProps<SonarProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  if (presentationDirection === 'exiting') {
    return <AbsoluteFill style={{ transform: `scale(${interpolate(p, [0, 1], [1, 0.95])})`, filter: `brightness(${interpolate(p, [0, 1], [1, 0.55])})` }}>{children}</AbsoluteFill>;
  }
  const r = interpolate(p, [0, 1], [0, 2300]);
  const { x, y, color } = passedProps;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `circle(${r}px at ${x}px ${y}px)` }}>{children}</AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: x - r,
          top: y - r,
          width: r * 2,
          height: r * 2,
          borderRadius: '50%',
          border: `6px solid ${color}`,
          boxShadow: `0 0 50px ${color}, inset 0 0 50px ${color}66`,
          opacity: interpolate(p, [0, 0.85, 1], [1, 0.7, 0]),
        }}
      />
    </AbsoluteFill>
  );
};
export const sonarReveal = (props: Partial<SonarProps> = {}): TransitionPresentation<SonarProps> => ({
  component: SonarReveal,
  props: { x: 960, y: 540, color: C.violet, ...props },
});

/* -------- card push: the old scene recedes like a card, the new one slides in from the side -------- */

type PushProps = { from: 'right' | 'bottom' };
const CardPush: React.FC<TransitionPresentationComponentProps<PushProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const exiting = presentationDirection === 'exiting';
  const axis = passedProps.from === 'right' ? 'X' : 'Y';
  if (exiting) {
    return (
      <AbsoluteFill
        style={{
          transform: `translate${axis}(${interpolate(p, [0, 1], [0, -18])}%) scale(${interpolate(p, [0, 1], [1, 0.86])})`,
          borderRadius: interpolate(p, [0, 1], [0, 48]),
          overflow: 'hidden',
          filter: `brightness(${interpolate(p, [0, 1], [1, 0.5])})`,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill
      style={{
        transform: `translate${axis}(${interpolate(p, [0, 1], [100, 0])}%) scale(${interpolate(p, [0, 1], [0.92, 1])})`,
        borderRadius: interpolate(p, [0, 1], [48, 0]),
        overflow: 'hidden',
        boxShadow: '0 0 120px rgba(0,0,0,0.6)',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
export const cardPush = (from: PushProps['from'] = 'right'): TransitionPresentation<PushProps> => ({ component: CardPush, props: { from } });

/* -------- soft dissolve with a little blur -------- */

const Dissolve: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({ children, presentationDirection, presentationProgress: p }) => {
  const exiting = presentationDirection === 'exiting';
  return (
    <AbsoluteFill style={{ opacity: exiting ? 1 - p : p, filter: `blur(${exiting ? p * 8 : (1 - p) * 8}px)` }}>{children}</AbsoluteFill>
  );
};
export const dissolve = (): TransitionPresentation<Record<string, never>> => ({ component: Dissolve, props: {} });

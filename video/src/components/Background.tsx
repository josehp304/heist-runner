import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C } from '../theme';

/**
 * Dark brand backdrop: two slow-drifting colour glows, a faint dot grid and optional sonar rings
 * (the game's "ping" motif). `tint` shifts the main glow (gold for Runners, crimson for the Hunter…).
 */
export const Background: React.FC<{ tint?: string; tint2?: string; rings?: { x: number; y: number; color?: string } }> = ({
  tint = C.gold,
  tint2 = C.violet,
  rings,
}) => {
  const f = useCurrentFrame();
  const dx = Math.sin(f / 90) * 60;
  const dy = Math.cos(f / 110) * 40;
  return (
    <AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(900px 700px at ${20 + dx / 20}% ${18 + dy / 20}%, ${tint}2e, transparent 70%),
                       radial-gradient(900px 800px at ${82 - dx / 25}% ${85 - dy / 25}%, ${tint2}33, transparent 70%),
                       linear-gradient(180deg, ${C.ink2}, ${C.ink})`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: 'radial-gradient(rgba(148,163,184,0.16) 1.4px, transparent 1.4px)',
          backgroundSize: '38px 38px',
          backgroundPosition: `${f * 0.15}px ${f * 0.1}px`,
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
        }}
      />
      {rings && <Sonar x={rings.x} y={rings.y} color={rings.color ?? tint} />}
    </AbsoluteFill>
  );
};

/** Concentric rings expanding from (x, y) in px, one every 40 frames. */
export const Sonar: React.FC<{ x: number; y: number; color: string; period?: number; max?: number }> = ({ x, y, color, period = 40, max = 900 }) => {
  const f = useCurrentFrame();
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const p = (f / period + i / 4) % 1; // 0 → 1 per ring, rings staggered by a quarter period
        const r = 40 + p * max;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - r,
              top: y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: '50%',
              border: `2px solid ${color}`,
              opacity: (1 - p) * 0.35,
            }}
          />
        );
      })}
    </>
  );
};

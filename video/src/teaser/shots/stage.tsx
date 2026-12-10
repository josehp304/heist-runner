import React from 'react';
import { AbsoluteFill } from 'remotion';
import { rnd } from '../lib';

/** Full-frame SVG canvas (1920×1080 units) with a solid background. */
export const Stage: React.FC<{ bg: string; children: React.ReactNode; blurX?: number; blurId?: string }> = ({ bg, children, blurX = 0, blurId = 'mb' }) => (
  <AbsoluteFill style={{ background: bg }}>
    <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <defs>
        {/* horizontal motion blur for whip pans */}
        <filter id={blurId} x="-20%" y="-5%" width="140%" height="110%">
          <feGaussianBlur stdDeviation={`${blurX} 0`} />
        </filter>
      </defs>
      <g filter={blurX > 0.3 ? `url(#${blurId})` : undefined}>{children}</g>
    </svg>
  </AbsoluteFill>
);

/** World camera: looks at (x, y) with zoom s and roll r (degrees). */
export const Cam: React.FC<{ x: number; y: number; s?: number; r?: number; shake?: number; frame?: number; children: React.ReactNode }> = ({
  x,
  y,
  s = 1,
  r = 0,
  shake = 0,
  frame = 0,
  children,
}) => {
  const sx = shake ? (rnd(frame * 3.1) - 0.5) * shake : 0;
  const sy = shake ? (rnd(frame * 7.7) - 0.5) * shake : 0;
  return <g transform={`translate(${960 + sx} ${540 + sy}) rotate(${r}) scale(${s}) translate(${-x} ${-y})`}>{children}</g>;
};

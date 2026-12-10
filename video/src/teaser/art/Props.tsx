import React from 'react';
import { fontFamily } from '../../theme';
import { P, rnd } from '../lib';

/* ---------------- phone (a chunky prop with a visible side, like a toy) ---------------- */

export const PhoneProp: React.FC<{
  w?: number;
  h?: number;
  frame?: string;
  side?: string;
  children?: React.ReactNode; // screen content, drawn in screen coordinates (0,0)-(w,h)
  clipId: string;
}> = ({ w = 300, h = 560, frame = P.violet, side = P.violetDeep, children, clipId }) => {
  const r = w * 0.16;
  const b = w * 0.06; // bezel
  return (
    <g transform={`translate(${-w / 2} ${-h / 2})`}>
      <rect x={w * 0.05} y={h * 0.02} width={w} height={h} rx={r} fill={side} />
      <rect x={0} y={0} width={w} height={h} rx={r} fill={frame} />
      <clipPath id={clipId}>
        <rect x={b} y={b} width={w - b * 2} height={h - b * 2} rx={r - b} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect x={b} y={b} width={w - b * 2} height={h - b * 2} fill="#fff" />
        <g transform={`translate(${b} ${b})`}>{children}</g>
      </g>
    </g>
  );
};

/* ---------------- coins, vault, treasure ---------------- */

export const Coin: React.FC<{ x: number; y: number; r?: number; kind?: 'gold' | 'silver' | 'bronze'; spin?: number }> = ({ x, y, r = 34, kind = 'gold', spin = 0 }) => {
  const c = kind === 'gold' ? [P.gold, '#FFD966', P.goldEdge] : kind === 'silver' ? ['#CBD5E1', '#F1F5F9', '#94A3B8'] : ['#E08A4B', '#F5B07A', '#B4602A'];
  const sx = Math.abs(Math.cos(spin)) * 0.85 + 0.15;
  return (
    <g transform={`translate(${x} ${y}) scale(${sx} 1)`}>
      <circle cx={0} cy={r * 0.14} r={r} fill={c[2]} />
      <circle cx={0} cy={0} r={r} fill={c[0]} />
      <circle cx={0} cy={0} r={r * 0.68} fill="none" stroke={c[1]} strokeWidth={r * 0.14} />
      <rect x={-r * 0.12} y={-r * 0.36} width={r * 0.24} height={r * 0.72} rx={r * 0.12} fill={c[1]} />
    </g>
  );
};

export const VaultIcon: React.FC<{ x: number; y: number; s?: number; open?: boolean }> = ({ x, y, s = 1, open = true }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-46} y={-40} width={92} height={92} rx={24} fill={open ? P.mintDeep : '#64748B'} />
    <rect x={-46} y={-46} width={92} height={88} rx={24} fill={open ? P.mint : '#94A3B8'} />
    <path d="M -26 -18 L 0 -32 L 26 -18 Z" fill="#fff" />
    {[-18, -6, 6, 18].map((px) => (
      <rect key={px} x={px - 3} y={-14} width={6} height={30} rx={3} fill="#fff" />
    ))}
    <rect x={-28} y={18} width={56} height={7} rx={3.5} fill="#fff" />
  </g>
);

/** Round bank-vault door, centred at 0,0, radius r. `turn` rotates the handle wheel. */
export const VaultDoor: React.FC<{ r: number; turn?: number; color?: string; deep?: string }> = ({ r, turn = 0, color = P.mint, deep = P.mintDeep }) => (
  <g>
    <circle cx={0} cy={r * 0.06} r={r} fill={deep} />
    <circle cx={0} cy={0} r={r} fill={color} />
    <circle cx={0} cy={0} r={r * 0.78} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={r * 0.05} />
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return <circle key={i} cx={Math.cos(a) * r * 0.9} cy={Math.sin(a) * r * 0.9} r={r * 0.035} fill="#fff" fillOpacity={0.6} />;
    })}
    <g transform={`rotate(${turn})`}>
      {[0, 60, 120].map((a) => (
        <rect key={a} x={-r * 0.5} y={-r * 0.05} width={r} height={r * 0.1} rx={r * 0.05} fill="#fff" transform={`rotate(${a})`} />
      ))}
      <circle cx={0} cy={0} r={r * 0.16} fill="#fff" />
      <circle cx={0} cy={0} r={r * 0.08} fill={deep} />
    </g>
  </g>
);

export const Diamond: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r={52} fill={P.gold} />
    <path d="M -26 -10 L -14 -24 L 14 -24 L 26 -10 L 0 22 Z" fill="#38BDF8" />
    <path d="M -26 -10 L 26 -10 L 0 22 Z" fill="#0EA5E9" />
    <path d="M -14 -24 L -6 -10 L 6 -10 L 14 -24 Z" fill="#BAE6FD" />
  </g>
);

export const Crown: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M -34 14 L -40 -22 L -18 -4 L 0 -30 L 18 -4 L 40 -22 L 34 14 Z" fill={P.gold} />
    <rect x={-34} y={10} width={68} height={12} rx={4} fill={P.goldEdge} />
    <circle cx={0} cy={-2} r={6} fill={P.crimson} />
  </g>
);

export const Heart: React.FC<{ x: number; y: number; s?: number; color?: string }> = ({ x, y, s = 1, color = P.crimson }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M 0 30 C -40 4 -46 -20 -28 -32 C -14 -40 -2 -32 0 -22 C 2 -32 14 -40 28 -32 C 46 -20 40 4 0 30 Z" fill={color} />
);

/* ---------------- effects ---------------- */

/** Comic burst star. */
export const Burst: React.FC<{ x: number; y: number; r: number; color?: string; points?: number; rot?: number }> = ({ x, y, r, color = P.gold, points = 12, rot = 0 }) => {
  const d = Array.from({ length: points * 2 }, (_, i) => {
    const a = (i / (points * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.62;
    return `${i === 0 ? 'M' : 'L'} ${Math.cos(a) * rr} ${Math.sin(a) * rr}`;
  }).join(' ');
  return <path d={`${d} Z`} transform={`translate(${x} ${y}) rotate(${rot})`} fill={color} />;
};

/** Four-point twinkle. */
export const Sparkle: React.FC<{ x: number; y: number; s: number; color?: string }> = ({ x, y, s, color = '#fff' }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M 0 -20 Q 3 -3 20 0 Q 3 3 0 20 Q -3 3 -20 0 Q -3 -3 0 -20 Z" fill={color} />
);

/** Confetti flecks flying out from (x, y) for `t` 0 → 1. */
export const Confetti: React.FC<{ x: number; y: number; t: number; n?: number; spread?: number; seed?: number; colors?: string[] }> = ({
  x,
  y,
  t,
  n = 26,
  spread = 420,
  seed = 1,
  colors = [P.gold, P.crimson, P.mint, P.violet, P.sky],
}) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const a = rnd(seed * 100 + i) * Math.PI * 2;
      const d = spread * (0.4 + rnd(seed * 200 + i) * 0.6) * t;
      const gx = Math.cos(a) * d;
      const gy = Math.sin(a) * d + t * t * 260;
      const sz = 10 + rnd(seed * 300 + i) * 12;
      return (
        <rect
          key={i}
          x={x + gx - sz / 2}
          y={y + gy - sz / 4}
          width={sz}
          height={sz / 2}
          rx={sz / 4}
          fill={colors[i % colors.length]}
          opacity={Math.max(0, 1 - t * 0.9)}
          transform={`rotate(${rnd(seed + i) * 360 + t * 400} ${x + gx} ${y + gy})`}
        />
      );
    })}
  </g>
);

/** Expanding rings (the game's ping), for `t` 0 → 1. */
export const Rings: React.FC<{ x: number; y: number; t: number; max: number; color?: string; n?: number; width?: number }> = ({ x, y, t, max, color = P.violet, n = 3, width = 14 }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const p = Math.min(1, Math.max(0, t * 1.4 - i * 0.18));
      if (p <= 0) return null;
      return <circle key={i} cx={x} cy={y} r={max * p} fill="none" stroke={color} strokeWidth={width * (1 - p) + 2} opacity={1 - p} />;
    })}
  </g>
);

/* ---------------- UI pieces redrawn from the app ---------------- */

/** The game's top HUD bar (TIME / BAG or BANKED / PING), centred at x. */
export const HudBar: React.FC<{ x: number; y: number; items: { label: string; value: string; color?: string }[]; tone?: 'dark' | 'crimson' | 'light'; s?: number }> = ({
  x,
  y,
  items,
  tone = 'dark',
  s = 1,
}) => {
  // each slot is sized to its own label + value so long labels ("BANKED") never collide
  const widths = items.map((it) => it.label.length * 17 + it.value.length * 27 + 70);
  const w = widths.reduce((a, b) => a + b, 0) + 30;
  let cursor = -w / 2 + 15;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* light = the app's current white HUD pill with a coloured bottom edge */}
      {tone === 'light' && <rect x={-w / 2} y={-40} width={w} height={92} rx={46} fill="#58CC02" />}
      <rect
        x={-w / 2}
        y={-46}
        width={w}
        height={92}
        rx={46}
        fill={tone === 'crimson' ? '#9F1239' : tone === 'light' ? '#fff' : 'rgba(15,23,42,0.88)'}
        stroke={tone === 'light' ? '#E5E5E5' : undefined}
        strokeWidth={tone === 'light' ? 3 : undefined}
      />
      {items.map((it, i) => {
        const left = cursor;
        cursor += widths[i];
        return (
          <g key={i} transform={`translate(${left} 0)`}>
            {i > 0 && <rect x={-1.5} y={-24} width={3} height={48} rx={1.5} fill={tone === 'light' ? '#E5E5E5' : 'rgba(255,255,255,0.18)'} />}
            <text x={26} y={12} fontFamily={fontFamily} fontWeight={900} fontSize={24} letterSpacing="0.12em" fill={tone === 'light' ? '#AFAFAF' : '#94A3B8'}>
              {it.label}
              <tspan dx={12} dy={4} fontSize={44} letterSpacing="0" fill={it.color ?? (tone === 'light' ? '#4B4B4B' : '#fff')}>
                {it.value}
              </tspan>
            </text>
          </g>
        );
      })}
    </g>
  );
};

/** Big chunky label like the app's buttons ("+25", "BANKED", "TAG!"). */
export const Label: React.FC<{ x: number; y: number; text: string; size?: number; fill?: string; edge?: string; color?: string; rot?: number; s?: number; pad?: number }> = ({
  x,
  y,
  text,
  size = 64,
  fill = P.gold,
  edge = P.goldEdge,
  color = '#3B2A00',
  rot = 0,
  s = 1,
  pad = 0.5,
}) => {
  const w = text.length * size * 0.62 + size * pad * 2;
  const h = size * 1.5;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <rect x={-w / 2} y={-h / 2 + 8} width={w} height={h} rx={h * 0.32} fill={edge} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h * 0.32} fill={fill} />
      <text x={0} y={size * 0.36} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={size} fill={color}>
        {text}
      </text>
    </g>
  );
};

/** Floating text like the in-game "+25" pop, no box. */
export const PopText: React.FC<{ x: number; y: number; text: string; size?: number; color?: string; s?: number; opacity?: number }> = ({ x, y, text, size = 80, color = P.gold, s = 1, opacity = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
    <text x={0} y={6} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={size} fill="rgba(0,0,0,0.25)">
      {text}
    </text>
    <text x={0} y={0} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={size} fill={color} stroke="#fff" strokeWidth={size * 0.08} paintOrder="stroke">
      {text}
    </text>
  </g>
);

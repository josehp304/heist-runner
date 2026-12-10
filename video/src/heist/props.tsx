import React from 'react';
import { fontFamily } from '../theme';
import { P } from '../teaser/lib';

/** Extra palette for the Heist teaser (on top of the teaser's `P`). */
export const H = {
  dusk: '#2B1B5A', // night sky / backdrop
  duskDeep: '#1A1040',
  alarm: '#FF3B3B',
  alarmDeep: '#B91C1C',
  bag: '#C08A3E',
  bagDeep: '#8A5A22',
  bagTie: '#5B3A16',
  bank: P.gold,
  bankDeep: P.goldEdge,
  reboot: P.violet,
  rebootDeep: P.violetDeep,
  runners: P.grassDeep, // team colour (the app's green)
  runnersDeep: '#46A302',
  hunters: P.crimson,
  huntersDeep: P.crimsonDeep,
};

/** A chunky money bag with a tied neck and a $ on it. Origin at the bag's bottom centre; ~200 units tall at s=1. */
export const MoneyBag: React.FC<{ x: number; y: number; s?: number; rot?: number; glow?: number }> = ({ x, y, s = 1, rot = 0, glow = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    {glow > 0 && <circle cx={0} cy={-90} r={150} fill={P.gold} opacity={0.35 * glow} />}
    <ellipse cx={0} cy={4} rx={80} ry={14} fill="rgba(0,0,0,0.18)" />
    {/* body */}
    <path d="M -86 -60 Q -96 0 -40 0 L 40 0 Q 96 0 86 -60 Q 76 -118 34 -132 L -34 -132 Q -76 -118 -86 -60 Z" fill={H.bagDeep} transform="translate(6 6)" />
    <path d="M -86 -60 Q -96 0 -40 0 L 40 0 Q 96 0 86 -60 Q 76 -118 34 -132 L -34 -132 Q -76 -118 -86 -60 Z" fill={H.bag} />
    {/* neck + tie */}
    <path d="M -30 -132 Q -46 -170 -20 -186 L 20 -186 Q 46 -170 30 -132 Z" fill={H.bag} />
    <path d="M -26 -186 Q -40 -206 -16 -204 Q 0 -196 16 -204 Q 40 -206 26 -186 Z" fill={H.bagDeep} />
    <rect x={-38} y={-142} width={76} height={16} rx={8} fill={H.bagTie} />
    {/* $ badge */}
    <circle cx={0} cy={-62} r={38} fill={P.gold} />
    <text x={0} y={-44} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={52} fill={P.goldEdge}>
      $
    </text>
    <path d="M -60 -96 Q -50 -112 -30 -116" stroke="#fff" strokeOpacity={0.35} strokeWidth={10} fill="none" strokeLinecap="round" />
  </g>
);

/** A rotating alarm siren (red dome with a sweeping light). `t` = frame, `on` 0..1 fades the beam. */
export const Siren: React.FC<{ x: number; y: number; s?: number; t: number; on?: number }> = ({ x, y, s = 1, t, on = 1 }) => {
  const a = (t * 14) % 360;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {on > 0 && (
        <g opacity={on}>
          <path d="M 0 -40 L -900 -260 L -900 180 Z" fill={H.alarm} opacity={0.22} transform={`rotate(${a} 0 -40)`} />
          <path d="M 0 -40 L 900 -260 L 900 180 Z" fill={H.alarm} opacity={0.22} transform={`rotate(${a} 0 -40)`} />
        </g>
      )}
      <rect x={-70} y={-10} width={140} height={34} rx={10} fill="#334155" />
      <path d="M -54 -10 Q -54 -96 0 -96 Q 54 -96 54 -10 Z" fill={on > 0.5 ? H.alarm : H.alarmDeep} />
      <path d="M -30 -30 Q -30 -76 0 -80" stroke="#fff" strokeOpacity={0.6} strokeWidth={10} fill="none" strokeLinecap="round" />
      {on > 0.5 && <circle cx={0} cy={-50} r={70} fill={H.alarm} opacity={0.25 + 0.2 * Math.sin(t / 2)} />}
    </g>
  );
};

/** Circular progress ring (0..1) drawn clockwise from 12 o'clock. */
export const ProgressRing: React.FC<{ x: number; y: number; r: number; p: number; color: string; track?: string; width?: number }> = ({
  x,
  y,
  r,
  p,
  color,
  track = 'rgba(255,255,255,0.25)',
  width = 26,
}) => {
  const c = 2 * Math.PI * r;
  return (
    <g transform={`translate(${x} ${y}) rotate(-90)`}>
      <circle r={r} fill="none" stroke={track} strokeWidth={width} />
      <circle r={r} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${c * Math.max(0, Math.min(1, p))} ${c}`} />
    </g>
  );
};

/** The reboot pad: a glowing purple disc with circling arrows. `p` = reboot progress 0..1. */
export const RebootPad: React.FC<{ x: number; y: number; r?: number; p?: number; t: number; tilt?: number }> = ({ x, y, r = 170, p = 0, t, tilt = 0.32 }) => (
  <g transform={`translate(${x} ${y}) scale(1 ${tilt})`}>
    <circle r={r + 40} fill={H.reboot} opacity={0.18 + 0.08 * Math.sin(t / 5)} />
    <circle r={r} fill={H.rebootDeep} />
    <circle r={r * 0.86} fill={H.reboot} />
    <g transform={`rotate(${t * 4})`}>
      {[0, 120, 240].map((a) => (
        <path key={a} d={`M ${r * 0.55} 0 A ${r * 0.55} ${r * 0.55} 0 0 1 ${r * 0.55 * Math.cos(1.6)} ${r * 0.55 * Math.sin(1.6)}`} stroke="#fff" strokeWidth={r * 0.12} fill="none" strokeLinecap="round" transform={`rotate(${a})`} />
      ))}
    </g>
    {p > 0 && <ProgressRing x={0} y={0} r={r * 1.04} p={p} color="#fff" track="rgba(255,255,255,0)" width={r * 0.1} />}
  </g>
);

/** Top-down map pin like the game's player markers: coloured disc, initial, name tag. */
export const Pin: React.FC<{ x: number; y: number; name: string; color: string; s?: number; glow?: number; out?: boolean; tag?: boolean }> = ({
  x,
  y,
  name,
  color,
  s = 1,
  glow = 0,
  out = false,
  tag = true,
}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={out ? 0.55 : 1}>
    {glow > 0 && <circle r={110} fill={P.gold} opacity={0.35 * glow} />}
    <circle r={52} fill="#fff" />
    <circle r={42} fill={out ? '#94A3B8' : color} />
    <text y={16} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={44} fill="#fff">
      {name[0]}
    </text>
    {tag && (
      <>
        <rect x={-64} y={66} width={128} height={48} rx={24} fill="#fff" />
        <text y={100} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={30} fill="#4B4B4B">
          {name}
        </text>
      </>
    )}
  </g>
);

/** "Hidden from Hunters" badge: an eye with a slash. */
export const EyeSlash: React.FC<{ x: number; y: number; s?: number; color?: string }> = ({ x, y, s = 1, color = H.hunters }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r={46} fill="#fff" />
    <path d="M -30 0 Q 0 -30 30 0 Q 0 30 -30 0 Z" fill="none" stroke={color} strokeWidth={8} />
    <circle r={10} fill={color} />
    <rect x={-36} y={-5} width={72} height={10} rx={5} fill={color} transform="rotate(-40)" />
  </g>
);

/** Top-down bank marker (the gold sibling of VaultIcon). */
export const BankIcon: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-50} y={-44} width={100} height={100} rx={26} fill={H.bankDeep} />
    <rect x={-50} y={-50} width={100} height={96} rx={26} fill={H.bank} />
    <path d="M -30 -20 L 0 -36 L 30 -20 Z" fill="#fff" />
    {[-20, -7, 7, 20].map((px) => (
      <rect key={px} x={px - 3.5} y={-16} width={7} height={34} rx={3.5} fill="#fff" />
    ))}
    <rect x={-32} y={20} width={64} height={8} rx={4} fill="#fff" />
  </g>
);

/** Small upright phone showing a red alarm screen ("VAULT CRACKING!"), used for the Hunter's alert. */
export const AlarmPhone: React.FC<{ x: number; y: number; s?: number; t: number; text?: string }> = ({ x, y, s = 1, t, text = 'VAULT ALARM!' }) => {
  const flash = 0.75 + 0.25 * Math.sin(t / 1.6);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-104} y={-186} width={220} height={384} rx={38} fill="#991B1B" />
      <rect x={-110} y={-192} width={220} height={384} rx={38} fill="#1F2937" />
      <rect x={-96} y={-178} width={192} height={356} rx={28} fill={H.alarm} opacity={flash} />
      <text x={0} y={-40} textAnchor="middle" fontSize={96}>
        🚨
      </text>
      <text x={0} y={60} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={30} fill="#fff">
        {text.split(' ')[0]}
      </text>
      <text x={0} y={100} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={30} fill="#fff">
        {text.split(' ').slice(1).join(' ')}
      </text>
    </g>
  );
};

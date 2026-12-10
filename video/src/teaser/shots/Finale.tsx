import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { Pip } from '../../../../app/src/components/bits';
import { fontFamily } from '../../theme';
import { Character, LOOKS } from '../art/Character';
import { ParkMap, pathAt } from '../art/ParkMap';
import { Coin, Confetti, Label, PhoneProp, Sparkle } from '../art/Props';
import { glide, kf, lerp, P, pop, rnd, squash } from '../lib';
import { DIVE_SCALE } from './Open';
import { Cam, Stage } from './stage';
// Real numbers from the captured match (video/capture/capture.ts)
import results from '../../../public/ui/results.json';

type Row = { name: string; distanceM: number; kcal: number; sprints: number };
const ben = ((results as { rows: Row[] } | null)?.rows.find((r) => r.name === 'Ben') ?? { distanceM: 658, kcal: 43, sprints: 8 }) as Row;

/* =========================================================================================
 * Shot 8 (90 f): the blue zone closes in on the Runner in steps, then irises shut like an old
 * cartoon... and bursts open into gold FRENZY: coins rain, ×2, the Runner jumps for joy.
 * ========================================================================================= */
export const ShotZone: React.FC = () => {
  const f = useCurrentFrame();
  const me = pathAt(0.55);
  const r =
    f < 14 ? kf(f, [0, 14], [1700, 900], Easing.inOut(Easing.cubic)) : f < 22 ? 900 : f < 34 ? kf(f, [22, 34], [900, 380], Easing.inOut(Easing.cubic)) : kf(f, [38, 50], [380, 0], Easing.in(Easing.cubic));
  const frenzy = f >= 52;
  const fade = kf(f, [0, 8], [1, 0]); // white flash in from the previous shot
  if (!frenzy) {
    return (
      <Stage bg={P.grass}>
        <Cam x={me.x} y={me.y - 60} s={kf(f, [0, 50], [0.62, 1.1])}>
          <ParkMap frame={f} />
          <Character look={LOOKS.runner} pose={{ armL: 20, armR: -20, mouth: 'o', eyes: 'wide', brows: 'up', look: [0, -0.4] }} x={me.x} y={me.y + 10} scale={0.55} />
          {/* darkened outside of the zone: a huge rect with a circular hole */}
          <path d={`M ${me.x - 6000} ${me.y - 6000} H ${me.x + 6000} V ${me.y + 6000} H ${me.x - 6000} Z M ${me.x + r} ${me.y - 60} A ${r} ${r} 0 1 0 ${me.x - r} ${me.y - 60} A ${r} ${r} 0 1 0 ${me.x + r} ${me.y - 60} Z`} fill="#0F172A" fillRule="evenodd" opacity={f < 38 ? 0.55 : 1} />
          {r > 4 && <circle cx={me.x} cy={me.y - 60} r={r} fill="none" stroke={P.sky} strokeWidth={14} />}
          {r > 4 && <circle cx={me.x} cy={me.y - 60} r={r + 18} fill="none" stroke={P.sky} strokeOpacity={0.3} strokeWidth={20} />}
        </Cam>
        <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={fade} />
      </Stage>
    );
  }
  const g = f - 52;
  const jumpPh = (g % 16) / 16;
  const jumpY = -Math.sin(jumpPh * Math.PI) * 120;
  const land = squash(g % 16, 0, 0.22);
  return (
    <Stage bg={P.gold}>
      <g transform={`translate(960 600) rotate(${f * 1.2})`}>
        {Array.from({ length: 18 }, (_, i) => (
          <path key={i} d="M 0 0 L -110 -1500 L 110 -1500 Z" fill="#FFC933" transform={`rotate(${i * 20})`} />
        ))}
      </g>
      {/* coin rain */}
      {Array.from({ length: 34 }, (_, i) => {
        const speed = 22 + rnd(i) * 20;
        const y = -120 + ((g + rnd(i + 5) * 60) * speed) % 1400;
        return <Coin key={i} x={rnd(i + 11) * 1920} y={y - 200} r={26 + rnd(i + 3) * 22} kind={i % 4 === 0 ? 'silver' : 'gold'} spin={g / 3 + i} />;
      })}
      <Character look={LOOKS.runner} pose={{ armL: 160, armR: 150, legL: jumpY < -20 ? 30 : 0, legR: jumpY < -20 ? -20 : 0, mouth: 'open', eyes: 'closed', brows: 'up', squash: land }} x={960} y={930 + jumpY} scale={1.35} />
      <Label x={960} y={250} text="FRENZY" size={140} fill={P.crimson} edge={P.crimsonDeep} color="#fff" rot={-5} s={pop(f, 53, 30, 7)} />
      {[-1, 1].map((d) => (
        <Label key={d} x={960 + d * 560} y={560 + Math.sin(g / 6 + d) * 20} text="×2" size={100} fill="#fff" edge={P.goldEdge} color={P.crimson} rot={d * 10} s={pop(f, 58 + (d + 1) * 3, 30, 8)} />
      ))}
      <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={kf(g, [0, 6], [1, 0])} />
    </Stage>
  );
};

/* =========================================================================================
 * Shot 9 (90 f): results. The podium rises, the players land on it, confetti falls, and the
 * workout cards count up with the real numbers from the captured match.
 * ResultsScene is a pure function of frame so the end card can show its last frame in a phone.
 * ========================================================================================= */
const Podium: React.FC<{ x: number; h: number; c: string; deep: string; n: string; rise: number }> = ({ x, h, c, deep, n, rise }) => (
  <g transform={`translate(${x} ${1000 + (1 - rise) * (h + 60)})`}>
    <rect x={-150} y={-h + 14} width={300} height={h} rx={26} fill={deep} />
    <rect x={-150} y={-h} width={300} height={h} rx={26} fill={c} />
    <text x={0} y={-h + 120} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={110} fill="#fff" opacity={0.9}>
      {n}
    </text>
  </g>
);

const StatCard: React.FC<{ x: number; value: number; suffix?: string; label: string; color: string; t: number; s: number }> = ({ x, value, suffix = '', label, color, t, s }) => (
  <g transform={`translate(${x} 170) scale(${s})`}>
    <rect x={-170} y={-70} width={340} height={150} rx={30} fill="#E7DCC8" />
    <rect x={-170} y={-80} width={340} height={150} rx={30} fill="#fff" />
    <text x={-130} y={10} fontFamily={fontFamily} fontWeight={900} fontSize={72} fill={color}>
      {Math.round(value * t)}
      {suffix}
    </text>
    <text x={-128} y={50} fontFamily={fontFamily} fontWeight={900} fontSize={24} letterSpacing="0.14em" fill="#94A3B8">
      {label}
    </text>
  </g>
);

export const ResultsScene: React.FC<{ f: number }> = ({ f }) => {
  const rise = (i: number) => glide(f, i * 4, 18);
  const drop = (i: number, top: number) => {
    const t = kf(f, [14 + i * 4, 26 + i * 4], [0, 1], Easing.in(Easing.quad));
    return { y: lerp(-400, top, t), sq: squash(f, 26 + i * 4, 0.25) };
  };
  const a = drop(0, 1000 - 320);
  const b = drop(1, 1000 - 230);
  const c = drop(2, 1000 - 170);
  const count = kf(f, [36, 66], [0, 1], Easing.out(Easing.cubic));
  return (
    <g>
      <rect x={-200} y={-200} width={2400} height={1500} fill={P.cream} />
      <g transform={`translate(960 1000) rotate(${f * 0.5})`}>
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d="M 0 0 L -80 -1500 L 80 -1500 Z" fill="#FDECC8" transform={`rotate(${i * 25.7})`} />
        ))}
      </g>
      <rect x={-200} y={1000} width={2400} height={300} fill="#F1E3C6" />
      <Podium x={660} h={230} c="#CBD5E1" deep="#94A3B8" n="2" rise={rise(1)} />
      <Podium x={960} h={320} c={P.gold} deep={P.goldEdge} n="1" rise={rise(0)} />
      <Podium x={1260} h={170} c="#E08A4B" deep="#B4602A" n="3" rise={rise(2)} />
      <Character look={LOOKS.ben} pose={{ armL: 60, armR: 40, mouth: 'smile', squash: b.sq }} x={660} y={b.y} scale={0.85} />
      <Character look={LOOKS.chi} pose={{ armL: 30, armR: -10, mouth: 'smile', squash: c.sq }} x={1260} y={c.y} scale={0.85} />
      <Character look={LOOKS.runner} pose={{ armL: 165, armR: 155, mouth: 'open', eyes: f > 40 ? 'closed' : 'open', brows: 'up', squash: a.sq }} x={960} y={a.y} scale={0.95} />
      {/* the Hunter peeks in from the side, not thrilled */}
      <Character look={LOOKS.hunter} pose={{ armL: 10, armR: -10, mouth: 'flat', eyes: 'sly', brows: 'down', look: [-1, 0] }} x={lerp(2150, 1700, glide(f, 40, 20))} y={1010} scale={0.85} flip />
      <Confetti x={960} y={300} t={kf(f, [26, 89], [0, 1])} n={60} spread={1100} seed={7} />
      <StatCard x={560} value={ben.distanceM} suffix=" m" label="DISTANCE" color={P.ink} t={count} s={pop(f, 32, 30, 10)} />
      <StatCard x={960} value={ben.kcal} label="KCAL" color={P.goldDeep} t={count} s={pop(f, 36, 30, 10)} />
      <StatCard x={1360} value={ben.sprints} label="SPRINTS" color={P.sky} t={count} s={pop(f, 40, 30, 10)} />
    </g>
  );
};

export const ShotResults: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Stage bg={P.cream}>
      <ResultsScene f={f} />
    </Stage>
  );
};

/* =========================================================================================
 * Shot 10 (90 f): pull back out of a phone (the reverse of Shot 1): the results shrink into its
 * screen, the phone turns upright, Pip pops out, and the logo and URL land.
 * ========================================================================================= */
const PH_W = 540;
const PH_H = 960;
const BEZEL = PH_W * 0.06;
export const ShotEnd: React.FC = () => {
  const f = useCurrentFrame();
  const back = kf(f, [0, 30], [1, 0], Easing.inOut(Easing.cubic)); // 1 = screen fills frame; eases in so the cut is invisible
  const rot = -90 * back;
  const endScale = 0.66;
  const sc = endScale + (DIVE_SCALE - endScale) * Easing.in(Easing.cubic)(back);
  const px = lerp(560, 960, back);
  const py = lerp(560, 540, back);
  const logo = 'Treasure Rush';
  const pip = pop(f, 30, 30, 9);
  const url = glide(f, 52, 18);
  return (
    <Stage bg={P.gold}>
      <g transform={`translate(960 540) rotate(${f * 0.4})`} opacity={1 - back}>
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d="M 0 0 L -90 -1400 L 90 -1400 Z" fill="#FFC933" transform={`rotate(${i * 22.5})`} />
        ))}
      </g>
      <g transform={`translate(${px} ${py}) rotate(${rot}) scale(${sc})`}>
        <PhoneProp w={PH_W} h={PH_H} frame={P.violet} side={P.violetDeep} clipId="ph10">
          <g transform={`translate(${(PH_W - BEZEL * 2) / 2} ${(PH_H - BEZEL * 2) / 2}) rotate(${-rot}) scale(${1 / DIVE_SCALE}) translate(-960 -540)`}>
            <ResultsScene f={89} />
          </g>
        </PhoneProp>
      </g>
      {/* Pip pops out of the phone's corner */}
      {pip > 0.01 && (
        <g transform={`translate(${560 + 250} ${560 - 330}) rotate(${Math.sin(f / 3) * 10}) scale(${pip})`}>
          <g transform="translate(-110 -110)">
            <Pip mood="cheer" size={220} />
          </g>
        </g>
      )}
      {/* logo: one real text run (proper letter spacing); each letter drops in via its own tspan */}
      {(() => {
        const offs = logo.split('').map((_, i) => (1 - Math.min(1, pop(f, 34 + i * 1.5, 30, 9))) * -140);
        const ops = logo.split('').map((_, i) => Math.min(1, pop(f, 34 + i * 1.5, 30, 9) * 2));
        const run = (fill: string, dy0: number) => (
          <text x={1340} y={490 + dy0} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={150} fill={fill}>
            {logo.split('').map((ch, i) => (
              <tspan key={i} dy={offs[i] - (i > 0 ? offs[i - 1] : 0)} fillOpacity={ops[i]}>
                {ch}
              </tspan>
            ))}
          </text>
        );
        return (
          <g>
            {run(P.goldEdge, 12)}
            {run('#fff', 0)}
          </g>
        );
      })()}
      <g opacity={url} transform={`translate(0 ${(1 - url) * 40})`}>
        <text x={1340} y={600} textAnchor="middle" fontFamily={fontFamily} fontWeight={800} fontSize={44} fill="#3B2A00">
          Play free in your browser
        </text>
        <Label x={1340} y={710} text="treasure-rush.tr-server.workers.dev" size={38} fill="#fff" edge={P.goldEdge} color="#3B2A00" pad={0.7} />
      </g>
      {f > 34 && f < 70 && [0, 1, 2, 3, 4].map((i) => <Sparkle key={i} x={1000 + i * 170} y={360 + (i % 2) * 260} s={kf(f, [34 + i * 3, 44 + i * 3, 64], [0, 1.3, 0])} color="#fff" />)}
      <Confetti x={1340} y={420} t={kf(f, [36, 90], [0, 1])} n={34} spread={700} seed={11} />
    </Stage>
  );
};

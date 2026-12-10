import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { Character, LOOKS } from '../art/Character';
import { Burst, Coin, Diamond, HudBar, Label, PopText } from '../art/Props';
import { kf, lerp, P, pop, rnd, run, squash } from '../lib';
import { Stage } from './stage';

/* Side-view park pieces */
const Tree: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = P.grassDeep }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-14} y={-150} width={28} height={150} rx={12} fill="#A16207" />
    <circle cx={0} cy={-210} r={110} fill={c} />
    <circle cx={-40} cy={-240} r={46} fill="#9BE36B" opacity={0.7} />
  </g>
);
const Bush: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx={-60} cy={-40} r={60} fill={P.grassDark} />
    <circle cx={10} cy={-70} r={80} fill={P.grassDeep} />
    <circle cx={80} cy={-40} r={60} fill={P.grassDark} />
  </g>
);

/** A wrapping parallax layer: draws `item(i, x)` for every slot visible at scroll `off`. */
function layer(off: number, spacing: number, count: number, item: (i: number, x: number) => React.ReactNode) {
  const out: React.ReactNode[] = [];
  const first = Math.floor(off / spacing) - 1;
  for (let k = first; k < first + count; k++) out.push(<React.Fragment key={k}>{item(k, k * spacing - off)}</React.Fragment>);
  return out;
}

const GROUND = 880;

/** The side-scrolling park backdrop at scroll position `x` (world px). */
const ParkSide: React.FC<{ x: number; f: number; beam?: boolean }> = ({ x, f, beam = true }) => (
  <g>
    <defs>
      <linearGradient id="sky6" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#38BDF8" />
        <stop offset="1" stopColor="#BAE6FD" />
      </linearGradient>
    </defs>
    <rect x={-200} y={-200} width={2400} height={1500} fill="url(#sky6)" />
    {/* clouds */}
    {layer(x * 0.1, 700, 5, (i, cx) => (
      <g transform={`translate(${cx + rnd(i) * 200} ${120 + rnd(i + 9) * 140})`} fill="#fff">
        <circle cx={0} cy={0} r={50} />
        <circle cx={60} cy={-20} r={66} />
        <circle cx={130} cy={0} r={50} />
        <rect x={0} y={0} width={130} height={50} />
      </g>
    ))}
    {/* the public treasure beam on a far hill */}
    {beam && (
      <g transform={`translate(${1700 - x * 0.05} 0)`}>
        <rect x={-34} y={-200} width={68} height={760} fill={P.gold} opacity={0.35 + 0.1 * Math.sin(f / 4)} />
        <rect x={-12} y={-200} width={24} height={760} fill="#FFF3C4" opacity={0.8} />
        <Diamond x={0} y={560} s={0.9 + 0.05 * Math.sin(f / 5)} />
      </g>
    )}
    {/* far hills */}
    {layer(x * 0.25, 900, 4, (i, hx) => (
      <ellipse cx={hx} cy={GROUND + 60} rx={620} ry={300 + rnd(i + 3) * 90} fill="#86EFAC" />
    ))}
    {/* mid trees */}
    {layer(x * 0.55, 420, 7, (i, tx) => (
      <Tree x={tx} y={GROUND - 30} s={0.8 + rnd(i + 20) * 0.35} c={i % 2 ? P.grassDeep : P.grassDark} />
    ))}
    {/* ground + path */}
    <rect x={-200} y={GROUND} width={2400} height={400} fill={P.grassDeep} />
    <rect x={-200} y={GROUND + 30} width={2400} height={90} fill={P.path} />
    {layer(x, 160, 15, (i, px) => (
      <rect x={px} y={GROUND + 70} width={60} height={10} rx={5} fill="#FFF1D0" />
    ))}
  </g>
);

const SpeedLines: React.FC<{ f: number; o?: number }> = ({ f, o = 1 }) => (
  <g opacity={o}>
    {Array.from({ length: 9 }, (_, i) => {
      const y = 200 + rnd(i + 40) * 600;
      const len = 180 + rnd(i + 50) * 260;
      const x = 2000 - ((f * 70 + rnd(i) * 2000) % 2600);
      return <rect key={i} x={x} y={y} width={len} height={8} rx={4} fill="#fff" opacity={0.7} />;
    })}
  </g>
);

/* =========================================================================================
 * Shot 6 (120 f): the whip pan lands on the Hunter: a sly grin, a crouch, and off they go.
 * The camera pulls back into a side-scrolling chase, public treasure beaming on the horizon.
 * ========================================================================================= */
export const ShotChase: React.FC = () => {
  const f = useCurrentFrame();
  const blur = kf(f, [0, 10], [70, 0], Easing.out(Easing.cubic));
  const slide = kf(f, [0, 12], [700, 0], Easing.out(Easing.cubic));
  const pull = kf(f, [34, 56], [0, 1], Easing.inOut(Easing.cubic)); // close-up → wide
  const scroll = Math.max(0, f - 34) * 26;
  const crouch = f >= 26 && f < 36;
  const [sx, sy] = crouch ? [1.12, 0.86] : squash(f, 36, 0.2);
  // close-up framing: the Hunter's head fills the frame; wide framing: both runners on the path
  const camS = lerp(2.5, 1, pull);
  const hunterX = lerp(960, 620, pull);
  const pose =
    f < 36
      ? { look: (f < 12 ? [-1, 0] : [0.2, 0.3]) as [number, number], eyes: (f < 18 ? 'open' : 'sly') as 'open' | 'sly', mouth: (f < 12 ? 'flat' : 'sly') as 'flat' | 'sly', brows: (f < 18 ? 'flat' : 'down') as 'flat' | 'down', armL: 20, armR: -10 }
      : { ...run(f, 3.2), mouth: 'grin' as const, eyes: 'open' as const, brows: 'down' as const, look: [1, 0] as [number, number] };
  const runnerLook = f > 70 && f < 96 ? ([-1, 0] as [number, number]) : ([1, 0] as [number, number]);
  return (
    <Stage bg="#38BDF8" blurX={blur} blurId="mb6">
      <g transform={`translate(${slide} 0)`}>
        {/* camera: close-up on the Hunter's face (head ≈ y 688) → wide shot (world = screen) */}
        <g transform={`translate(960 540) scale(${camS}) translate(-960 ${-lerp(GROUND + 60 - 252, 540, pull)})`}>
          <ParkSide x={scroll} f={f} beam={pull > 0.2} />
          {/* the Runner ahead (appears as the camera pulls back) */}
          {pull > 0 && (
            <Character
              look={LOOKS.runner}
              pose={{ ...run(f, 3.2), mouth: runnerLook[0] < 0 ? 'o' : 'open', eyes: runnerLook[0] < 0 ? 'wide' : 'open', brows: 'worried', look: runnerLook, headTilt: runnerLook[0] < 0 ? -12 : 0 }}
              x={lerp(2200, 1320, pull)}
              y={GROUND + 60}
              scale={0.95}
            />
          )}
          <Character look={LOOKS.hunter} pose={{ ...pose, squash: [sx, sy] }} x={hunterX} y={GROUND + 60} scale={0.95} />
          {/* dust puffs behind the Hunter */}
          {f > 36 &&
            [0, 1, 2].map((i) => {
              const t = ((f + i * 6) % 18) / 18;
              return <circle key={i} cx={hunterX - 70 - t * 160} cy={GROUND + 50 - t * 30} r={18 + t * 26} fill="#fff" opacity={0.6 * (1 - t)} />;
            })}
        </g>
        <SpeedLines f={f} o={pull} />
      </g>
    </Stage>
  );
};

/* =========================================================================================
 * Shot 7 (90 f): TAG. The Hunter catches up and taps the Runner's shoulder: burst, shake,
 * then coins fly out of the Runner's backpack into the Hunter's hands. HUD: STOLEN +60.
 * ========================================================================================= */
export const ShotTag: React.FC = () => {
  const f = useCurrentFrame();
  const hit = 18;
  const running = f < hit;
  const hunterX = kf(f, [0, hit], [420, 760], Easing.out(Easing.quad));
  const runnerX = 1180;
  const reach = kf(f, [10, hit], [0, 1], Easing.out(Easing.back(2)));
  const shake = f >= hit && f < hit + 12 ? (hit + 12 - f) * 3 : 0;
  const sx = shake ? (rnd(f * 3.3) - 0.5) * shake : 0;
  const sy = shake ? (rnd(f * 5.1) - 0.5) * shake : 0;
  const S = 1.6;
  const bag = { x: runnerX - 70 * S, y: GROUND + 60 - 160 * S };
  const hands = { x: hunterX + 70 * S, y: GROUND + 60 - 170 * S };
  const stolen = Math.min(60, Math.max(0, Math.floor((f - 30) / 6) * 10));
  const laugh = f > 64;
  return (
    <Stage bg="#38BDF8">
      <g transform={`translate(${sx} ${sy}) translate(960 540) scale(1.15) translate(-960 -560)`}>
        <ParkSide x={running ? f * 26 : hit * 26} f={f} beam={false} />
        <Character
          look={LOOKS.runner}
          pose={running ? { ...run(f, 3.2), mouth: 'open', brows: 'worried', look: [1, 0] } : { armL: 70, armR: 120, legL: 10, legR: -10, mouth: 'o', eyes: 'wide', brows: laugh ? 'worried' : 'up', look: [-1, 0], headTilt: -10 }}
          x={runnerX}
          y={GROUND + 60}
          scale={S}
        />
        <Character
          look={LOOKS.hunter}
          pose={
            running
              ? { ...run(f, 3.2), armL: lerp(run(f, 3.2).armL, 95, reach), mouth: 'grin', brows: 'down', look: [1, 0] }
              : { armL: laugh ? 150 : 95, armR: laugh ? 150 : 40, mouth: 'grin', eyes: laugh ? 'closed' : 'open', brows: laugh ? 'up' : 'down', look: [1, -0.2] }
          }
          x={hunterX}
          y={GROUND + 60}
          scale={S}
        />
        {/* coins arc from the Runner's backpack to the Hunter */}
        {Array.from({ length: 6 }, (_, i) => {
          const t = kf(f, [30 + i * 5, 44 + i * 5], [0, 1], Easing.inOut(Easing.quad));
          if (t <= 0 || t >= 1) return null;
          const x = lerp(bag.x, hands.x, t);
          const y = lerp(bag.y, hands.y, t) - Math.sin(t * Math.PI) * 260;
          return <Coin key={i} x={x} y={y} r={36} kind={i % 2 ? 'gold' : 'silver'} spin={f / 3 + i} />;
        })}
        {f >= hit && f < hit + 30 && (
          <g>
            <Burst x={runnerX - 60} y={GROUND + 60 - 230 * S} r={150 * pop(f, hit, 30, 8)} color={P.gold} rot={f * 2} />
            <Burst x={runnerX - 60} y={GROUND + 60 - 230 * S} r={100 * pop(f, hit, 30, 8)} color="#fff" rot={-f * 3} />
          </g>
        )}
        {f >= 44 && <PopText x={hands.x} y={hands.y - 200} text="+60" size={90} color={P.crimson} s={pop(f, 44, 30, 10)} />}
      </g>
      {f >= hit && <Label x={820} y={250} text="TAG!" size={130} fill={P.crimson} edge={P.crimsonDeep} color="#fff" rot={-7} s={pop(f, hit, 30, 7)} />}
      <HudBar s={1.2} x={960} y={100} tone="crimson" items={[{ label: 'TIME', value: '1:58' }, { label: 'STOLEN', value: String(stolen), color: '#FECDD3' }, { label: 'PING', value: '0:41', color: P.gold }]} />
      {/* flash out to the next shot */}
      <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={kf(f, [82, 90], [0, 1])} />
    </Stage>
  );
};

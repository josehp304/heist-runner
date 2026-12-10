import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { Pip } from '../../../../app/src/components/bits';
import { fontFamily } from '../../theme';
import { Character, LOOKS, Pose } from '../../teaser/art/Character';
import { COIN_SPOTS, ParkMap, pathAt } from '../../teaser/art/ParkMap';
import { Burst, Coin, Confetti, HudBar, Label, PhoneProp, Rings, Sparkle, VaultIcon } from '../../teaser/art/Props';
import { kf, lerp, P, pop, rnd, squash } from '../../teaser/lib';
import { Cam, Stage } from '../../teaser/shots/stage';
import { BankIcon, EyeSlash, H, MoneyBag, Pin, RebootPad } from '../props';

/* VO word timings used below (local frames of each shot):
 *   Shot 1: "HEIST" ≈ f54.
 *   Shot 2: "Runners" f10, "team up" f22–33, "Hunters" f46, "down" f70–85.
 *   Shot 3: "Find a" f16, "vault" f27, "crack" f47, "it!" f57.                                   */

const ALL_COINS = COIN_SPOTS.map((_, i) => i);

/** Pip's bandit eye mask, drawn in Pip's own 120×120 units on top of the app's Pip. */
const PipMask: React.FC = () => (
  <g>
    <path d="M 84 58 Q 98 50 102 60 Q 94 62 84 64 Z" fill="#1F2937" />
    <rect x={34} y={49} width={52} height={20} rx={10} fill="#1F2937" />
    <path d="M43 62q7-9 14 0" stroke="#fff" strokeWidth={4.5} fill="none" strokeLinecap="round" />
    <path d="M63 62q7-9 14 0" stroke="#fff" strokeWidth={4.5} fill="none" strokeLinecap="round" />
  </g>
);

/* =========================================================================================
 * Shot H1 (90 f): dusk sunburst, the violet phone drops and squashes, Pip (in a bandit mask)
 * pops out and a money bag is tossed after him; "HEIST" slams on the VO word with a burst,
 * coins spray, a "MODE" chip. From f78 a green circle grows out of the label to fill the frame.
 * ========================================================================================= */
const PH_W = 460;
const PH_H = 820;
const PH_Y = 540;
const SLAM = 54;
const LABEL = { x: 960, y: 690 };

export const ShotHPhone: React.FC = () => {
  const f = useCurrentFrame();
  const dropY = kf(f, [0, 13], [-700, PH_Y], Easing.in(Easing.quad));
  const [sqx, sqy] = squash(f, 13, 0.2);
  const [sqx2, sqy2] = squash(f, SLAM, 0.12); // the slam jolts the phone too
  const wobble = f < 13 ? -8 : Math.sin((f - 13) / 3) * 6 * Math.exp(-(f - 13) / 10);
  const shake = f >= SLAM && f < SLAM + 14 ? (SLAM + 14 - f) * 2.6 : 0;
  // Pip bursts out of the screen and lands up-right, then the bag is tossed out after him
  const out = pop(f, 16, 30, 10);
  const pipX = lerp(960, 1360, out);
  const pipY = lerp(560, 330, out) - Math.sin(Math.min(1, out) * Math.PI) * 120;
  const pipS = Math.max(0, out);
  const cheer = f >= SLAM ? Math.sin((f - SLAM) / 2.2) * 10 * Math.exp(-(f - SLAM) / 20) : 0;
  const bagT = kf(f, [24, 38], [0, 1], Easing.out(Easing.quad));
  const bagX = lerp(1060, 1580, bagT);
  const bagY = lerp(640, 500, bagT) - Math.sin(bagT * Math.PI) * 120;
  const [bsx, bsy] = squash(f, 38, 0.3);
  const bagHop = f >= SLAM ? -Math.abs(Math.sin(((f - SLAM) / 10) * Math.PI)) * 40 * Math.exp(-(f - SLAM) / 14) : 0;
  const rings = kf(f, [14, 50], [0, 1], Easing.out(Easing.quad));
  const slam = pop(f, SLAM, 30, 8);
  const mode = pop(f, SLAM + 7, 30, 9);
  const alarm = f >= SLAM ? 0.55 + 0.25 * Math.sin((f - SLAM) / 2) : 0;
  const grow = kf(f, [78, 89], [0, 1], Easing.in(Easing.cubic));

  // phone screen: the night park with a vault and the crew's pins (it turns into an alarm on HEIST)
  const SW = PH_W * 0.88;
  const SH = PH_H - PH_W * 0.12;
  const screen = (
    <g>
      <g transform={`translate(${SW / 2} ${SH / 2}) scale(0.42) translate(-1230 -760)`}>
        <ParkMap frame={f} night={1} hideCoins={ALL_COINS} showVaults={false} />
        <VaultIcon x={1180} y={600} s={1.4} />
        <BankIcon x={1400} y={340} s={1.3} />
        <Pin x={pathAt(0.3).x} y={pathAt(0.3).y} name="Mia" color={P.gold} s={1.2} tag={false} />
        <Pin x={pathAt(0.25).x} y={pathAt(0.25).y + 30} name="Ben" color={P.mint} s={1.2} tag={false} />
      </g>
      <rect x={0} y={0} width={SW} height={SH} fill={H.alarm} opacity={alarm} />
    </g>
  );

  return (
    <Stage bg={H.dusk}>
      <g transform={`translate(${shake ? (rnd(f * 3.1) - 0.5) * shake : 0} ${shake ? (rnd(f * 7.7) - 0.5) * shake : 0})`}>
        {/* dusk sunburst + twinkling stars */}
        <g transform={`translate(960 540) rotate(${f * 0.4})`}>
          {Array.from({ length: 16 }, (_, i) => (
            <path key={i} d="M 0 0 L -90 -1400 L 90 -1400 Z" fill="#3A2878" transform={`rotate(${i * 22.5})`} />
          ))}
        </g>
        {Array.from({ length: 18 }, (_, i) => (
          <Sparkle key={i} x={rnd(i + 11) * 1920} y={rnd(i + 31) * 1080} s={0.35 + 0.45 * Math.max(0, Math.sin(f / 7 + i * 1.7))} color={i % 4 === 0 ? P.gold : '#E9D5FF'} />
        ))}
        <Rings x={960} y={PH_Y} t={rings} max={900} color="#C4B5FD" width={22} />
        <Rings x={LABEL.x} y={LABEL.y} t={kf(f, [SLAM, SLAM + 30], [0, 1], Easing.out(Easing.quad))} max={1100} color={P.crimson} width={30} />
        {/* the phone */}
        <g transform={`translate(960 ${dropY}) rotate(${wobble}) scale(${sqx * sqx2} ${sqy * sqy2})`}>
          <PhoneProp w={PH_W} h={PH_H} frame={P.violet} side={P.violetDeep} clipId="hph1">
            {screen}
          </PhoneProp>
        </g>
        {/* coins spray out of the phone on the slam */}
        {Array.from({ length: 8 }, (_, i) => {
          const t = kf(f, [SLAM, SLAM + 22], [0, 1], Easing.out(Easing.quad));
          if (t <= 0 || f > SLAM + 26) return null;
          const a = -Math.PI / 2 + (i - 3.5) * 0.42;
          const d = 520 + rnd(i + 5) * 260;
          return <Coin key={i} x={960 + Math.cos(a) * d * t} y={PH_Y + Math.sin(a) * d * t + t * t * 380} r={34} kind={i % 3 ? 'gold' : 'silver'} spin={f / 3 + i} />;
        })}
        {/* the money bag, tossed out after Pip */}
        {f >= 24 && (
          <g transform={`translate(${bagX} ${bagY + bagHop}) scale(${bsx} ${bsy})`}>
            <MoneyBag x={0} y={0} s={0.78} rot={lerp(-40, 0, bagT) + (f >= SLAM ? cheer * 0.6 : 0)} glow={f >= SLAM ? 0.6 + 0.4 * Math.sin(f / 4) : 0} />
          </g>
        )}
        {/* Pip in a bandit mask */}
        {pipS > 0.01 && (
          <g transform={`translate(${pipX} ${pipY}) rotate(${Math.sin(f / 2.5) * 6 * pipS + cheer}) scale(${pipS})`}>
            <g transform="translate(-140 -140)">
              <Pip mood="cheer" size={280} />
              <g transform={`scale(${280 / 120})`}>
                <PipMask />
              </g>
            </g>
          </g>
        )}
        {/* HEIST slams in */}
        {f >= SLAM && (
          <g>
            <Burst x={LABEL.x} y={LABEL.y} r={420 * slam} color={P.gold} rot={f * 1.5} points={14} />
            <Burst x={LABEL.x} y={LABEL.y} r={320 * slam} color="#fff" rot={-f * 2} points={14} />
            <Label x={LABEL.x} y={LABEL.y} text="HEIST" size={170} fill={P.crimson} edge={P.crimsonDeep} color="#fff" rot={-6} s={lerp(2.8, 1, Math.min(1, slam)) * (slam > 1 ? slam : 1)} />
            <Label x={LABEL.x + 230} y={LABEL.y + 150} text="MODE" size={54} fill="#fff" edge="#C4B5FD" color={H.dusk} rot={5} s={mode} />
          </g>
        )}
        {f > 13 && f < 40 && [0, 1, 2, 3].map((i) => <Sparkle key={i} x={960 + (i - 1.5) * 260} y={PH_Y + (i % 2 ? -400 : 420)} s={kf(f, [13, 22, 40], [0, 1.4, 0])} color="#fff" />)}
      </g>
      {/* hand-off: the Runners' green grows out of the label and fills the frame by f89 */}
      {grow > 0 && (
        <g>
          <circle cx={LABEL.x} cy={LABEL.y} r={grow * 1300 + 40} fill="#fff" />
          <circle cx={LABEL.x} cy={LABEL.y} r={grow * 1300} fill={H.runners} />
        </g>
      )}
      {f >= 89 && <rect x={0} y={0} width={1920} height={1080} fill={H.runners} />}
    </Stage>
  );
};

/* =========================================================================================
 * Shot H2 (105 f): the green resolves into the left half of a diagonal split (Runners), the
 * crimson half slides in (Hunters). The masked crew drops in one by one, then cheers "team up";
 * the two Hunters slide in with sly grins on "Hunters", lean in on "hunt them down", VS slams.
 * Ends on a white flash (f95–104).
 * ========================================================================================= */
const FLOOR = 930;
const CREW: { look: keyof typeof LOOKS; x: number; land: number; pose: Pose }[] = [
  { look: 'miaHeist', x: 250, land: 10, pose: { armL: 160, armR: -20, mouth: 'grin', brows: 'up' } },
  { look: 'benHeist', x: 480, land: 17, pose: { armL: 80, armR: 20, mouth: 'grin', brows: 'flat' } },
  { look: 'chiHeist', x: 710, land: 24, pose: { armL: 150, armR: 150, mouth: 'open', brows: 'up' } },
];
const HUNTERS: { look: keyof typeof LOOKS; x: number; at: number }[] = [
  { look: 'hunter', x: 1270, at: 40 },
  { look: 'hunter2', x: 1560, at: 45 },
];
const VS_AT = 75;

export const ShotHCrew: React.FC = () => {
  const f = useCurrentFrame();
  const split = kf(f, [0, 14], [1, 0], Easing.out(Easing.back(1.3))); // crimson half slides in from the right
  const edge = 960 + split * 1300;
  const hop = f >= 30 && f < 44 ? Math.sin(((f - 30) / 14) * Math.PI) : 0; // "team up" jump
  const hunt = kf(f, [58, 66], [0, 1], Easing.out(Easing.back(2))); // "hunt them down" lean-in
  const vs = pop(f, VS_AT, 30, 8);
  const shake = f >= VS_AT && f < VS_AT + 12 ? (VS_AT + 12 - f) * 2.4 : 0;
  const worried = f >= 52;
  const flash = kf(f, [95, 104], [0, 1]);

  return (
    <Stage bg={H.runners}>
      <g transform={`translate(${shake ? (rnd(f * 3.1) - 0.5) * shake : 0} ${shake ? (rnd(f * 7.7) - 0.5) * shake : 0})`}>
        {/* Runners side: soft rays and a spotlight */}
        <g transform={`translate(480 640) rotate(${f * 0.3})`} opacity={0.5}>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M 0 0 L -80 -1200 L 80 -1200 Z" fill="#7ED957" transform={`rotate(${i * 30})`} />
          ))}
        </g>
        <ellipse cx={480} cy={FLOOR} rx={420} ry={60} fill={H.runnersDeep} />
        {/* Hunters side: the crimson half with a diagonal edge, slides in from the right */}
        <g>
          <path d={`M ${edge + 130} -40 L 2100 -40 L 2100 1120 L ${edge - 130} 1120 Z`} fill={H.hunters} />
          <clipPath id="hunterHalf">
            <path d={`M ${edge + 130} -40 L 2100 -40 L 2100 1120 L ${edge - 130} 1120 Z`} />
          </clipPath>
          <g clipPath="url(#hunterHalf)">
            <g transform={`translate(1420 640) rotate(${-f * 0.3})`} opacity={0.45}>
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d="M 0 0 L -80 -1200 L 80 -1200 Z" fill="#FB7185" transform={`rotate(${i * 30})`} />
              ))}
            </g>
            <ellipse cx={1420} cy={FLOOR} rx={380} ry={60} fill={H.huntersDeep} />
          </g>
          {/* white seam along the diagonal */}
          <path d={`M ${edge + 130} -40 L ${edge - 130} 1120`} stroke="#fff" strokeWidth={18} />
        </g>

        {/* the Runner crew drops in, one by one */}
        {CREW.map((c, i) => {
          const fall = kf(f, [c.land - 9, c.land], [0, 1], Easing.in(Easing.quad));
          if (f < c.land - 9) return null;
          const y = lerp(-200, FLOOR, fall);
          const [sx, sy] = squash(f, c.land, 0.28);
          const air = f < c.land;
          const idle = Math.sin((f + i * 9) / 6) * 4;
          const base: Pose = air
            ? { armL: 150, armR: 130, legL: 30, legR: -20, mouth: 'open', eyes: 'wide', brows: 'up' }
            : hop > 0
              ? { armL: 170, armR: 160, legL: 20 * hop, legR: -20 * hop, mouth: 'open', brows: 'up', eyes: 'closed' }
              : worried
                ? { armL: 40, armR: -10, mouth: 'o', eyes: 'wide', brows: 'worried', look: [1, 0], lean: -4 }
                : { ...c.pose, bob: idle };
          return <Character key={c.look} look={LOOKS[c.look]} pose={{ ...base, squash: [sx, sy] }} x={c.x} y={y - hop * 70 * (1 - i * 0.12)} scale={1.2} />;
        })}

        {/* the Hunters slide in with sly grins */}
        {HUNTERS.map((h, i) => {
          const t = kf(f, [h.at, h.at + 10], [0, 1], Easing.out(Easing.back(1.6)));
          if (t <= 0) return null;
          const rub = Math.sin(f / 2.2 + i) * 12;
          return (
            <Character
              key={h.look}
              look={LOOKS[h.look]}
              pose={{
                armL: 60 + rub + hunt * 30,
                armR: 50 - rub,
                legL: hunt * 18,
                legR: -hunt * 10,
                lean: 4 + hunt * 14,
                mouth: hunt > 0.5 ? 'grin' : 'sly',
                eyes: 'sly',
                brows: 'down',
                look: [1, 0.2],
                bob: hunt * 16,
                headTilt: hunt * 6,
              }}
              x={h.x + (1 - t) * 800}
              y={FLOOR}
              scale={1.2}
              flip
            />
          );
        })}

        {/* team labels */}
        {f >= 12 && <Label x={480} y={200} text="RUNNERS" size={82} fill="#fff" edge={H.runnersDeep} color={H.runnersDeep} rot={-4} s={pop(f, 12, 30, 9)} />}
        {f >= 46 && <Label x={1430} y={200} text="HUNTERS" size={82} fill="#fff" edge={H.huntersDeep} color={H.huntersDeep} rot={4} s={pop(f, 46, 30, 9)} />}

        {/* VS slams on the seam */}
        {f >= VS_AT && (
          <g>
            <Burst x={960} y={500} r={210 * vs} color={P.gold} rot={f * 2} points={12} />
            <Burst x={960} y={500} r={150 * vs} color="#fff" rot={-f * 3} points={12} />
            <g transform={`translate(960 500) rotate(-8) scale(${lerp(2.4, 1, Math.min(1, vs)) * (vs > 1 ? vs : 1)})`}>
              <text x={0} y={52} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={150} fill={H.dusk} stroke="#fff" strokeWidth={14} paintOrder="stroke">
                VS
              </text>
            </g>
            <Confetti x={960} y={500} t={kf(f, [VS_AT, VS_AT + 28], [0, 1], Easing.out(Easing.quad))} n={30} spread={700} seed={7} />
          </g>
        )}
      </g>
      <rect x={0} y={0} width={1920} height={1080} fill={H.runners} opacity={kf(f, [0, 3], [1, 0])} />
      {/* hand-off: white flash */}
      <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={flash} />
    </Stage>
  );
};

/* =========================================================================================
 * Shot H3 (105 f): out of the white onto the night map. Three numbered vaults, the bank and the
 * reboot pad pop in on "Find a vault", each gets an eye-slash badge (hidden from the Hunters),
 * the crew's pins walk the path while a dashed route draws to vault 1. On "crack it!" vault 1
 * shakes and the camera pushes into it until the frame is solid mint (f96–104).
 * ========================================================================================= */
const V1 = { x: 1180, y: 600 };
const OBJECTIVES: { kind: 'vault' | 'bank' | 'reboot'; x: number; y: number; at: number; n?: number }[] = [
  { kind: 'vault', x: V1.x, y: V1.y, at: 18, n: 1 },
  { kind: 'vault', x: 2150, y: 1150, at: 22, n: 2 },
  { kind: 'vault', x: 2900, y: 700, at: 26, n: 3 },
  { kind: 'bank', x: 1400, y: 330, at: 32 },
  { kind: 'reboot', x: 1960, y: 1500, at: 36 },
];
const START_CAM = { x: 1640, y: 880, s: 0.6 };

/** The planned route: along the main path to the junction, then up the branch to vault 1. */
function route(u0: number) {
  const pts: { x: number; y: number }[] = [];
  for (let u = u0; u <= 0.375; u += 0.012) pts.push(pathAt(u));
  pts.push({ x: 1250, y: 900 }, { x: 1205, y: 760 }, { x: V1.x, y: V1.y + 70 });
  return pts;
}

export const ShotHPlan: React.FC = () => {
  const f = useCurrentFrame();
  const drift = kf(f, [0, 54], [0, 1], Easing.out(Easing.quad));
  const aim = kf(f, [50, 80], [0, 1], Easing.inOut(Easing.cubic));
  const push = kf(f, [54, 104], [0, 1], Easing.in(Easing.exp));
  const baseX = lerp(START_CAM.x, 1520, drift);
  const baseY = lerp(START_CAM.y, 860, drift);
  const camX = lerp(baseX, V1.x, aim);
  const camY = lerp(baseY, V1.y, aim);
  const camS = lerp(START_CAM.s, 0.68, drift) * (1 - push) + 34 * push;
  const crack = f >= 47 && f < 62 ? Math.sin((f - 47) * 1.6) * 7 * (1 - (f - 47) / 15) : 0;
  const hud = pop(f, 4, 30, 14);
  const walkU = kf(f, [0, 80], [0.08, 0.3], Easing.inOut(Easing.sin));
  const path = route(walkU);
  const drawn = Math.round(kf(f, [30, 56], [0, path.length], Easing.inOut(Easing.cubic)));
  const routePts = path.slice(0, Math.max(0, drawn)).map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <Stage bg={P.nightGrass}>
      <Cam x={camX} y={camY} s={camS} r={kf(f, [0, 54], [-2, 0])}>
        <ParkMap frame={f} night={1} hideCoins={ALL_COINS} showVaults={false} />
        {/* the planned route to vault 1 */}
        {drawn > 1 && <polyline points={routePts} fill="none" stroke="#fff" strokeWidth={16} strokeDasharray="2 34" strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />}
        {/* objectives: hidden from the Hunters */}
        {OBJECTIVES.map((o, i) => {
          const s = pop(f, o.at, 30, 9);
          const eye = pop(f, 38 + i * 3, 30, 9);
          const isV1 = o.n === 1;
          return (
            <g key={i}>
              {isV1 && f >= 47 && <Rings x={o.x} y={o.y} t={kf(f, [47, 75], [0, 1], Easing.out(Easing.quad))} max={420} color={P.mint} width={22} />}
              <g transform={`translate(${o.x} ${o.y}) rotate(${isV1 ? crack : 0}) scale(${isV1 && f >= 47 ? 1 + 0.08 * Math.max(0, Math.sin((f - 47) / 2)) : 1})`}>
                {o.kind === 'vault' && <VaultIcon x={0} y={0} s={1.5 * s} />}
                {o.kind === 'bank' && <BankIcon x={0} y={0} s={1.4 * s} />}
                {o.kind === 'reboot' && <RebootPad x={0} y={0} r={110 * Math.max(0, s)} t={f} tilt={1} />}
                {o.n && s > 0.05 && (
                  <g transform={`translate(-66 -68) scale(${s})`}>
                    <circle r={32} fill="#fff" />
                    <text y={14} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={40} fill={H.dusk}>
                      {o.n}
                    </text>
                  </g>
                )}
              </g>
              {f >= 38 + i * 3 && <EyeSlash x={o.x + 92} y={o.y - 86} s={0.85 * eye} />}
            </g>
          );
        })}
        {/* the crew's pins walking the path */}
        {[
          { name: 'Mia', color: P.gold, du: 0 },
          { name: 'Ben', color: P.mint, du: -0.03 },
          { name: 'Chi', color: P.violet, du: -0.06 },
        ].map((c, i) => {
          const p = pathAt(Math.max(0.01, walkU + c.du));
          const step = Math.abs(Math.sin(f / 3 + i)) * 10;
          return <Pin key={c.name} x={p.x} y={p.y - step} name={c.name} color={c.color} s={1.15 * pop(f, 6 + i * 3, 30, 10)} />;
        })}
      </Cam>
      {/* light HUD, the app's current look */}
      <g transform={`translate(0 ${(1 - hud) * -170})`} opacity={1 - kf(f, [70, 90], [0, 1])}>
        <HudBar
          tone="light"
          s={1.15}
          x={960}
          y={96}
          items={[
            { label: 'TIME', value: '4:12' },
            { label: 'CRACKED', value: '0/3', color: P.mint },
            { label: 'PING', value: '0:18', color: P.violet },
          ]}
        />
      </g>
      <g opacity={1 - kf(f, [62, 76], [0, 1])}>
        {f >= 46 && <Label x={960} y={980} text="HIDDEN FROM HUNTERS" size={52} fill="#fff" edge="#C4B5FD" color={H.dusk} rot={-2} s={pop(f, 44, 30, 10)} />}
      </g>
      <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={kf(f, [0, 8], [1, 0])} />
      {/* hand-off: solid mint */}
      <rect x={0} y={0} width={1920} height={1080} fill={P.mint} opacity={kf(f, [96, 104], [0, 1])} />
    </Stage>
  );
};

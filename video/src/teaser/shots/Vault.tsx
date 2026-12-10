import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { fontFamily } from '../../theme';
import { Character, LOOKS } from '../art/Character';
import { ParkMap, pathAt } from '../art/ParkMap';
import { Coin, Confetti, Crown, Heart, HudBar, Label, PopText, Rings, VaultDoor } from '../art/Props';
import { glide, kf, lerp, P, pop } from '../lib';
import { Cam, Stage } from './stage';

/* =========================================================================================
 * Shot 3 (90 f): the gold coin that filled the frame shrinks into a round Vault door.
 * The Runner dives in, the wheel spins shut, "BANKED" slams down, confetti.
 * Ends by pushing into the mint door so the next shot can open on a mint Vault icon.
 * ========================================================================================= */
export const ShotVault: React.FC = () => {
  const f = useCurrentFrame();
  const m = kf(f, [0, 18], [0, 1], Easing.out(Easing.cubic)); // coin → door morph
  const doorR = lerp(1156, 330, m);
  const dive = kf(f, [14, 40], [0, 1], Easing.inOut(Easing.quad));
  const runnerX = lerp(-260, 960, dive);
  const runnerY = lerp(900, 640, dive) - Math.sin(dive * Math.PI) * 300;
  const runnerS = lerp(1.25, 0.05, Easing.in(Easing.quad)(dive));
  const turn = kf(f, [40, 60], [0, 270], Easing.out(Easing.back(1.4)));
  const stamp = pop(f, 54, 30, 9);
  const shake = f >= 54 && f < 66 ? (66 - f) * 2.2 : 0;
  const pushIn = kf(f, [78, 90], [0, 1], Easing.in(Easing.cubic));
  const camS = lerp(1, 7, pushIn);
  return (
    <Stage bg="#A7F3D0">
      <Cam x={960} y={540} s={camS} shake={shake} frame={f}>
        {/* wall + floor */}
        <rect x={-2000} y={-2000} width={6000} height={6000} fill="#A7F3D0" />
        <rect x={-2000} y={880} width={6000} height={3000} fill="#6EE7B7" />
        {/* light rays */}
        <g transform="translate(960 540)" opacity={0.35 * m}>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M 0 0 L -70 -1300 L 70 -1300 Z" fill="#fff" transform={`rotate(${i * 30 + f * 0.6})`} />
          ))}
        </g>
        <g transform="translate(960 540)">
          <circle r={doorR + 46} fill={P.mintDeep} opacity={m} />
          <g opacity={m}>
            <VaultDoor r={doorR} turn={turn} />
          </g>
          {/* the gold coin from the previous shot, fading into the door */}
          <g opacity={1 - m}>
            <Coin x={0} y={0} r={doorR} kind="gold" />
          </g>
        </g>
        {/* the Runner dives into the door */}
        {dive < 1 && f >= 14 && (
          <Character
            look={LOOKS.runner}
            pose={{ armL: 160, armR: 140, legL: -30, legR: 20, lean: lerp(0, 50, dive), mouth: 'grin', eyes: 'wide', brows: 'up' }}
            x={runnerX}
            y={runnerY + 150 * runnerS}
            scale={runnerS}
          />
        )}
        <Confetti x={960} y={540} t={kf(f, [54, 90], [0, 1], Easing.out(Easing.quad))} n={40} spread={900} seed={3} />
        {f >= 54 && <Label x={960} y={540} text="BANKED" size={110} fill="#fff" edge={P.mintDeep} color={P.mintDeep} rot={-6} s={lerp(2.6, 1, Math.min(1, stamp))} />}
        {f >= 58 && <PopText x={960} y={360} text="+35" size={90} color={P.gold} s={pop(f, 58, 30, 10)} />}
      </Cam>
      {/* fill with the Vault's mint as we push in; the next shot opens on the same mint */}
      <rect x={0} y={0} width={1920} height={1080} fill={P.mint} opacity={kf(f, [80, 89], [0, 1])} />
      <g transform={`translate(0 ${(1 - glide(f, 56, 14)) * -180})`} opacity={1 - pushIn}>
        <HudBar s={1.2} x={960} y={100} items={[{ label: 'TIME', value: '3:58' }, { label: 'BANKED', value: f >= 56 ? '35' : '0', color: '#34D399' }, { label: 'PING', value: '0:09', color: P.gold }]} />
      </g>
    </Stage>
  );
};

/* =========================================================================================
 * Shot 4 (90 f): pull out of a Vault icon into the park at night. The Hunter's red circle
 * sweeps closer like a searchlight; the Runner hides by a tree; her heartbeat kicks in.
 * ========================================================================================= */
const VAULT = { x: 1180, y: 600 };
const HIDE = pathAt(0.4);
export const NIGHT_CAM = { x: (VAULT.x + HIDE.x) / 2 + 200, y: (VAULT.y + HIDE.y) / 2 + 40, s: 0.95 };

export const ShotNight: React.FC = () => {
  const f = useCurrentFrame();
  const out = kf(f, [0, 26], [0, 1], Easing.out(Easing.exp));
  const camX = lerp(VAULT.x, NIGHT_CAM.x, out);
  const camY = lerp(VAULT.y, NIGHT_CAM.y, out);
  const camS = lerp(12, NIGHT_CAM.s, out);
  const cx = kf(f, [20, 88], [HIDE.x + 900, HIDE.x + 230], Easing.inOut(Easing.sin));
  const cy = kf(f, [20, 88], [HIDE.y - 520, HIDE.y - 60], Easing.inOut(Easing.sin));
  const near = kf(f, [40, 60], [0, 1]);
  const beat = Math.pow(Math.max(0, Math.sin((f / 30) * Math.PI * 2 * 1.6)), 6); // ~96 bpm thump
  return (
    <Stage bg={P.nightGrass}>
      <Cam x={camX} y={camY} s={camS}>
        <ParkMap frame={f} night={1} hideCoins={[0, 1, 2]} />
        {/* the Hunter's red circle: somewhere inside it is the Hunter */}
        <circle cx={cx} cy={cy} r={300} fill={P.crimson} opacity={0.2 + 0.06 * Math.sin(f / 4)} />
        <circle cx={cx} cy={cy} r={300} fill="none" stroke={P.crimson} strokeWidth={10} strokeDasharray="30 22" transform={`rotate(${f * 1.5} ${cx} ${cy})`} />
        <Character
          look={LOOKS.runner}
          pose={{ armL: 30, armR: -10, mouth: near > 0.5 ? 'o' : 'flat', eyes: near > 0.5 ? 'wide' : 'open', brows: 'worried', look: [1, -0.2] }}
          x={HIDE.x - 40}
          y={HIDE.y + 10}
          scale={0.62}
          flip
        />
        {near > 0 && <Heart x={HIDE.x - 40} y={HIDE.y - 260} s={0.9 * near * (1 + beat * 0.35)} />}
      </Cam>
      {/* heartbeat vignette */}
      <defs>
        <radialGradient id="vig" cx="50%" cy="50%" r="70%">
          <stop offset="55%" stopColor={P.crimson} stopOpacity={0} />
          <stop offset="100%" stopColor={P.crimson} stopOpacity={0.85} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={1920} height={1080} fill="url(#vig)" opacity={near * (0.35 + beat * 0.65)} />
      <rect x={0} y={0} width={1920} height={1080} fill={P.mint} opacity={kf(f, [0, 10], [1, 0])} />
      <g opacity={out}>
        <HudBar s={1.2} x={960} y={100} items={[{ label: 'TIME', value: '2:56' }, { label: 'BANKED', value: '35', color: '#34D399' }, { label: 'PING', value: f > 60 ? '0:01' : '0:03', color: P.gold }]} />
      </g>
    </Stage>
  );
};

/* =========================================================================================
 * Shot 5 (75 f): PING. Violet rings blast out, every Runner's pin lights up with a name,
 * the leader gets a crown, then the camera whip-pans right (motion blur) to the Hunter.
 * ========================================================================================= */
const PINS = [
  { name: 'Mia', x: HIDE.x - 40, y: HIDE.y - 20, color: P.gold },
  { name: 'Ben', x: HIDE.x + 520, y: HIDE.y - 340, color: P.mint, leader: true },
  { name: 'Chi', x: HIDE.x - 560, y: HIDE.y + 300, color: P.violet },
  { name: 'Dev', x: HIDE.x + 420, y: HIDE.y + 330, color: P.sky },
];
export const ShotPing: React.FC = () => {
  const f = useCurrentFrame();
  const whip = kf(f, [50, 75], [0, 1], Easing.in(Easing.cubic));
  const camX = NIGHT_CAM.x + whip * 2600;
  const blur = whip * 70;
  return (
    <Stage bg={P.nightGrass} blurX={blur} blurId="mb5">
      <Cam x={camX} y={NIGHT_CAM.y} s={NIGHT_CAM.s}>
        <ParkMap frame={f + 90} night={1} hideCoins={[0, 1, 2]} />
        <Rings x={HIDE.x + 100} y={HIDE.y - 40} t={kf(f, [0, 40], [0, 1], Easing.out(Easing.quad))} max={1500} color={P.violet} width={36} n={3} />
        {PINS.map((p, i) => {
          const s = pop(f, 6 + i * 3, 30, 9);
          return (
            <g key={p.name} transform={`translate(${p.x} ${p.y}) scale(${s})`}>
              <circle r={80} fill={p.color} opacity={0.25 * (1 + Math.sin(f / 5 + i))} />
              <circle r={50} fill="#fff" />
              <circle r={40} fill={p.color} />
              <text y={16} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={44} fill="#fff">
                {p.name[0]}
              </text>
              <rect x={-62} y={66} width={124} height={50} rx={25} fill="rgba(15,23,42,0.85)" />
              <text y={102} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={30} fill="#fff">
                {p.name}
              </text>
              {p.leader && <Crown x={0} y={-82} s={1.3 * pop(f, 22, 30, 8)} />}
            </g>
          );
        })}
      </Cam>
      <rect x={0} y={0} width={1920} height={1080} fill={P.violet} opacity={kf(f, [0, 3, 14], [0.55, 0.45, 0])} />
      <g opacity={1 - whip}>
        <HudBar s={1.2} x={960} y={100} items={[{ label: 'TIME', value: '2:54' }, { label: 'BANKED', value: '35', color: '#34D399' }, { label: 'PING', value: '0:00', color: '#C4B5FD' }]} />
        <Label x={960} y={230} text="PING!" size={70} fill={P.violet} edge={P.violetDeep} color="#fff" s={pop(f, 2, 30, 8)} rot={-4} />
      </g>
    </Stage>
  );
};

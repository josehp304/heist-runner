import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { Character, LOOKS } from '../../teaser/art/Character';
import { ParkMap } from '../../teaser/art/ParkMap';
import { Burst, Coin, HudBar, Label, PopText, Rings, Sparkle, VaultDoor } from '../../teaser/art/Props';
import { glide, kf, lerp, P, pop, rnd, squash } from '../../teaser/lib';
import { Cam, Stage } from '../../teaser/shots/stage';
import { fontFamily } from '../../theme';
import { AlarmPhone, H, MoneyBag, Pin, ProgressRing, Siren } from '../props';

/* ---------------- helpers ---------------- */

const DEG = Math.PI / 180;

/** World position of a Character's shoulder (side 1 = front arm, -1 = back arm) for a given lean/bob. */
function shoulder(cx: number, cy: number, s: number, lean: number, bob: number, side: 1 | -1) {
  const rx = 40 * side;
  const ry = -182 + bob + 100; // relative to the lean pivot (0, -100)
  const t = lean * DEG;
  const x = rx * Math.cos(t) - ry * Math.sin(t);
  const y = rx * Math.sin(t) + ry * Math.cos(t);
  return { x: cx + s * x, y: cy + s * (y - 100) };
}

/** Arm angle (Character pose units) that points the arm from the shoulder at a target. */
function aim(sh: { x: number; y: number }, tx: number, ty: number, lean: number) {
  return Math.atan2(tx - sh.x, ty - sh.y) / DEG + lean;
}

const ease = Easing.inOut(Easing.cubic);

/** A little sweat drop flying off a head. */
const Sweat: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) =>
  t <= 0 || t >= 1 ? null : (
    <path
      d="M 0 -22 Q 14 0 0 10 Q -14 0 0 -22 Z"
      fill="#7DD3FC"
      stroke="#fff"
      strokeWidth={3}
      transform={`translate(${x - 90 * t} ${y - 80 * t + 140 * t * t}) rotate(${-30 - 40 * t}) scale(${1.6 * (1 - t * 0.4)})`}
      opacity={1 - t * t}
    />
  );

/* =========================================================================================
 * Shot 4 (105 f): close-up on a big mint Vault door in a dark vault room. Masked Mia turns the
 * wheel, a purple progress ring fills. At f=24 the ALARM goes off (siren, red strobe, shake) and
 * the Hunters' phone slides in with a Hunter grinning at it. The ring completes, the door swings
 * open, gold light pours out and the camera pushes into it until the frame is solid gold.
 * ========================================================================================= */
const DOOR = { x: 960, y: 540, r: 330 };
const MIA4 = { x: 560, y: 1010, s: 1.9 };
const ALARM = 24;
const DONE = 82;

/** Ratchet phase: how many wheel cycles Mia has done at frame f (slow before the alarm, frantic after). */
function crackPhase(f: number) {
  const a = Math.min(f, ALARM) / 11;
  const b = f > 40 ? (Math.min(f, DONE) - 40) / 6.5 : 0;
  return a + b;
}

export const ShotHCrack: React.FC = () => {
  const f = useCurrentFrame();

  /* camera: out of the mint (the previous shot pushed into a mint vault), pull back on the alarm, push into the gold */
  const intro = kf(f, [0, 22], [0, 1], Easing.out(Easing.exp));
  const back = kf(f, [ALARM, ALARM + 16], [0, 1], Easing.out(Easing.cubic));
  const push = kf(f, [90, 104], [0, 1], Easing.in(Easing.cubic));
  const camS0 = lerp(lerp(2.1, 1, intro), 0.86, back);
  const camS = camS0 * Math.pow(6, push);
  const camX = lerp(960, DOOR.x, push);
  const camY = lerp(lerp(540, 505, back), DOOR.y + 30, push);
  const shake = f >= ALARM && f < ALARM + 14 ? (ALARM + 14 - f) * 2.6 : f >= DONE && f < DONE + 8 ? (DONE + 8 - f) * 1.6 : 0;

  /* the wheel: a ratchet, the hand drags one spoke ~50° then goes back for the next */
  const ph = crackPhase(f);
  const cyc = Math.floor(ph);
  const fr = ph - cyc;
  const drag = Easing.inOut(Easing.quad)(Math.min(1, fr / 0.62));
  const ret = fr > 0.62 ? Easing.inOut(Easing.quad)((fr - 0.62) / 0.38) : 0;
  const finalSpin = kf(f, [DONE, DONE + 10], [0, 1], Easing.out(Easing.back(2)));
  const turn = -60 * (cyc + drag) - 40 * finalSpin;
  const gripA = 170 - 50 * drag + 50 * ret; // degrees on the wheel
  const gripR = 140;
  const grip = { x: DOOR.x + Math.cos(gripA * DEG) * gripR, y: DOOR.y + Math.sin(gripA * DEG) * gripR };
  const progress = kf(f, [12, DONE], [0, 1], Easing.inOut(Easing.sin));

  /* the door swings open on its right hinge */
  const swing = kf(f, [DONE + 2, DONE + 5, 96], [0, -0.04, 1], Easing.inOut(Easing.cubic));
  const sx = 1 - 0.9 * Math.max(0, swing);
  const bump = swing < 0 ? 1 - swing : 1; // little "clunk" outwards before it swings
  const light = kf(f, [DONE + 4, 96], [0, 1], Easing.out(Easing.quad));

  /* Mia's pose */
  const startle = f >= ALARM && f < 40;
  const hop = startle ? -70 * Math.sin(Math.min(1, (f - ALARM) / 12) * Math.PI) : 0;
  const cheer = f >= DONE + 2;
  const lean = startle ? 2 : cheer ? 4 : 18;
  const bob = hop + (f >= 40 && f < DONE ? Math.sin(f * 1.6) * 3 : 0);
  const shF = shoulder(MIA4.x, MIA4.y, MIA4.s, lean, bob, 1);
  const shB = shoulder(MIA4.x, MIA4.y, MIA4.s, lean, bob, -1);
  const armL = startle ? 160 + Math.sin(f) * 10 : cheer ? 150 + Math.sin(f / 2) * 12 : aim(shF, grip.x, grip.y, lean);
  const armR = startle ? 145 - Math.sin(f) * 10 : cheer ? 30 : aim(shB, DOOR.x - 250, DOOR.y + 40, lean);
  const [qx, qy] = f < 40 ? squash(f, 36, 0.22) : squash(f, DONE + 2, 0.18);
  const miaPose = startle
    ? { mouth: 'open' as const, eyes: 'wide' as const, brows: 'up' as const, look: [0.3, -1] as [number, number], headTilt: -8 }
    : cheer
      ? { mouth: 'grin' as const, eyes: 'wide' as const, brows: 'up' as const, look: [1, -0.1] as [number, number], headTilt: 4 }
      : f >= 40
        ? { mouth: 'grin' as const, eyes: 'wide' as const, brows: 'worried' as const, look: [1, -0.35] as [number, number], headTilt: 0 }
        : { mouth: 'flat' as const, eyes: 'open' as const, brows: 'down' as const, look: [1, -0.4] as [number, number], headTilt: 3 };

  /* alarm: strobe on the beat (every 7.5 f) */
  const on = f >= ALARM ? 1 - push : 0;
  const strobe = f >= ALARM ? Math.pow(Math.max(0, Math.cos(((f - ALARM) / 7.5) * Math.PI * 2)), 4) : 0;
  const hit = kf(f, [ALARM, ALARM + 2, ALARM + 12], [0, 0.6, 0], Easing.out(Easing.quad));
  const sirenS = pop(f, ALARM, 30, 8);
  const stamp = pop(f, ALARM + 1, 30, 9);
  const settle = kf(f, [ALARM + 14, ALARM + 26], [0, 1], ease);
  const phoneIn = glide(f, ALARM + 6, 14);
  const peek = pop(f, ALARM + 18, 30, 10);
  const away = kf(f, [88, 98], [0, 1], Easing.in(Easing.cubic));

  return (
    <Stage bg={H.dusk}>
      <Cam x={camX} y={camY} s={camS} shake={shake} frame={f}>
        {/* vault-room wall: dusk bricks */}
        <rect x={-3000} y={-3000} width={8000} height={8000} fill={H.dusk} />
        {Array.from({ length: 16 }, (_, row) =>
          Array.from({ length: 14 }, (_, col) => (
            <rect key={`${row}-${col}`} x={-700 + col * 250 + (row % 2) * 125} y={-500 + row * 90} width={232} height={74} rx={18} fill="#34236B" opacity={0.75} />
          )),
        )}
        {/* floor */}
        <rect x={-3000} y={905} width={8000} height={3000} fill={H.duskDeep} />
        <rect x={-3000} y={905} width={8000} height={10} fill="#3B2A78" />
        {/* red siren light washing the wall */}
        <g opacity={on}>
          <Siren x={DOOR.x} y={72} s={1.15 * sirenS} t={f} on={sirenS > 0.3 ? 1 : 0} />
        </g>
        {/* steel frame around the door */}
        <g transform={`translate(${DOOR.x} ${DOOR.y})`}>
          <circle r={DOOR.r + 62} fill="#1E1B4B" opacity={0.5} />
          <circle r={DOOR.r + 48} fill="#475569" />
          <circle r={DOOR.r + 30} fill="#334155" />
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <circle key={i} cx={Math.cos(a) * (DOOR.r + 39)} cy={Math.sin(a) * (DOOR.r + 39)} r={7} fill="#94A3B8" />;
          })}
          {/* the vault inside: gold light, a pile of coins, the bag on top */}
          <defs>
            <radialGradient id="hcHole" cx="50%" cy="55%" r="55%">
              <stop offset="0" stopColor="#FFF6D6" />
              <stop offset="0.45" stopColor="#FFD966" />
              <stop offset="1" stopColor={P.goldDeep} />
            </radialGradient>
            <clipPath id="hcHoleClip">
              <circle r={DOOR.r + 2} />
            </clipPath>
          </defs>
          <circle r={DOOR.r + 2} fill="url(#hcHole)" />
          <g clipPath="url(#hcHoleClip)">
            <ellipse cx={0} cy={DOOR.r * 0.95} rx={DOOR.r * 0.95} ry={DOOR.r * 0.5} fill={P.goldDeep} />
            <ellipse cx={0} cy={DOOR.r * 0.88} rx={DOOR.r * 0.85} ry={DOOR.r * 0.4} fill={P.gold} />
            {Array.from({ length: 9 }, (_, i) => (
              <Coin key={i} x={(rnd(i + 30) - 0.5) * DOOR.r * 1.3} y={DOOR.r * (0.62 + rnd(i + 40) * 0.25)} r={26} spin={rnd(i) * 3} />
            ))}
            <MoneyBag x={0} y={DOOR.r * 0.6} s={0.9} glow={light} />
          </g>
          {/* door: swings on its right hinge */}
          <g transform={`translate(${DOOR.r} 0) scale(${sx * bump} ${bump}) translate(${-DOOR.r} 0)`}>
            {sx < 0.999 && <circle cx={28 * (1 - sx)} cy={0} r={DOOR.r} fill={P.mintDeep} />}
            <VaultDoor r={DOOR.r} turn={turn} />
            <circle r={DOOR.r} fill="#000" opacity={0.35 * (1 - sx)} />
          </g>
          {/* progress ring around the door */}
          <g opacity={kf(f, [8, 14], [0, 1]) * (1 - light)}>
            <ProgressRing x={0} y={0} r={DOOR.r + 92} p={progress} color="#A78BFA" track="rgba(255,255,255,0.12)" width={30} />
            {f >= DONE && <circle r={DOOR.r + 92} fill="none" stroke="#fff" strokeWidth={30 + 40 * kf(f, [DONE, DONE + 8], [0, 1])} opacity={kf(f, [DONE, DONE + 8], [1, 0])} />}
          </g>
        </g>
        {/* gold light pouring out of the open vault */}
        {light > 0 && (
          <g transform={`translate(${DOOR.x} ${DOOR.y})`} opacity={light}>
            {Array.from({ length: 14 }, (_, i) => (
              <path key={i} d="M 0 0 L -80 -1500 L 80 -1500 Z" fill="#FFD966" opacity={0.35} transform={`rotate(${i * (360 / 14) + f * 0.8})`} />
            ))}
            <circle r={DOOR.r * (1 + 0.15 * light)} fill={P.gold} opacity={0.25} />
            <ellipse cx={-40} cy={DOOR.r + 380} rx={700} ry={70} fill={P.gold} opacity={0.3} />
          </g>
        )}
        {/* alarm broadcast: red rings out of the vault on every beat */}
        {f >= ALARM && [0, 15, 30, 45].map((d) => <Rings key={d} x={DOOR.x} y={DOOR.y} t={kf(f, [ALARM + d, ALARM + d + 22], [0, 1], Easing.out(Easing.quad))} max={1100} color={H.alarm} width={26} n={1} />)}
        {/* Mia, masked, cracking the wheel */}
        <Character look={LOOKS.miaHeist} pose={{ armL, armR, legL: startle ? 18 : 6, legR: startle ? -14 : -8, bob, lean, squash: [qx, qy], ...miaPose }} x={MIA4.x} y={MIA4.y} scale={MIA4.s} />
        <Sweat x={MIA4.x - 60} y={MIA4.y - 600} t={kf(f, [48, 62], [0, 1])} />
        <Sweat x={MIA4.x - 40} y={MIA4.y - 620} t={kf(f, [64, 78], [0, 1])} />
        {cheer && [0, 1, 2].map((i) => <Sparkle key={i} x={MIA4.x + 60 + (i - 1) * 150} y={MIA4.y - 760 + (i % 2) * 60} s={kf(f, [DONE + 2 + i * 2, DONE + 8 + i * 2, DONE + 18], [0, 1.5, 0])} color="#FFF3C4" />)}
      </Cam>

      {/* red strobe + vignette */}
      <defs>
        <radialGradient id="hcVig" cx="50%" cy="50%" r="72%">
          <stop offset="50%" stopColor={H.alarm} stopOpacity={0} />
          <stop offset="100%" stopColor={H.alarm} stopOpacity={0.9} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={1920} height={1080} fill="url(#hcVig)" opacity={on * (0.35 + 0.55 * strobe) * (1 - light * 0.7)} />
      <rect x={0} y={0} width={1920} height={1080} fill={H.alarm} opacity={hit + on * strobe * 0.08 * (1 - light)} />

      {/* the Hunters' phone slides in from the right, a Hunter grinning over it */}
      <g transform={`translate(${(1 - phoneIn) * 700 + away * 700} 0)`}>
        <g transform={`translate(0 ${(1 - Math.min(1, peek)) * 420})`}>
          <Character
            look={LOOKS.hunter}
            pose={{ armL: 70, armR: 20, mouth: 'sly', eyes: 'sly', brows: 'down', look: [1, 0.4], headTilt: 6 + Math.sin(f / 4) * 3 }}
            x={1765}
            y={1240}
            scale={1.45}
            flip
          />
        </g>
        <g transform={`rotate(${-8 + Math.sin(f / 3) * 2} 1560 640)`}>
          <AlarmPhone x={1560} y={640} s={0.95} t={f} />
        </g>
      </g>

      {/* ALARM! stamps over the door, then settles below it */}
      {f > ALARM && (
        <g opacity={1 - away}>
          <Label
            x={960}
            y={lerp(560, 975, settle)}
            text="ALARM!"
            size={lerp(120, 82, settle)}
            fill={H.alarm}
            edge={H.alarmDeep}
            color="#fff"
            rot={lerp(-8, -4, settle) + Math.sin(f / 2) * (1 - settle) * 3}
            s={lerp(2.4, 1, Math.min(1, stamp))}
          />
        </g>
      )}
      {f >= ALARM && f < ALARM + 10 && <Burst x={960} y={560} r={kf(f, [ALARM, ALARM + 10], [200, 700])} color="#fff" points={14} rot={f * 3} />}

      {/* in from the previous shot's mint, out into gold */}
      <rect x={0} y={0} width={1920} height={1080} fill={P.mint} opacity={kf(f, [0, 10], [1, 0])} />
      <rect x={0} y={0} width={1920} height={1080} fill={P.gold} opacity={kf(f, [94, 104], [0, 1], Easing.in(Easing.quad))} />
    </Stage>
  );
};

/* =========================================================================================
 * Shot 5 (90 f): inside the vault (gold). The MoneyBag pops off the coin pile, arcs and spins
 * into Mia's arms (+BAG). Then the shot shrinks into a gold-glowing pin on the night map: she is
 * visible to every Hunter now. Two Hunter pins swing their arrows at her, SPOTTED!, and the camera
 * whip-pans right with motion blur ramping to 70 at f=89.
 * ========================================================================================= */
const MIA5 = { x: 600, y: 960, s: 1.3 };
const PILE = { x: 1300, y: 905 };
const BAG_ON_PILE = { x: 1310, y: 700 };
const BAG_HELD = { x: MIA5.x + 125 * MIA5.s, y: MIA5.y - 70 * MIA5.s };
const CATCH = 26;

/** The vault interior, drawn in screen coordinates (1920×1080) at frame f. */
const VaultInside: React.FC<{ f: number }> = ({ f }) => {
  const settle = kf(f, [0, 12], [0, 1], Easing.out(Easing.cubic));
  const frame = kf(f, [CATCH + 2, 40], [0, 1], ease);
  const camS = lerp(lerp(1.4, 1, settle), 1.15, frame);
  const camX = lerp(lerp(1180, 960, settle), MIA5.x + 90, frame);
  const camY = lerp(lerp(640, 540, settle), MIA5.y - 220, frame);

  const fly = kf(f, [8, CATCH], [0, 1], Easing.linear);
  const flying = f >= 8 && f < CATCH;
  const held = f >= CATCH;
  const bx = flying ? lerp(BAG_ON_PILE.x, BAG_HELD.x, fly) : held ? BAG_HELD.x : BAG_ON_PILE.x;
  const by = flying ? lerp(BAG_ON_PILE.y, BAG_HELD.y, fly) - Math.sin(fly * Math.PI) * 430 : held ? BAG_HELD.y : BAG_ON_PILE.y + Math.sin(f / 2) * 4;
  const brot = flying ? -400 * (1 - Easing.out(Easing.quad)(fly)) : held ? Math.sin((f - CATCH) / 2) * 6 * Math.exp(-(f - CATCH) / 8) : Math.sin(f / 1.5) * 5;
  const [bsx, bsy] = held ? squash(f, CATCH, 0.25) : f < 8 ? (f >= 4 ? [1.15, 0.85] : [1, 1]) : squash(f, 8, -0.2);
  const [mqx, mqy] = squash(f, CATCH, 0.2);

  // Mia: awe → tracks the bag → catch → happy hug
  const lookAt: [number, number] = held
    ? f < 36
      ? [0.3, 0]
      : [0.2, 0.2]
    : [Math.max(-1, Math.min(1, (bx - MIA5.x) / 500)), Math.max(-1, Math.min(1, (by - (MIA5.y - 350)) / 300))];
  const pose = held
    ? { armL: 58, armR: 42, mouth: 'grin' as const, eyes: f < 36 ? ('closed' as const) : ('open' as const), brows: 'up' as const, look: lookAt, headTilt: Math.sin((f - CATCH) / 3) * 7, bob: -Math.max(0, Math.sin(((f - CATCH) / 10) * Math.PI)) * 18 }
    : { armL: f >= 14 ? 115 : 30, armR: f >= 14 ? 100 : 10, mouth: f >= 14 ? ('open' as const) : ('o' as const), eyes: 'wide' as const, brows: 'up' as const, look: lookAt, headTilt: -4 };

  return (
    <Cam x={camX} y={camY} s={camS}>
      <defs>
        <linearGradient id="hbWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7C3F12" />
          <stop offset="1" stopColor="#C2610C" />
        </linearGradient>
        <radialGradient id="hbGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFF3C4" stopOpacity={0.95} />
          <stop offset="1" stopColor={P.gold} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={-1500} y={-1500} width={5000} height={4000} fill="url(#hbWall)" />
      {/* the vault's back wall: a big round arch */}
      <circle cx={1200} cy={560} r={620} fill="#9A4C10" />
      <circle cx={1200} cy={560} r={560} fill="#B45309" />
      {/* rays behind the pile */}
      <g transform={`translate(${PILE.x} 640)`}>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M 0 0 L -60 -1200 L 60 -1200 Z" fill="#FFE08A" opacity={0.28} transform={`rotate(${i * 30 + f * 0.7})`} />
        ))}
      </g>
      <circle cx={PILE.x} cy={640} r={520} fill="url(#hbGlow)" />
      {/* shelves of gold bars */}
      {[
        [130, 430],
        [1760, 380],
      ].map(([sx, sy], k) => (
        <g key={k}>
          <rect x={sx - 170} y={sy} width={340} height={22} rx={8} fill="#5B2A06" />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M ${sx - 140 + i * 95} ${sy} L ${sx - 128 + i * 95} ${sy - 46} L ${sx - 62 + i * 95} ${sy - 46} L ${sx - 50 + i * 95} ${sy} Z`} fill={i % 2 ? P.goldDeep : P.gold} />
          ))}
          <path d={`M ${sx - 92} ${sy - 46} L ${sx - 80} ${sy - 92} L ${sx - 14} ${sy - 92} L ${sx - 2} ${sy - 46} Z`} fill={P.gold} />
        </g>
      ))}
      {/* floor */}
      <rect x={-1500} y={PILE.y - 20} width={5000} height={2000} fill="#78350F" />
      <rect x={-1500} y={PILE.y - 20} width={5000} height={12} fill="#9A4C10" />
      {/* the coin pile */}
      <path d={`M ${PILE.x - 430} ${PILE.y} Q ${PILE.x - 300} ${PILE.y - 200} ${PILE.x} ${PILE.y - 230} Q ${PILE.x + 300} ${PILE.y - 200} ${PILE.x + 430} ${PILE.y} Z`} fill={P.goldEdge} />
      <path d={`M ${PILE.x - 400} ${PILE.y - 10} Q ${PILE.x - 280} ${PILE.y - 196} ${PILE.x} ${PILE.y - 220} Q ${PILE.x + 280} ${PILE.y - 196} ${PILE.x + 400} ${PILE.y - 10} Z`} fill={P.gold} />
      {Array.from({ length: 16 }, (_, i) => {
        const u = rnd(i + 70) - 0.5;
        const top = PILE.y - 215 * (1 - 4 * u * u * 0.9);
        return <Coin key={i} x={PILE.x + u * 760} y={top + 20 + rnd(i + 80) * 120} r={24 + rnd(i + 90) * 10} spin={rnd(i + 5) * 3} kind={i % 5 === 0 ? 'silver' : 'gold'} />;
      })}
      {Array.from({ length: 5 }, (_, i) => (
        <Sparkle key={i} x={PILE.x + (rnd(i + 11) - 0.5) * 700} y={PILE.y - 120 - rnd(i + 12) * 200} s={0.8 * Math.max(0, Math.sin(f / 5 + i * 1.7))} />
      ))}
      {/* coins splash out when the bag pops */}
      {f >= 8 &&
        Array.from({ length: 10 }, (_, i) => {
          const t = (f - 8) / 30;
          if (t > 1) return null;
          const vx = (rnd(i + 200) - 0.5) * 900;
          const vy = 500 + rnd(i + 210) * 500;
          return <Coin key={i} x={BAG_ON_PILE.x + vx * t} y={BAG_ON_PILE.y - 60 - vy * t + 1100 * t * t} r={22} spin={f / 3 + i} />;
        })}
      {/* Mia */}
      <Character look={LOOKS.miaHeist} pose={{ legL: held ? 8 : 4, legR: held ? -8 : -4, squash: [mqx, mqy], ...pose }} x={MIA5.x} y={MIA5.y} scale={MIA5.s} />
      {/* the bag */}
      <g transform={`translate(${bx} ${by}) scale(${bsx} ${bsy})`}>
        <MoneyBag x={0} y={0} s={1} rot={brot} glow={held ? 0.6 : 1} />
      </g>
      {held && (
        <>
          <circle cx={BAG_HELD.x - 82} cy={BAG_HELD.y - 92 + (pose.bob ?? 0)} r={21} fill={LOOKS.miaHeist.skin} />
          <circle cx={BAG_HELD.x + 84} cy={BAG_HELD.y - 100 + (pose.bob ?? 0)} r={21} fill={LOOKS.miaHeist.skin} />
        </>
      )}
      {f >= 8 && f < 14 && <Burst x={BAG_ON_PILE.x} y={BAG_ON_PILE.y - 90} r={kf(f, [8, 14], [90, 260])} color="#FFF3C4" rot={f * 4} />}
      {held && f < CATCH + 12 && [0, 1, 2, 3].map((i) => <Sparkle key={i} x={BAG_HELD.x + (i - 1.5) * 120} y={BAG_HELD.y - 120 + (i % 2 ? -110 : 60)} s={kf(f, [CATCH, CATCH + 5, CATCH + 12], [0, 1.6, 0])} color="#fff" />)}
      {f >= CATCH + 2 && <PopText x={MIA5.x + 470} y={MIA5.y - 470} text="+BAG" size={110} color={P.gold} s={pop(f, CATCH + 2, 30, 9)} />}
    </Cam>
  );
};

// the night map: Mia's pin just below vault 1, two Hunters out in the park
const M = { x: 1225, y: 790 };
const MAP_CAM = { x: 1260, y: 720, s: 0.62 };
const S0 = 22; // map zoom at which the vault interior (shrunk into a disc around M) fills the frame
const DISC_R = 55; // world radius of that disc (DISC_R * S0 > half the frame diagonal)
const HUNTERS = [
  { x: 2250, y: 380, a0: 150, name: 'Hunter' },
  { x: 420, y: 1200, a0: 200, name: 'Hunter' },
];

export const ShotHBag: React.FC = () => {
  const f = useCurrentFrame();
  const pull = kf(f, [38, 58], [0, 1], Easing.inOut(Easing.cubic));
  const drift = kf(f, [44, 62], [0, 1], ease);
  const whip = kf(f, [70, 89], [0, 1], Easing.in(Easing.cubic));
  const camS = S0 * Math.pow(MAP_CAM.s / S0, pull);
  const camX = lerp(M.x, MAP_CAM.x, drift) + whip * 3800;
  const camY = lerp(M.y, MAP_CAM.y, drift);
  const blur = whip * 70;

  const disc = kf(f, [50, 57], [1, 0]);
  const pinIn = pop(f, 50, 30, 9);
  const turn = kf(f, [48, 58], [0, 1], Easing.out(Easing.back(2.2)));
  const chase = kf(f, [58, 89], [0, 1], Easing.in(Easing.quad));
  const spotted = pop(f, 52, 30, 8);
  const ui = glide(f, 50, 14) * (1 - whip);

  return (
    <Stage bg={P.nightGrass} blurX={blur} blurId="mbH5">
      <Cam x={camX} y={camY} s={camS}>
        {pull > 0 && (
          <>
            <ParkMap frame={f} night={1} hideCoins={[0, 1, 2, 3, 4, 5, 6]} />
            {/* the cracked vault glows */}
            <circle cx={1180} cy={600} r={90} fill={P.gold} opacity={0.3 + 0.1 * Math.sin(f / 4)} />
          </>
        )}
        {/* she is visible to every Hunter now: gold sonar from her pin */}
        {f >= 50 && [0, 30].map((d) => <Rings key={d} x={M.x} y={M.y} t={((f - 50 + d) % 30) / 30} max={1000} color={P.gold} width={30} n={2} />)}
        {/* Hunters: arrows swing to point at her, then they head her way */}
        {pull > 0 &&
          HUNTERS.map((h, i) => {
            const target = (Math.atan2(M.y - h.y, M.x - h.x) * 180) / Math.PI;
            const a = lerp(h.a0 + Math.sin(f / 6 + i) * 25, target, turn);
            const hx = lerp(h.x, M.x, 0.3 * chase);
            const hy = lerp(h.y, M.y, 0.3 * chase);
            const ex = pop(f, 54 + i * 3, 30, 8);
            return (
              <g key={i}>
                {turn > 0.3 && (
                  <line x1={hx} y1={hy} x2={M.x} y2={M.y} stroke={H.hunters} strokeWidth={10} strokeDasharray="10 30" strokeDashoffset={-f * 4} strokeLinecap="round" opacity={0.7 * Math.min(1, turn)} />
                )}
                <circle cx={hx} cy={hy} r={130} fill={H.hunters} opacity={0.18 + 0.06 * Math.sin(f / 3 + i)} />
                <g transform={`translate(${hx} ${hy}) rotate(${a})`}>
                  <path d="M 92 0 L 64 -30 L 64 30 Z" fill="#fff" />
                  <path d="M 86 0 L 68 -20 L 68 20 Z" fill={H.hunters} />
                </g>
                <Pin x={hx} y={hy} name={h.name} color={H.hunters} s={1.5} />
                {ex > 0.01 && (
                  <g transform={`translate(${hx} ${hy - 120}) scale(${ex * 1.4})`}>
                    <circle r={34} fill="#fff" />
                    <text y={20} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={56} fill={H.hunters}>
                      !
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        {/* Mia's pin: green team colour, gold glow (she carries the bag) */}
        {f >= 50 && <Pin x={M.x} y={M.y} name="Mia" color={H.runners} s={1.5 * pinIn} glow={1 + 0.3 * Math.sin(f / 3)} />}
        {f >= 50 && <MoneyBag x={M.x + 60} y={M.y - 30} s={0.45 * pinIn} rot={12} />}
        {/* the vault interior, shrunk into a disc around her pin */}
        {disc > 0 && (
          <g opacity={disc}>
            <clipPath id="hbDisc">
              <circle cx={M.x} cy={M.y} r={DISC_R} />
            </clipPath>
            <g clipPath="url(#hbDisc)">
              <g transform={`translate(${M.x} ${M.y}) scale(${1 / S0}) translate(-960 -540)`}>
                <VaultInside f={f} />
              </g>
            </g>
            {pull > 0 && <circle cx={M.x} cy={M.y} r={DISC_R} fill="none" stroke="#fff" strokeWidth={6} />}
            {pull > 0 && <circle cx={M.x} cy={M.y} r={DISC_R + 10} fill="none" stroke={P.gold} strokeWidth={10} opacity={0.8} />}
          </g>
        )}
      </Cam>
      {/* screen-space UI */}
      <g opacity={ui} transform={`translate(${-whip * 900} ${(1 - glide(f, 50, 14)) * -180})`}>
        <HudBar tone="light" s={1.1} x={960} y={100} items={[{ label: 'TIME', value: '3:47' }, { label: 'CRACKED', value: '1/3', color: H.runners }, { label: 'BAG', value: 'LIVE', color: H.alarm }]} />
      </g>
      {f >= 52 && (
        <g opacity={1 - whip} transform={`translate(${-whip * 900} 0)`}>
          <Label x={960} y={390} text="SPOTTED!" size={84} fill={H.hunters} edge={H.huntersDeep} color="#fff" rot={-5} s={spotted} />
        </g>
      )}
      {/* in from the previous shot's gold */}
      <rect x={0} y={0} width={1920} height={1080} fill={P.gold} opacity={kf(f, [0, 8], [1, 0])} />
      {/* the whip pan smears toward the next shot's sunset, so the colours flow into the chase */}
      <defs>
        <linearGradient id="whipSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B1B5A" />
          <stop offset="0.3" stopColor="#6D28D9" />
          <stop offset="0.5" stopColor="#DB2777" />
          <stop offset="0.72" stopColor="#FB923C" />
          <stop offset="0.8" stopColor="#58CC02" />
          <stop offset="0.86" stopColor="#F7DCA6" />
          <stop offset="1" stopColor="#58CC02" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={1920} height={1080} fill="url(#whipSky)" opacity={kf(f, [80, 89], [0, 0.85])} />
    </Stage>
  );
};

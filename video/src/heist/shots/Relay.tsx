import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { Character, LOOKS, type Look, type Pose } from '../../teaser/art/Character';
import { Burst, HudBar, Label, PopText, Rings, Sparkle } from '../../teaser/art/Props';
import { kf, lerp, P, pop, rnd, run, squash } from '../../teaser/lib';
import { Stage } from '../../teaser/shots/stage';
import { H, MoneyBag, ProgressRing, RebootPad } from '../props';

/* =========================================================================================
 * Shots 6 (relay) and 7 (reboot) of the Heist teaser: a side-view park at dusk.
 * The park pieces are copied from the main teaser's Chase.tsx and re-lit for sunset.
 * ========================================================================================= */

const GROUND = 880;
const FEET = GROUND + 60;
const S = 1.1; // character scale in both shots

/* ---------- colour helpers: a caught Runner drains to grey ---------- */
function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (v: number, sh: number) => (v >> sh) & 255;
  const m = (sh: number) => Math.round(lerp(ch(pa, sh), ch(pb, sh), t));
  return `#${((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)}`;
}
const GREY: Required<Pick<Look, 'skin' | 'shirt' | 'pants' | 'shoes' | 'hairColor' | 'accent' | 'backpack' | 'mask'>> = {
  skin: '#CBD5E1',
  shirt: '#94A3B8',
  pants: '#64748B',
  shoes: '#475569',
  hairColor: '#475569',
  accent: '#94A3B8',
  backpack: '#A3AFBF',
  mask: '#334155',
};
/** `look` blended toward grey by t (0 = full colour, 1 = "out"). */
function greyed(look: Look, t: number): Look {
  if (t <= 0) return look;
  const g = (k: keyof typeof GREY) => mixHex((look[k] as string | undefined) ?? GREY[k], GREY[k], t);
  return { ...look, skin: g('skin'), shirt: g('shirt'), pants: g('pants'), shoes: g('shoes'), hairColor: g('hairColor'), accent: look.accent ? g('accent') : undefined, backpack: look.backpack ? g('backpack') : undefined, mask: look.mask ? g('mask') : undefined };
}

/* ---------- side-view park at dusk ---------- */
const Tree: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#2F8F3A' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-14} y={-150} width={28} height={150} rx={12} fill="#5B3A1E" />
    <circle cx={0} cy={-210} r={110} fill={c} />
    <circle cx={-40} cy={-240} r={46} fill="#5CC04F" opacity={0.7} />
    <circle cx={44} cy={-180} r={40} fill="#F472B6" opacity={0.18} />
  </g>
);
const Lamp: React.FC<{ x: number; y: number; f: number; i: number }> = ({ x, y, f, i }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle cx={0} cy={-300} r={90} fill="#FDE68A" opacity={0.22 + 0.05 * Math.sin(f / 6 + i)} />
    <ellipse cx={0} cy={40} rx={150} ry={22} fill="#FDE68A" opacity={0.3} />
    <rect x={-7} y={-300} width={14} height={300} rx={7} fill="#1E1B4B" />
    <rect x={-26} y={-326} width={52} height={36} rx={14} fill="#1E1B4B" />
    <rect x={-18} y={-300} width={36} height={18} rx={8} fill="#FDE68A" />
  </g>
);

function layer(off: number, spacing: number, count: number, item: (i: number, x: number) => React.ReactNode) {
  const out: React.ReactNode[] = [];
  // starts ~900 px left of the frame so the slide-in from the whip pan never shows an edge
  const first = Math.floor((off - 900) / spacing) - 1;
  for (let k = first; k < first + count + Math.ceil(900 / spacing); k++) out.push(<React.Fragment key={k}>{item(k, k * spacing - off)}</React.Fragment>);
  return out;
}

/** The side-scrolling park at sunset, at scroll position `x` (world px). */
const DuskPark: React.FC<{ x: number; f: number; id: string; late?: number }> = ({ x, f, id, late = 0 }) => (
  <g>
    <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={GROUND}>
        <stop offset="0" stopColor={mixHex(H.dusk, H.duskDeep, late)} />
        <stop offset="0.3" stopColor={mixHex('#6D28D9', '#4C1D95', late)} />
        <stop offset="0.55" stopColor={mixHex('#DB2777', '#9D2A6E', late)} />
        <stop offset="0.8" stopColor={mixHex('#FB923C', '#E2723A', late)} />
      </linearGradient>
    </defs>
    <rect x={-1200} y={-400} width={3600} height={1900} fill={`url(#${id})`} />
    {/* stars */}
    {Array.from({ length: 26 }, (_, i) => (
      <circle key={i} cx={((rnd(i + 70) * 2200 - x * 0.02) % 2200) - 100} cy={30 + rnd(i + 90) * 300} r={2 + rnd(i + 110) * 3} fill="#fff" opacity={0.35 + 0.45 * Math.abs(Math.sin(f / 9 + i))} />
    ))}
    {/* setting sun */}
    <circle cx={1380 - x * 0.03} cy={700} r={190} fill="#FDBA74" opacity={0.35} />
    <circle cx={1380 - x * 0.03} cy={700} r={140} fill="#FED7AA" />
    {/* pink clouds */}
    {layer(x * 0.1, 700, 6, (i, cx) => (
      <g transform={`translate(${cx + rnd(i) * 200} ${150 + rnd(i + 9) * 160})`} fill="#F9A8D4" opacity={0.75}>
        <circle cx={0} cy={0} r={46} />
        <circle cx={56} cy={-18} r={60} />
        <circle cx={120} cy={0} r={46} />
        <rect x={0} y={0} width={120} height={46} />
      </g>
    ))}
    {/* far hills */}
    {layer(x * 0.25, 900, 5, (i, hx) => (
      <ellipse cx={hx} cy={GROUND + 60} rx={620} ry={300 + rnd(i + 3) * 90} fill={i % 2 ? '#6B3FA0' : '#7E4AA8'} />
    ))}
    {/* mid trees */}
    {layer(x * 0.55, 420, 9, (i, tx) => (
      <Tree x={tx} y={GROUND - 30} s={0.8 + rnd(i + 20) * 0.35} c={i % 2 ? '#2F8F3A' : '#237A33'} />
    ))}
    {/* lamp posts along the path, warm pools of light */}
    {layer(x * 0.85, 760, 6, (i, lx) => (
      <Lamp x={lx + 200} y={GROUND + 20} f={f} i={i} />
    ))}
    {/* ground + path */}
    <rect x={-1200} y={GROUND} width={3600} height={500} fill="#3E9A1C" />
    <rect x={-1200} y={GROUND + 30} width={3600} height={90} fill="#EBC98E" />
    {layer(x, 160, 22, (i, px) => (
      <rect x={px} y={GROUND + 70} width={60} height={10} rx={5} fill="#F8E2B8" />
    ))}
  </g>
);

const SpeedLines: React.FC<{ f: number; o?: number }> = ({ f, o = 1 }) =>
  o <= 0 ? null : (
    <g opacity={o}>
      {Array.from({ length: 9 }, (_, i) => {
        const y = 200 + rnd(i + 40) * 600;
        const len = 180 + rnd(i + 50) * 260;
        const x = 2000 - ((f * 70 + rnd(i) * 2000) % 2600);
        return <rect key={i} x={x} y={y} width={len} height={8} rx={4} fill="#fff" opacity={0.55} />;
      })}
    </g>
  );

const Dust: React.FC<{ x: number; f: number; o?: number }> = ({ x, f, o = 1 }) => (
  <g opacity={o}>
    {[0, 1, 2].map((i) => {
      const t = ((f + i * 6) % 18) / 18;
      return <circle key={i} cx={x - 70 - t * 160} cy={FEET - 10 - t * 30} r={18 + t * 26} fill="#fff" opacity={0.55 * (1 - t)} />;
    })}
  </g>
);

/** A bag drawn with squash (origin at its bottom centre). */
const Bag: React.FC<{ x: number; y: number; s: number; rot?: number; sq?: [number, number]; glow?: number }> = ({ x, y, s, rot = 0, sq = [1, 1], glow = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${sq[0]} ${sq[1]})`}>
    <MoneyBag x={0} y={0} s={s} rot={rot} glow={glow} />
  </g>
);

/** Where a carried bag sits on a right-facing runner (on the back, bobbing with the run). */
const carry = (x: number, bob: number) => ({ x: x - 82 * S, y: FEET - 112 * S + bob * S, rot: -14 + bob * 0.4 });

/* =========================================================================================
 * Shot 6 (135 f): the whip pan lands on a dusk chase. The Hunter closes in on Mia: TAG (f36),
 * Mia drains to grey (OUT), the bag flies off and bounces on the path. Ben sprints in from the
 * left past the stunned Hunter, scoops the bag on "grabs it" (f117): RELAY! and keeps running.
 * ========================================================================================= */
const TAG = 36;
const GRAB = 117;
const BAG_X = 1620; // where the bag comes to rest on the path

function scrollAt(f: number) {
  // the world scrolls while somebody is running with the bag; it freezes on the tag
  let s = 0;
  for (let i = 0; i < f; i++) {
    const v = i < TAG ? 26 * (1 - kf(i, [TAG - 3, TAG], [0, 0.6])) : i < GRAB ? 0 : 26 * kf(i, [GRAB, GRAB + 6], [0, 1]);
    s += v;
  }
  return s;
}

export const ShotHRelay: React.FC = () => {
  const f = useCurrentFrame();
  const blur = kf(f, [0, 10], [70, 0], Easing.out(Easing.cubic));
  const slide = kf(f, [0, 12], [700, 0], Easing.out(Easing.cubic));
  const scroll = scrollAt(f);
  const left = f > GRAB ? scroll - scrollAt(GRAB) : 0; // everything left behind slides away once Ben runs on
  const running = f < TAG;

  // camera: a punch-in on the tag ("Caught?"), back out for Ben's sprint
  const punch = kf(f, [TAG - 2, TAG + 4], [0, 1], Easing.out(Easing.cubic)) - kf(f, [54, 66], [0, 1]);
  const camS = 1 + 0.14 * punch;
  const fx = 1130;
  const fy = 720;
  const shake = f >= TAG && f < TAG + 14 ? (TAG + 14 - f) * 2.6 : f >= GRAB && f < GRAB + 8 ? (GRAB + 8 - f) * 1.6 : 0;
  const sx = shake ? (rnd(f * 3.3) - 0.5) * shake : 0;
  const sy = shake ? (rnd(f * 5.1) - 0.5) * shake : 0;

  /* ---- Mia: runs with the bag, tagged, drains to grey, points at the bag, cheers ---- */
  const miaX = (running ? 1240 : 1240 + kf(f, [TAG, TAG + 8], [0, 30], Easing.out(Easing.quad))) - left;
  const grey = kf(f, [TAG + 2, TAG + 10], [0, 1]);
  const miaRun = run(f, 3.2);
  const lookBack = f > 14 && f < 28;
  const miaPose: Pose = running
    ? { ...miaRun, mouth: lookBack ? 'o' : 'open', eyes: lookBack ? 'wide' : 'open', brows: 'worried', look: lookBack ? [-1, 0] : [1, 0], headTilt: lookBack ? -12 : 0 }
    : f < TAG + 10
      ? { armL: 70, armR: 120, legL: 10, legR: -10, mouth: 'o', eyes: 'wide', brows: 'up', look: [-1, 0], headTilt: -10 }
      : f < 74
        ? { armL: -6, armR: 6, bob: 6, mouth: 'flat', eyes: 'open', brows: 'worried', look: [0.2, 0.7], headTilt: 8 }
        : f < GRAB
          ? { armL: lerp(-6, 96, pop(f, 74, 30, 10)), armR: 10, mouth: 'open', brows: 'up', look: [1, 0], headTilt: -4 }
          : { armL: 160 + 12 * Math.sin(f / 2), armR: 150 - 12 * Math.sin(f / 2), mouth: 'grin', eyes: 'closed', brows: 'up', look: [1, 0], bob: -Math.abs(Math.sin(f / 3)) * 18 };
  const miaSq = f >= TAG ? squash(f, TAG, 0.22) : ([1, 1] as [number, number]);

  /* ---- the Hunter: closes in, reaches, laughs, then gets blown back by Ben ---- */
  const hunterX = (running ? kf(f, [0, TAG], [300, 1010], Easing.out(Easing.quad)) : 1010) - left;
  const reach = kf(f, [24, TAG], [0, 1], Easing.out(Easing.back(2)));
  const hRun = run(f, 3.2);
  const blown = kf(f, [93, 99], [0, 1], Easing.out(Easing.back(3))) * (1 - kf(f, [108, 120], [0, 1]));
  const hunterPose: Pose = running
    ? { ...hRun, armL: lerp(hRun.armL, 95, reach), mouth: 'grin', brows: 'down', look: [1, 0] }
    : f < 82
      ? { armL: 150 + 10 * Math.sin(f / 2.2), armR: 140 - 10 * Math.sin(f / 2.2), mouth: 'grin', eyes: f % 10 < 6 ? 'closed' : 'sly', brows: 'up', look: [1, -0.2], bob: -Math.abs(Math.sin(f / 2.5)) * 10 }
      : f < 94
        ? { armL: 40, armR: 20, mouth: 'o', eyes: 'wide', brows: 'up', look: [-1, 0], headTilt: -12 }
        : { armL: 120 + 40 * blown, armR: 160, legL: 14 * blown, legR: -20 * blown, lean: -18 * blown, mouth: 'o', eyes: 'wide', brows: 'up', look: [1, 0], headTilt: 14 * blown };

  /* ---- Ben: sprints in from the left at f60, scoops the bag at f117, runs on ---- */
  const benX = f < GRAB ? kf(f, [60, 110, GRAB], [-200, 1400, 1528], Easing.linear) : kf(f, [GRAB, 134], [1528, 1600], Easing.out(Easing.quad));
  const benRun = run(f, 3.8);
  const scoop = kf(f, [108, 114, GRAB, GRAB + 5], [0, 1, 1, 0]);
  const benPose: Pose = {
    ...benRun,
    lean: lerp(18, 36, scoop),
    bob: benRun.bob + 22 * scoop,
    armL: lerp(benRun.armL, 28, scoop),
    mouth: f < GRAB ? 'open' : 'grin',
    brows: 'down',
    look: f < GRAB ? [1, 0.5 * scoop] : [1, 0],
  };
  const benSq = squash(f, GRAB, 0.18);

  /* ---- the bag: carried → flung on the tag → bounces → beacon → scooped → carried ---- */
  let bag: { x: number; y: number; rot: number; sq: [number, number]; glow: number };
  const miaC = carry(1240, miaRun.bob);
  const benC = carry(benX, benRun.bob);
  if (f < TAG) bag = { ...miaC, sq: [1, 1], glow: 0 };
  else if (f < 56) {
    const t = kf(f, [TAG, 56], [0, 1], Easing.linear);
    bag = { x: lerp(miaC.x + 30, 1560, t), y: lerp(miaC.y, FEET + 6, t) - 4 * 330 * t * (1 - t), rot: lerp(-14, 720, Easing.out(Easing.quad)(t)), sq: [1, 1], glow: 0 };
  } else if (f < 68) {
    const t = kf(f, [56, 68], [0, 1], Easing.linear);
    bag = { x: lerp(1560, BAG_X, t), y: FEET + 6 - 4 * 80 * t * (1 - t), rot: 10 * Math.sin(t * Math.PI), sq: squash(f, 56, 0.35), glow: 0 };
  } else if (f < GRAB) bag = { x: BAG_X - left, y: FEET + 6, rot: 0, sq: squash(f, 68, 0.2), glow: 0.6 + 0.4 * Math.sin(f / 3) };
  else {
    const t = kf(f, [GRAB, GRAB + 5], [0, 1], Easing.out(Easing.cubic));
    bag = { x: lerp(BAG_X - left, benC.x, t), y: lerp(FEET + 6, benC.y, t) - Math.sin(t * Math.PI) * 60, rot: lerp(0, benC.rot, t), sq: [1, 1], glow: 1 - t };
  }
  const bagOnGround = f >= 56 && f < GRAB;

  // HUD state: who has the bag, how many of the crew are still in
  const bagState = f < TAG + 6 ? { v: 'MIA', c: H.bagDeep } : f < GRAB ? { v: 'DROPPED', c: P.crimson } : { v: 'BEN', c: H.runnersDeep };
  const time = 161 - Math.floor(f / 30);

  return (
    <Stage bg={H.dusk} blurX={blur} blurId="mbH6">
      <g transform={`translate(${slide} 0)`}>
        <g transform={`translate(${sx} ${sy}) translate(${fx} ${fy}) scale(${camS}) translate(${-fx} ${-fy})`}>
          <DuskPark x={scroll} f={f} id="skyH6" />
          {/* the dropped bag: a glowing beacon on the path ("drop the bag...") */}
          {bagOnGround && f >= 68 && (
            <g>
              <ellipse cx={BAG_X - left} cy={FEET + 4} rx={130} ry={26} fill={P.gold} opacity={0.25 + 0.12 * Math.sin(f / 3)} />
              <Rings x={BAG_X - left} y={FEET - 80} t={((f - 68) % 24) / 24} max={190} color={P.gold} n={2} width={12} />
            </g>
          )}
          {f < TAG && <Bag x={bag.x} y={bag.y} s={0.62} rot={bag.rot} />}
          <Character look={LOOKS.hunter} pose={hunterPose} x={hunterX} y={FEET} scale={S} />
          {running && <Dust x={hunterX} f={f} />}
          <g transform={`translate(${miaX} ${FEET}) scale(${miaSq[0]} ${miaSq[1]}) translate(${-miaX} ${-FEET})`}>
            <Character look={greyed(LOOKS.miaHeist, grey)} pose={miaPose} x={miaX} y={FEET} scale={S} />
          </g>
          {running && <Dust x={miaX} f={f + 5} o={0.7} />}
          {/* Ben: whoosh streaks + dust, bag on his back once scooped */}
          {f >= 58 && (
            <g>
              {f < GRAB &&
                [0, 1, 2].map((i) => (
                  <rect key={i} x={benX - 360 - i * 40} y={FEET - 300 + i * 90} width={220 - i * 40} height={12} rx={6} fill="#fff" opacity={0.6 - i * 0.12} />
                ))}
              {/* the scoop */}
          {f >= GRAB && f < GRAB + 24 && (
            <g>
              <Burst x={BAG_X - left} y={FEET - 60} r={110 * pop(f, GRAB, 30, 8) * (1 - kf(f, [GRAB + 14, GRAB + 24], [0, 1]))} color={H.runners} rot={f * 2} />
              {[0, 1, 2, 3, 4].map((i) => (
                <Sparkle key={i} x={BAG_X - left + Math.cos(i * 1.3) * 170} y={FEET - 120 + Math.sin(i * 1.3) * 140} s={kf(f, [GRAB + i, GRAB + 6 + i, GRAB + 18], [0, 1.6, 0])} color="#FFF3C4" />
              ))}
            </g>
          )}
              <Dust x={benX} f={f} />
              {f >= GRAB + 5 && <Bag x={bag.x} y={bag.y} s={0.62} rot={bag.rot} />}
              <g transform={`translate(${benX} ${FEET}) scale(${benSq[0]} ${benSq[1]}) translate(${-benX} ${-FEET})`}>
                <Character look={LOOKS.benHeist} pose={benPose} x={benX} y={FEET} scale={S} />
              </g>
            </g>
          )}
          {f >= TAG && !(f >= GRAB + 5) && <Bag x={bag.x} y={bag.y} s={0.62} rot={bag.rot} sq={bag.sq} glow={bag.glow} />}
          {/* the tag hit */}
          {f >= TAG && f < TAG + 26 && (
            <g>
              <Burst x={miaX - 120} y={FEET - 165 * S} r={130 * pop(f, TAG, 30, 8) * (1 - kf(f, [TAG + 16, TAG + 26], [0, 1]))} color={H.hunters} rot={f * 2} />
              <Burst x={miaX - 120} y={FEET - 165 * S} r={84 * pop(f, TAG, 30, 8) * (1 - kf(f, [TAG + 16, TAG + 26], [0, 1]))} color="#fff" rot={-f * 3} />
            </g>
          )}
          {/* OUT chip over grey Mia */}
          {f >= TAG + 8 && (
            <Label x={miaX} y={FEET - 425 * S} text="OUT" size={46} fill="#94A3B8" edge="#64748B" color="#fff" rot={4} s={pop(f, TAG + 8, 30, 8)} />
          )}
        </g>
        <SpeedLines f={f} o={Math.min(kf(f, [8, 16], [0, 1]), 1 - kf(f, [TAG - 2, TAG + 2], [0, 1])) + kf(f, [GRAB, GRAB + 6], [0, 1])} />
      </g>
      {/* labels (screen space) */}
      {f >= TAG && f < 82 && (
        <Label x={980} y={250} text="TAG!" size={130} fill={H.hunters} edge={H.huntersDeep} color="#fff" rot={-7} s={pop(f, TAG, 30, 7) * (1 - kf(f, [72, 80], [0, 1], Easing.in(Easing.back(2))))} />
      )}
      {f >= GRAB && <Label x={1240} y={270} text="RELAY!" size={124} fill={H.runners} edge={H.runnersDeep} color="#fff" rot={-6} s={pop(f, GRAB, 30, 7)} />}
      <HudBar
        s={1.1}
        x={960}
        y={92}
        tone="light"
        items={[
          { label: 'TIME', value: `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}` },
          { label: 'CREW', value: f < TAG + 6 ? '3/3' : '2/3', color: f < TAG + 6 ? undefined : P.crimson },
          { label: 'BAG', value: bagState.v, color: bagState.c },
        ]}
      />
      {/* flash out to the reboot */}
      <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={kf(f, [127, 134], [0, 1])} />
    </Stage>
  );
};

/* =========================================================================================
 * Shot 7 (75 f): from white onto the reboot pad. Chi holds Reboot, the ring fills (f6–48),
 * grey Mia stands on the pad's edge in a violet beam and snaps back to colour at f50:
 * sparkle burst, REBOOT!, and a jump for joy.
 * ========================================================================================= */
export const ShotHReboot: React.FC = () => {
  const f = useCurrentFrame();
  const DONE = 50;
  const p = kf(f, [6, 48], [0, 1], Easing.inOut(Easing.quad));
  const back = kf(f, [DONE - 2, DONE + 3], [0, 1]); // colour returns
  const camS = 1.02 + 0.06 * kf(f, [0, DONE], [0, 1], Easing.out(Easing.quad)) + 0.04 * pop(f, DONE, 30, 9) - 0.04 * kf(f, [DONE + 6, 74], [0, 1]);
  const shake = f >= DONE && f < DONE + 10 ? (DONE + 10 - f) * 2 : 0;
  const sx = shake ? (rnd(f * 3.3) - 0.5) * shake : 0;
  const sy = shake ? (rnd(f * 5.1) - 0.5) * shake : 0;

  const padX = 960;
  const padY = FEET + 6;
  const chiX = 800;
  const miaX = 1120;

  // Mia: slumped grey → lit by the beam (lifts a little) → colour + jump for joy
  const jumpT = kf(f, [54, 66], [0, 1], Easing.linear);
  const jump = f >= 54 && f < 66 ? Math.sin(jumpT * Math.PI) * 190 : 0;
  const float = -10 * p * (f < DONE ? 1 : 0) * (0.6 + 0.4 * Math.sin(f / 4));
  const miaSq: [number, number] = f >= 50 && f < 54 ? [0.86, 1.14] : f >= 66 ? squash(f, 66, 0.25) : f >= DONE - 6 && f < DONE ? [1.12, 0.88] : [1, 1];
  const miaPose: Pose =
    f < DONE
      ? { armL: -6 + 30 * p, armR: 6 + 20 * p, mouth: p > 0.6 ? 'o' : 'flat', eyes: p > 0.6 ? 'wide' : 'open', brows: 'worried', look: p > 0.4 ? [0, -0.8] : [-0.4, 0.7], headTilt: lerp(-8, 0, p) }
      : f < 66
        ? { armL: 165, armR: 165, legL: 30, legR: -30, mouth: 'grin', eyes: 'closed', brows: 'up', look: [-1, 0] }
        : { armL: 150 + 14 * Math.sin(f / 2), armR: 140 - 14 * Math.sin(f / 2), mouth: 'grin', eyes: 'open', brows: 'up', look: [-1, 0], bob: -Math.abs(Math.sin(f / 3)) * 10 };

  // Chi: holding Reboot (hands to the pad, focused), then cheers
  const chiPose: Pose =
    f < DONE
      ? { armL: 60 + 6 * Math.sin(f / 2), armR: 46 - 6 * Math.sin(f / 2), mouth: 'flat', eyes: 'open', brows: 'down', look: [1, 0.3], bob: 2 * Math.sin(f / 3) }
      : { armL: 160 + 12 * Math.sin(f / 2), armR: 120, mouth: 'grin', eyes: f < 60 ? 'closed' : 'open', brows: 'up', look: [1, 0], bob: -Math.abs(Math.sin(f / 3)) * 14 };

  const ringS = pop(f, 4, 30, 10) * (1 - kf(f, [DONE - 2, DONE + 2], [0, 1], Easing.in(Easing.back(2))));
  const beam = Math.min(1, p * 1.3) * (1 - kf(f, [DONE, DONE + 14], [0, 1]));

  return (
    <Stage bg={H.dusk}>
      <g transform={`translate(${sx} ${sy}) translate(960 700) scale(${camS}) translate(-960 -700)`}>
        <DuskPark x={2400} f={f} id="skyH7" late={0.5} />
        <defs>
          <linearGradient id="beamH7" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={H.reboot} stopOpacity={0.75} />
            <stop offset="1" stopColor={H.reboot} stopOpacity={0} />
          </linearGradient>
        </defs>
        <RebootPad x={padX} y={padY} r={300} p={p} t={f} tilt={0.26} />
        {/* the reboot beam rising from the pad */}
        {beam > 0 && <rect x={padX - 290} y={FEET - 760} width={580} height={760} fill="url(#beamH7)" opacity={beam * (0.8 + 0.2 * Math.sin(f / 2))} />}
        {/* rising motes */}
        {Array.from({ length: 14 }, (_, i) => {
          const t = ((f * (0.022 + rnd(i + 5) * 0.02) + rnd(i)) % 1) as number;
          return <circle key={i} cx={padX + (rnd(i + 30) - 0.5) * 520} cy={FEET - t * 640} r={5 + rnd(i + 60) * 7} fill="#EDE9FE" opacity={beam * (1 - t)} />;
        })}
        <Character look={LOOKS.chiHeist} pose={chiPose} x={chiX} y={FEET} scale={S} />
        <g transform={`translate(${miaX} ${FEET}) scale(${miaSq[0]} ${miaSq[1]}) translate(${-miaX} ${-FEET})`}>
          {f >= DONE - 1 && f < DONE + 16 && (
            <g>
              <Burst x={miaX} y={FEET - 190 * S} r={260 * pop(f, DONE, 30, 8) * (1 - kf(f, [DONE + 8, DONE + 16], [0, 1]))} color={H.reboot} rot={f * 2} />
              <Burst x={miaX} y={FEET - 190 * S} r={170 * pop(f, DONE, 30, 8) * (1 - kf(f, [DONE + 8, DONE + 16], [0, 1]))} color="#fff" rot={-f * 3} />
            </g>
          )}
          <Character look={greyed(LOOKS.miaHeist, 1 - back)} pose={miaPose} x={miaX} y={FEET + float - jump} scale={S} flip />
        </g>
        {/* sparkle ring around Mia */}
        {f >= DONE &&
          Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2 + 0.3;
            const d = 150 + 140 * kf(f, [DONE, DONE + 16], [0, 1], Easing.out(Easing.cubic));
            return <Sparkle key={i} x={miaX + Math.cos(a) * d} y={FEET - 200 * S + Math.sin(a) * d * 0.9 - jump} s={kf(f, [DONE + (i % 3), DONE + 6 + (i % 3), DONE + 22], [0, 1.7, 0])} color={i % 2 ? '#fff' : '#DDD6FE'} />;
          })}
      </g>
      {/* the reboot timer above the pad: fills, then bursts into the REBOOT! label */}
      {ringS > 0.01 && (
        <g transform={`translate(960 300) scale(${ringS})`}>
          <circle r={98} fill="#fff" />
          <ProgressRing x={0} y={0} r={78} p={p} color={H.reboot} track="#EDE9FE" width={24} />
          <g transform={`rotate(${f * 6})`}>
            {[0, 180].map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <path d="M 34 0 A 34 34 0 0 1 -10 32" stroke={H.rebootDeep} strokeWidth={12} fill="none" strokeLinecap="round" />
                <path d="M -24 36 L -6 20 L -2 44 Z" fill={H.rebootDeep} />
              </g>
            ))}
          </g>
        </g>
      )}
      {f >= DONE && <Label x={960} y={290} text="REBOOT!" size={120} fill={H.reboot} edge={H.rebootDeep} color="#fff" rot={-5} s={pop(f, DONE, 30, 7)} />}
      <HudBar
        s={1.1}
        x={960}
        y={92}
        tone="light"
        items={[
          { label: 'TIME', value: '2:36' },
          { label: 'CREW', value: f < DONE ? '2/3' : '3/3', color: f < DONE ? P.crimson : H.runnersDeep },
          { label: 'BAG', value: 'BEN', color: H.runnersDeep },
        ]}
      />
      {/* in from white, out to white */}
      <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={kf(f, [0, 6], [1, 0]) + kf(f, [66, 74], [0, 1])} />
    </Stage>
  );
};

import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { Pip } from '../../../../app/src/components/bits';
import { fontFamily } from '../../theme';
import { Character, LOOKS, type Look } from '../../teaser/art/Character';
import { Burst, Coin, Confetti, HudBar, Label, PhoneProp, PopText, Sparkle, VaultDoor } from '../../teaser/art/Props';
import { glide, kf, lerp, P, pop, rnd, run, squash } from '../../teaser/lib';
import { DIVE_SCALE } from '../../teaser/shots/Open';
import { Cam, Stage } from '../../teaser/shots/stage';
import { H, MoneyBag } from '../props';

/* =========================================================================================
 * Shot 8 (105 f): "Bank one bag... and your whole team wins!"
 * Dusk, the bank front. Ben sprints in with the bag and dives into the open gold door; the door
 * slams (f45, on the beat), the wheel spins shut, "BANKED". Then a Runner-green iris opens from the
 * door onto the celebration: the crew bursts up from below on a pile of gold, "RUNNERS WIN!" slams
 * on "wins!" (f≈76-78), and the two Hunters slink in at the edges under their own rain clouds.
 * BankScene is a pure function of frame so the end card can show its last frame (104) in a phone.
 * ========================================================================================= */

const GROUND = 880;
const DOOR = { x: 960, y: 590, r: 220 };
const SLAM = 45; // door shuts + BANKED (global 750 = 25.0 s)
const IRIS = 58; // green iris opens from the door
const WIN = 75; // RUNNERS WIN! (impact lands ≈ f78, "wins!" at 26.1 s)

/* ---------------- part 1: the bank at dusk ---------------- */

const BankFront: React.FC<{ f: number; idp: string }> = ({ f, idp }) => {
  const shut = f < 38 ? 0 : kf(f, [38, SLAM], [0, 1], Easing.in(Easing.cubic));
  const doorSX = lerp(0.14, 1, shut);
  const [dqx, dqy] = squash(f, SLAM, 0.1);
  const turn = kf(f, [SLAM + 1, 64], [0, 300], Easing.out(Easing.back(1.4)));
  const glow = 1 - shut;
  const cel = glide(f, SLAM, 14); // gold rays behind the bank after the slam
  return (
    <g>
      <defs>
        <linearGradient id={`${idp}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={H.duskDeep} />
          <stop offset="0.45" stopColor={H.dusk} />
          <stop offset="0.8" stopColor="#7C3AED" />
          <stop offset="1" stopColor="#FB923C" />
        </linearGradient>
        <radialGradient id={`${idp}hole`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFE58A" />
          <stop offset="0.55" stopColor={P.gold} />
          <stop offset="1" stopColor="#7A4E00" />
        </radialGradient>
      </defs>
      <rect x={-1200} y={-1200} width={4400} height={3400} fill={`url(#${idp}sky)`} />
      {/* stars */}
      {Array.from({ length: 26 }, (_, i) => (
        <Sparkle key={i} x={-300 + rnd(i + 70) * 2500} y={-200 + rnd(i + 90) * 520} s={(0.35 + rnd(i + 3) * 0.45) * (0.7 + 0.3 * Math.sin(f / 5 + i))} color="#FFF3C4" />
      ))}
      {/* gold sunburst behind the bank once it's banked */}
      <g transform={`translate(${DOOR.x} ${DOOR.y}) rotate(${f * 0.8})`} opacity={0.55 * cel}>
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d="M 0 0 L -110 -1800 L 110 -1800 Z" fill={P.gold} transform={`rotate(${i * 22.5})`} />
        ))}
      </g>
      {/* far hills */}
      <ellipse cx={-200} cy={GROUND + 40} rx={760} ry={260} fill="#3B2A75" />
      <ellipse cx={2150} cy={GROUND + 40} rx={820} ry={300} fill="#3B2A75" />
      {/* ground */}
      <rect x={-1200} y={GROUND} width={4400} height={1400} fill={P.grassDark} />
      <rect x={-1200} y={GROUND + 30} width={4400} height={90} fill={P.path} />
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={i} x={-1200 + i * 160} y={GROUND + 70} width={60} height={10} rx={5} fill="#FFF1D0" />
      ))}
      {/* the bank: steps, facade, columns, pediment */}
      <rect x={500} y={GROUND - 14} width={920} height={44} rx={10} fill="#D6C7A8" />
      <rect x={530} y={GROUND - 44} width={860} height={40} rx={10} fill="#E7DCC8" />
      <rect x={574} y={262} width={790} height={GROUND - 300} fill="#E7DCC8" />
      <rect x={560} y={250} width={800} height={GROUND - 290} fill={P.cream} />
      {[620, 712, 1208, 1300].map((cx) => (
        <g key={cx}>
          <rect x={cx - 30} y={270} width={60} height={GROUND - 316} rx={12} fill="#fff" />
          <rect x={cx + 8} y={270} width={14} height={GROUND - 316} rx={7} fill="#E7DCC8" />
          <rect x={cx - 40} y={262} width={80} height={22} rx={8} fill="#F1E3C6" />
          <rect x={cx - 40} y={GROUND - 62} width={80} height={22} rx={8} fill="#F1E3C6" />
        </g>
      ))}
      <rect x={520} y={222} width={880} height={40} rx={12} fill={P.goldEdge} />
      <rect x={520} y={214} width={880} height={40} rx={12} fill={P.gold} />
      <path d="M 540 218 L 960 70 L 1380 218 Z" fill={P.goldEdge} />
      <path d="M 540 210 L 960 62 L 1380 210 Z" fill={P.gold} />
      <path d="M 640 196 L 960 92 L 1280 196 Z" fill={P.cream} />
      <text x={960} y={186} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={64} letterSpacing="0.12em" fill={P.goldEdge}>
        BANK
      </text>
      {/* the doorway: gold light and treasure inside */}
      <circle cx={DOOR.x} cy={DOOR.y} r={DOOR.r + 34} fill={P.goldEdge} />
      <circle cx={DOOR.x} cy={DOOR.y} r={DOOR.r + 2} fill={`url(#${idp}hole)`} />
      {[-120, -40, 50, 130].map((dx, i) => (
        <Coin key={dx} x={DOOR.x + dx} y={DOOR.y + 120 - (i % 2) * 30} r={34} kind="gold" spin={f / 6 + i} />
      ))}
      {/* light pouring out of the open door */}
      {glow > 0.01 && (
        <g opacity={glow * (0.55 + 0.1 * Math.sin(f / 3))}>
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d="M 0 0 L -60 -900 L 60 -900 Z" fill="#FFF3C4" opacity={0.35} transform={`translate(${DOOR.x} ${DOOR.y}) rotate(${i * 45 + f * 1.2})`} />
          ))}
        </g>
      )}
      {/* the door, hinged on its left edge: open (squeezed) → slams shut */}
      <g transform={`translate(${DOOR.x - DOOR.r} ${DOOR.y}) scale(${doorSX * dqx} ${dqy}) translate(${DOOR.r} 0)`}>
        <VaultDoor r={DOOR.r} turn={turn} color={H.bank} deep={H.bankDeep} />
      </g>
    </g>
  );
};

/** Ben's run-up and dive into the door (drawn in world space, on top of the bank). */
const BenDive: React.FC<{ f: number }> = ({ f }) => {
  const S = 1.05;
  if (f >= 40) return null;
  if (f < 18) {
    const x = lerp(-180, 430, f / 18);
    const [qx, qy] = f >= 13 ? squash(f, 13, 0.22) : [1, 1];
    const r = run(f, 3.2);
    return (
      <g>
        <Character look={LOOKS.benHeist} pose={{ ...r, mouth: 'grin', brows: 'up', look: [1, -0.2], squash: [qx, qy] }} x={x} y={GROUND + 6} scale={S} />
        <MoneyBag x={x + 66 * S} y={GROUND + 6 - 96 * S + r.bob * S} s={0.42 * S} rot={10 + Math.sin(f / 2) * 8} />
      </g>
    );
  }
  const d = kf(f, [18, 40], [0, 1], Easing.inOut(Easing.quad));
  const s = lerp(S, 0.05, Easing.in(Easing.quad)(d));
  const cy = lerp(GROUND + 6 - 150 * S, DOOR.y, d) - Math.sin(d * Math.PI) * 300;
  const x = lerp(430, DOOR.x, d);
  return (
    <g>
      <Character
        look={LOOKS.benHeist}
        pose={{ armL: 170, armR: 150, legL: -30, legR: 25, lean: lerp(10, 60, d), mouth: 'grin', eyes: 'wide', brows: 'up' }}
        x={x}
        y={cy + 150 * s}
        scale={s}
      />
      <MoneyBag x={x + 120 * s} y={cy - 160 * s} s={0.5 * s} rot={30 + d * 200} />
    </g>
  );
};

/* ---------------- part 2: RUNNERS WIN ---------------- */


const RainCloud: React.FC<{ x: number; y: number; s: number; f: number }> = ({ x, y, s, f }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {Array.from({ length: 6 }, (_, i) => {
      const t = ((f * 0.09 + rnd(i + 31)) % 1 + 1) % 1;
      return <rect key={i} x={-70 + i * 28} y={30 + t * 150} width={8} height={26} rx={4} fill="#7DD3FC" opacity={1 - t} />;
    })}
    <g fill="#64748B">
      <circle cx={-50} cy={0} r={38} />
      <circle cx={0} cy={-22} r={50} />
      <circle cx={52} cy={0} r={38} />
      <rect x={-50} y={0} width={102} height={38} rx={19} />
    </g>
    <circle cx={-14} cy={-34} r={18} fill="#94A3B8" />
  </g>
);

const CREW: { look: Look; x: number; y: number; at: number; phase: number }[] = [
  { look: LOOKS.miaHeist, x: 610, y: 992, at: 65, phase: 5 },
  { look: LOOKS.benHeist, x: 960, y: 978, at: 61, phase: 0 },
  { look: LOOKS.chiHeist, x: 1310, y: 992, at: 68, phase: 10 },
];

const Win: React.FC<{ f: number }> = ({ f }) => {
  const shake = f >= WIN + 2 && f < WIN + 14 ? (WIN + 14 - f) * 2.4 : 0;
  const stamp = pop(f, WIN, 30, 8);
  const hunt = kf(f, [82, 96], [0, 1], Easing.out(Easing.back(1.2)));
  return (
    <Cam x={960} y={540} shake={shake} frame={f}>
      <rect x={-200} y={-200} width={2400} height={1500} fill={H.runners} />
      <g transform={`translate(960 1000) rotate(${f * 0.6})`}>
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d="M 0 0 L -95 -1700 L 95 -1700 Z" fill="#7ED957" transform={`rotate(${i * 22.5})`} />
        ))}
      </g>
      {/* coin rain */}
      {Array.from({ length: 22 }, (_, i) => {
        const speed = 18 + rnd(i + 2) * 16;
        const y = ((f - IRIS + rnd(i + 5) * 80) * speed) % 1400;
        return <Coin key={i} x={rnd(i + 11) * 1920} y={y - 160} r={22 + rnd(i + 3) * 18} kind={i % 5 === 0 ? 'silver' : 'gold'} spin={f / 3 + i} />;
      })}
      {/* the pile of gold the crew stands on */}
      <ellipse cx={960} cy={1170} rx={1040} ry={190} fill={P.goldEdge} />
      <ellipse cx={960} cy={1160} rx={1020} ry={182} fill={P.gold} />
      {Array.from({ length: 18 }, (_, i) => {
        const a = -Math.PI + (i / 17) * Math.PI;
        return <Coin key={i} x={960 + Math.cos(a) * (900 - (i % 3) * 120)} y={1150 + Math.sin(a) * (150 - (i % 3) * 30)} r={30} kind={i % 4 === 0 ? 'silver' : 'gold'} spin={i * 1.3} />;
      })}
      {/* the Hunters slink in at the edges, under their own little rain clouds */}
      {hunt > 0.01 && (
        <g>
          <Character look={LOOKS.hunter} pose={{ armL: -6, armR: 6, mouth: 'flat', eyes: 'sly', brows: 'worried', headTilt: -8, look: [1, 0.4] }} x={lerp(-260, 150, hunt)} y={1080} scale={0.82} />
          <Character look={LOOKS.hunter2} pose={{ armL: -6, armR: 6, mouth: 'flat', eyes: 'sly', brows: 'worried', headTilt: -8, look: [1, 0.4] }} x={lerp(2180, 1770, hunt)} y={1080} scale={0.82} flip />
          <RainCloud x={lerp(-260, 150, hunt)} y={720} s={pop(f, 90, 30, 9) * 0.85} f={f} />
          <RainCloud x={lerp(2180, 1770, hunt)} y={720} s={pop(f, 93, 30, 9) * 0.85} f={f} />
        </g>
      )}
      {/* the crew bursts up from below, then jumps for joy */}
      {CREW.map((c, i) => {
        const p = pop(f, c.at, 30, 10);
        if (f < c.at) return null;
        const rise = lerp(1600, c.y, p);
        const after = f - c.at - 12;
        const jumping = after >= 0;
        const ph = jumping ? ((after + c.phase) % 16) / 16 : 0;
        const jumpY = jumping ? -Math.sin(ph * Math.PI) * 110 : 0;
        const land = jumping ? squash((after + c.phase) % 16, 0, 0.2) : ([0.86, 1.18] as [number, number]);
        const air = jumpY < -25;
        const isBen = i === 1;
        const pose = {
          armL: isBen ? 172 : 160 + (i === 0 ? 10 : 0),
          armR: isBen ? 172 : 145,
          legL: air ? 30 : 0,
          legR: air ? -22 : 0,
          mouth: 'open' as const,
          eyes: (Math.floor((f + c.phase) / 16) % 2 === 0 ? 'closed' : 'open') as 'closed' | 'open',
          brows: 'up' as const,
          squash: land,
          look: [0, -0.4] as [number, number],
        };
        const y = rise + jumpY;
        return (
          <g key={i}>
            <Character look={c.look} pose={pose} x={c.x} y={y} scale={1.0} />
            {/* Ben hoists the bag over his head */}
            {isBen && <MoneyBag x={c.x} y={y - 312 * land[1]} s={0.6} rot={Math.sin(f / 4) * 6} glow={0.6} />}
          </g>
        );
      })}
      <Confetti x={960} y={760} t={kf(f, [62, 104], [0, 1], Easing.out(Easing.quad))} n={46} spread={1000} seed={5} />
      <Confetti x={960} y={240} t={kf(f, [WIN + 2, 104], [0, 1], Easing.out(Easing.quad))} n={40} spread={900} seed={9} />
      {/* RUNNERS WIN! slams in on "wins!" */}
      {f >= WIN && (
        <g>
          <Burst x={960} y={236} r={330 * Math.min(1.1, pop(f, WIN + 2, 30, 8))} color={P.gold} rot={f * 1.5} points={14} />
          <Burst x={960} y={236} r={250 * Math.min(1.1, pop(f, WIN + 3, 30, 8))} color="#fff" rot={-f * 2} points={14} />
          <Label x={960} y={236} text="RUNNERS WIN!" size={124} fill={H.runners} edge={P.grassDark} color="#fff" rot={-4} s={lerp(2.5, 1, Math.min(1, stamp))} />
        </g>
      )}
      {f > WIN + 2 && [0, 1, 2, 3, 4, 5].map((i) => <Sparkle key={i} x={420 + i * 216} y={110 + (i % 2) * 260} s={kf(f, [WIN + 2 + i * 2, WIN + 10 + i * 2, WIN + 26 + i * 2], [0, 1.4, 0.6])} color="#fff" />)}
    </Cam>
  );
};

/** The whole shot as a pure function of the local frame (0..104), in 1920×1080 space. */
export const BankScene: React.FC<{ f: number; idp?: string }> = ({ f, idp = 'bk' }) => {
  const camX = kf(f, [0, 34], [700, DOOR.x]);
  const camY = kf(f, [0, 34], [610, 560]);
  const camS = kf(f, [0, 34, IRIS + 6], [0.9, 1.0, 1.12]);
  const shake = f >= SLAM && f < SLAM + 12 ? (SLAM + 12 - f) * 2.6 : 0;
  const stamp = pop(f, SLAM, 30, 9);
  const irisR = kf(f, [IRIS, IRIS + 12], [0, 1300], Easing.in(Easing.cubic));
  const ix = 960 + (DOOR.x - camX) * camS;
  const iy = 540 + (DOOR.y - camY) * camS;
  const banked = f >= SLAM;
  return (
    <g>
      {irisR < 1290 && (
        <g>
          <Cam x={camX} y={camY} s={camS} shake={shake} frame={f}>
            <BankFront f={f} idp={idp} />
            <BenDive f={f} />
            {/* coins pop out of the door seams on the slam */}
            {banked &&
              Array.from({ length: 9 }, (_, i) => {
                const t = kf(f, [SLAM, SLAM + 22], [0, 1], Easing.out(Easing.quad));
                const a = -Math.PI * (0.1 + rnd(i + 40) * 0.8);
                const d = 260 + rnd(i + 60) * 260;
                const x = DOOR.x + Math.cos(a) * d * t;
                const y = DOOR.y + Math.sin(a) * d * t + t * t * 320;
                return t < 1 ? <Coin key={i} x={x} y={y} r={30} kind={i % 3 ? 'gold' : 'silver'} spin={f / 3 + i} /> : null;
              })}
            {banked && <Burst x={DOOR.x} y={DOOR.y} r={340 * Math.min(1, pop(f, SLAM, 30, 8))} color="#fff" rot={f * 2} points={14} />}
            {banked && <Label x={DOOR.x} y={DOOR.y} text="BANKED" size={110} fill={P.gold} edge={P.goldEdge} color="#fff" rot={-6} s={lerp(2.6, 1, Math.min(1, stamp))} />}
            {f >= SLAM + 4 && <PopText x={DOOR.x} y={DOOR.y - 170} text="+1 BAG" size={76} color={P.gold} s={pop(f, SLAM + 4, 30, 10)} />}
          </Cam>
          <g transform={`translate(0 ${(1 - glide(f, 4, 14)) * -180})`}>
            <HudBar
              tone="light"
              s={1.15}
              x={960}
              y={96}
              items={[
                { label: 'TIME', value: '1:12' },
                { label: 'BANKED', value: banked ? '1/1' : '0/1', color: banked ? H.runnersDeep : undefined },
                { label: 'PING', value: '0:07', color: P.goldDeep },
              ]}
            />
          </g>
        </g>
      )}
      {irisR > 0 && (
        <g>
          <clipPath id={`${idp}iris`}>
            <circle cx={ix} cy={iy} r={irisR} />
          </clipPath>
          <g clipPath={irisR < 1290 ? `url(#${idp}iris)` : undefined}>
            <Win f={f} />
          </g>
          {irisR < 1290 && <circle cx={ix} cy={iy} r={irisR} fill="none" stroke="#fff" strokeWidth={18} />}
        </g>
      )}
    </g>
  );
};

export const ShotHBank: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Stage bg={H.runners}>
      <BankScene f={f} />
      {/* in from the reboot shot's white flash */}
      <rect x={0} y={0} width={1920} height={1080} fill="#fff" opacity={kf(f, [0, 6], [1, 0])} />
    </Stage>
  );
};

/* =========================================================================================
 * Shot 9 (105 f): the reverse dive (main teaser Shot 10): the win screen shrinks into the phone,
 * the phone turns upright, Pip pops out with the bag, "Treasure Rush" drops in letter by letter,
 * "HEIST MODE" slams on "Heist" (f45), then the browser line and the URL (f60).
 * ========================================================================================= */
const PH_W = 540;
const PH_H = 960;
const BEZEL = PH_W * 0.06;
const HEIST_AT = 45;
const URL_AT = 58;

export const ShotHEnd: React.FC = () => {
  const f = useCurrentFrame();
  const back = kf(f, [0, 30], [1, 0], Easing.inOut(Easing.cubic)); // 1 = screen fills the frame
  const rot = -90 * back;
  const endScale = 0.66;
  const sc = endScale + (DIVE_SCALE - endScale) * Easing.in(Easing.cubic)(back);
  const px = lerp(560, 960, back);
  const py = lerp(570, 540, back);
  const logo = 'Treasure Rush';
  const pip = pop(f, 30, 30, 9);
  const heist = pop(f, HEIST_AT, 30, 8);
  const url = glide(f, URL_AT, 18);
  const shake = f >= HEIST_AT + 2 && f < HEIST_AT + 12 ? (HEIST_AT + 12 - f) * 1.6 : 0;
  const sx = shake ? (rnd(f * 3.1) - 0.5) * shake : 0;
  const sy = shake ? (rnd(f * 7.7) - 0.5) * shake : 0;
  return (
    <Stage bg={H.dusk}>
      <g opacity={1 - back}>
        <g transform={`translate(960 540) rotate(${f * 0.4})`}>
          {Array.from({ length: 16 }, (_, i) => (
            <path key={i} d="M 0 0 L -90 -1400 L 90 -1400 Z" fill="#36246E" transform={`rotate(${i * 22.5})`} />
          ))}
        </g>
        {Array.from({ length: 22 }, (_, i) => (
          <Sparkle key={i} x={rnd(i + 120) * 1920} y={rnd(i + 140) * 1080} s={(0.3 + rnd(i + 160) * 0.5) * (0.6 + 0.4 * Math.sin(f / 6 + i * 1.7))} color="#FFF3C4" />
        ))}
      </g>
      <g transform={`translate(${sx} ${sy})`}>
        <g transform={`translate(${px} ${py}) rotate(${rot}) scale(${sc})`}>
          <PhoneProp w={PH_W} h={PH_H} frame={P.violet} side={P.violetDeep} clipId="phH9">
            <g transform={`translate(${(PH_W - BEZEL * 2) / 2} ${(PH_H - BEZEL * 2) / 2}) rotate(${-rot}) scale(${1 / DIVE_SCALE}) translate(-960 -540)`}>
              <BankScene f={104} idp="bkph" />
            </g>
          </PhoneProp>
        </g>
        {/* Pip pops out of the phone's corner with the bag */}
        {pip > 0.01 && (
          <g transform={`translate(${560 + 250} ${570 - 330}) rotate(${Math.sin(f / 3) * 10}) scale(${pip})`}>
            <g transform="translate(-110 -110)">
              <Pip mood="cheer" size={220} />
            </g>
            <MoneyBag x={92} y={96} s={0.42} rot={14 + Math.sin(f / 4) * 6} />
          </g>
        )}
        {/* logo: one real text run; each letter drops in via its own tspan (as in the main teaser) */}
        {(() => {
          const offs = logo.split('').map((_, i) => (1 - Math.min(1, pop(f, 32 + i * 1.5, 30, 9))) * -140);
          const ops = logo.split('').map((_, i) => Math.min(1, pop(f, 32 + i * 1.5, 30, 9) * 2));
          const runText = (fill: string, dy0: number) => (
            <text x={1340} y={430 + dy0} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={148} fill={fill}>
              {logo.split('').map((ch, i) => (
                <tspan key={i} dy={offs[i] - (i > 0 ? offs[i - 1] : 0)} fillOpacity={ops[i]}>
                  {ch}
                </tspan>
              ))}
            </text>
          );
          return (
            <g>
              {runText(P.violetDeep, 12)}
              {runText('#fff', 0)}
            </g>
          );
        })()}
        {f >= HEIST_AT && (
          <g>
            {/* the burst punches the slam, then clears so the logo and URL read cleanly */}
            <Burst x={1340} y={548} r={190 * Math.min(1.05, pop(f, HEIST_AT + 1, 30, 9)) * (1 - kf(f, [HEIST_AT + 12, HEIST_AT + 24], [0, 1]))} color={P.gold} rot={f * 1.2} points={14} />
            <Label x={1340} y={548} text="HEIST MODE" size={78} fill={H.runners} edge={P.grassDark} color="#fff" rot={-3} s={lerp(2.2, 1, Math.min(1, heist))} />
          </g>
        )}
        <g opacity={url} transform={`translate(0 ${(1 - url) * 40})`}>
          <text x={1340} y={700} textAnchor="middle" fontFamily={fontFamily} fontWeight={800} fontSize={46} fill="#fff">
            Play free in your browser
          </text>
          <Label x={1340} y={806} text="treasure-rush.tr-server.workers.dev" size={38} fill="#fff" edge={P.violet} color={H.dusk} pad={0.7} />
        </g>
      </g>
      {f > 32 && f < 74 && [0, 1, 2, 3, 4].map((i) => <Sparkle key={i} x={1000 + i * 170} y={330 + (i % 2) * 300} s={kf(f, [32 + i * 3, 42 + i * 3, 66], [0, 1.3, 0])} color="#FFE58A" />)}
      <Confetti x={1340} y={430} t={kf(f, [HEIST_AT, 104], [0, 1])} n={36} spread={720} seed={11} colors={[P.gold, H.runners, '#fff', P.violet, P.crimson]} />
      {/* hide the phone's edge on the first frames so the cut from Shot 8 is invisible */}
      <g opacity={kf(f, [0, 5], [1, 0])}>
        <BankScene f={104} idp="bkov" />
      </g>
    </Stage>
  );
};

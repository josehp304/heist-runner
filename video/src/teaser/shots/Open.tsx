import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { Pip } from '../../../../app/src/components/bits';
import { Character, LOOKS } from '../art/Character';
import { COIN_SPOTS, ParkMap, pathAt } from '../art/ParkMap';
import { Coin, HudBar, PhoneProp, PopText, Rings, Sparkle } from '../art/Props';
import { kf, P, pop, run, squash } from '../lib';
import { Cam, Stage } from './stage';

/* Shared numbers so Shot 1's last frame equals Shot 2's first frame. */
const PH_W = 540;
const PH_H = 960;
const BEZEL = PH_W * 0.06;
const SCREEN_SHORT = PH_W - BEZEL * 2; // becomes the screen height once the phone turns landscape
export const DIVE_SCALE = 1080 / SCREEN_SHORT; // phone scale at which its screen fills the frame
export const MAP_START = { x: pathAt(0.08).x + 420, y: pathAt(0.08).y - 80, s: 1.0 }; // Shot 2's opening camera

/* =========================================================================================
 * Shot 1 (90 f): a phone drops in, Pip pops out and waves, a ping ripples out,
 * then the phone spins to landscape and the camera dives into its screen (the park map).
 * ========================================================================================= */
export const ShotPhone: React.FC = () => {
  const f = useCurrentFrame();
  const dropY = kf(f, [0, 13], [-760, 540], Easing.in(Easing.quad));
  const [sqx, sqy] = squash(f, 13, 0.18);
  const wobble = f < 13 ? -8 : Math.sin((f - 13) / 3) * 6 * Math.exp(-(f - 13) / 10);
  const dive = kf(f, [60, 88], [0, 1], Easing.inOut(Easing.cubic));
  const rot = wobble * (1 - dive) - 90 * dive;
  const sc = 1 + (DIVE_SCALE - 1) * Easing.in(Easing.cubic)(dive);
  // Pip bursts out of the screen, hops to the side, waves, then dives back in before the zoom
  const out = pop(f, 16, 30, 10);
  const back = kf(f, [50, 60], [0, 1], Easing.in(Easing.cubic));
  const pipT = out * (1 - back);
  const pipX = 960 + 360 * pipT;
  const pipY = 540 - 250 * pipT - Math.sin(Math.min(1, out) * Math.PI) * 120 * (1 - back);
  const wave = Math.sin(f / 2.5) * 14;
  const rings = kf(f, [26, 62], [0, 1], Easing.out(Easing.quad));

  const content = (
    <g transform={`translate(${SCREEN_SHORT / 2} ${(PH_H - BEZEL * 2) / 2}) rotate(${-rot}) scale(${MAP_START.s / DIVE_SCALE}) translate(${-MAP_START.x} ${-MAP_START.y})`}>
      <ParkMap frame={f} />
      {/* the Runner is already standing on the map, exactly where Shot 2 starts her */}
      <Character look={LOOKS.runner} pose={{ ...run(0), mouth: 'open', brows: 'up' }} x={pathAt(0.06).x} y={pathAt(0.06).y + 10} scale={0.55} />
    </g>
  );

  return (
    <Stage bg={P.gold}>
      {/* sunburst behind */}
      <g transform={`translate(960 540) rotate(${f * 0.4})`} opacity={1 - dive}>
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d="M 0 0 L -90 -1400 L 90 -1400 Z" fill="#FFC933" transform={`rotate(${i * 22.5})`} />
        ))}
      </g>
      <Rings x={960} y={540} t={rings} max={900} color="#fff" width={22} />
      <g transform={`translate(960 ${dropY}) rotate(${rot}) scale(${sc * sqx} ${sc * sqy})`}>
        <PhoneProp w={PH_W} h={PH_H} frame={P.violet} side={P.violetDeep} clipId="ph1">
          {content}
        </PhoneProp>
      </g>
      {/* Pip in front of the phone */}
      {pipT > 0.01 && (
        <g transform={`translate(${pipX} ${pipY}) rotate(${wave * pipT}) scale(${pipT})`}>
          <g transform="translate(-140 -140)">
            <Pip mood="cheer" size={280} />
          </g>
        </g>
      )}
      {/* little sparkles around the landing */}
      {f > 13 && f < 40 && [0, 1, 2, 3].map((i) => <Sparkle key={i} x={960 + (i - 1.5) * 260} y={540 + (i % 2 ? -380 : 400)} s={kf(f, [13, 22, 40], [0, 1.4, 0])} color="#fff" />)}
    </Stage>
  );
};

/* =========================================================================================
 * Shot 2 (105 f): the park map. A Runner jogs along the path collecting coins (+10, +25),
 * the HUD bag counter bumps; then the camera rushes into a gold coin until it fills the frame.
 * ========================================================================================= */
const COLLECT = [
  { spot: 0, at: 28, value: 10 },
  { spot: 1, at: 52, value: 25 },
];
export const ShotPark: React.FC = () => {
  const f = useCurrentFrame();
  const u = kf(f, [0, 78], [0.06, 0.3], Easing.inOut(Easing.sin));
  const me = pathAt(u);
  const target = pathAt(COIN_SPOTS[2]); // the gold coin we dive into
  const push = kf(f, [74, 104], [0, 1], Easing.in(Easing.exp)); // zoom into the coin
  const aim = kf(f, [70, 92], [0, 1], Easing.inOut(Easing.cubic)); // centre on it first
  const camX = kf(f, [0, 70], [MAP_START.x, me.x + 220]) * (1 - aim) + target.x * aim;
  const camY = kf(f, [0, 70], [MAP_START.y, me.y - 90]) * (1 - aim) + (target.y - 10) * aim;
  const camS = (MAP_START.s + kf(f, [0, 70], [0, 0.15])) * (1 - push) + 34 * push;
  const collected = COLLECT.filter((c) => f >= c.at);
  const bag = collected.reduce((a, c) => a + c.value, 0);
  const lastAt = collected.length ? collected[collected.length - 1].at : -99;
  const hud = pop(f, 6, 30, 14);

  return (
    <Stage bg={P.grass}>
      <Cam x={camX} y={camY} s={camS}>
        <ParkMap frame={f} hideCoins={collected.map((c) => c.spot)} stillCoin={f > 66 ? 2 : -1} />
        {/* Runner standing on the map (side view) */}
        <Character look={LOOKS.runner} pose={{ ...run(f), mouth: 'open', brows: 'up' }} x={me.x} y={me.y + 10} scale={0.55} />
        {/* coins flying up when collected */}
        {COLLECT.map((c) => {
          const t = f - c.at;
          if (t < 0 || t > 22) return null;
          const p = pathAt(COIN_SPOTS[c.spot]);
          return (
            <g key={c.spot}>
              <Coin x={p.x} y={p.y - 30 - t * 9} r={34 * (1 + t * 0.02)} kind={c.spot === 1 ? 'silver' : 'bronze'} spin={t / 2} />
              <PopText x={p.x + 30} y={p.y - 140 - t * 3} text={`+${c.value}`} size={70} s={pop(f, c.at, 30, 10)} opacity={t > 16 ? 1 - (t - 16) / 6 : 1} />
            </g>
          );
        })}
      </Cam>
      {/* HUD redrawn from the app */}
      <g transform={`translate(0 ${(1 - hud) * -160})`} opacity={1 - push}>
        <HudBar
          s={1.2}
          x={960}
          y={100}
          items={[
            { label: 'TIME', value: '4:46' },
            { label: 'BAG', value: String(bag), color: P.gold },
            { label: 'PING', value: '0:16', color: P.gold },
          ]}
        />
      </g>
      {/* bag counter bump: a gold ring flash around the BAG slot */}
      {f - lastAt >= 0 && f - lastAt < 12 && <circle cx={960} cy={100} r={70 + (f - lastAt) * 8} fill="none" stroke={P.gold} strokeWidth={8 * (1 - (f - lastAt) / 12)} opacity={1 - push} />}
    </Stage>
  );
};

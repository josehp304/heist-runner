import React from 'react';
import { Coin, Sparkle, VaultIcon } from './Props';
import { P, rnd } from '../lib';

/**
 * Top-down park map in world units (WORLD_W × WORLD_H), the illustrated version of the game's map:
 * grass, a winding sand path, a pond, round trees, coins sitting on the path and Vaults.
 */
export const WORLD_W = 3200;
export const WORLD_H = 1800;

type Pt = { x: number; y: number };

/** Catmull–Rom spline through control points, sampled into a dense polyline. */
function spline(pts: Pt[], samples = 24): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < samples; s++) {
      const t = s / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const MAIN = spline([
  { x: -200, y: 1150 },
  { x: 400, y: 1000 },
  { x: 800, y: 1150 },
  { x: 1250, y: 900 },
  { x: 1600, y: 950 },
  { x: 2000, y: 760 },
  { x: 2450, y: 900 },
  { x: 2900, y: 700 },
  { x: 3400, y: 820 },
]);
const BRANCH = spline([
  { x: 1250, y: 900 },
  { x: 1180, y: 600 },
  { x: 1400, y: 360 },
  { x: 1300, y: -100 },
]);
const BRANCH2 = spline([
  { x: 2000, y: 760 },
  { x: 2150, y: 1150 },
  { x: 1950, y: 1500 },
  { x: 2100, y: 1950 },
]);

/** A point a fraction `u` (0–1) along the main path. */
export function pathAt(u: number): Pt & { angle: number } {
  const i = Math.min(MAIN.length - 2, Math.max(0, Math.floor(u * (MAIN.length - 1))));
  const f = u * (MAIN.length - 1) - i;
  const a = MAIN[i];
  const b = MAIN[i + 1];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
}

const poly = (pts: Pt[]) => pts.map((p) => `${p.x},${p.y}`).join(' ');

const TREES = Array.from({ length: 46 }, (_, i) => ({ x: rnd(i + 1) * WORLD_W, y: rnd(i + 70) * WORLD_H, r: 50 + rnd(i + 140) * 60 })).filter((t) => {
  // keep trees off the paths and the pond
  const near = [...MAIN, ...BRANCH, ...BRANCH2].some((p) => Math.hypot(p.x - t.x, p.y - t.y) < t.r + 70);
  const pond = Math.hypot(t.x - 700, t.y - 520) < 330;
  return !near && !pond;
});

/** Coin spots along the main path (fractions). */
export const COIN_SPOTS = [0.16, 0.24, 0.33, 0.47, 0.58, 0.7, 0.82];

export const ParkMap: React.FC<{
  night?: number; // 0 = day, 1 = night (blends the palette)
  frame: number;
  hideCoins?: number[]; // indexes of COIN_SPOTS already collected
  showVaults?: boolean;
  stillCoin?: number; // index of a coin drawn without spin/bob (the camera dives into it)
}> = ({ night = 0, frame, hideCoins = [], showVaults = true, stillCoin = -1 }) => {
  const mix = (day: string, nite: string) => (night <= 0 ? day : night >= 1 ? nite : night > 0.5 ? nite : day);
  return (
    <g>
      <rect x={-3000} y={-3000} width={WORLD_W + 6000} height={WORLD_H + 6000} fill={mix(P.grass, P.nightGrass)} />
      {/* soft lawn patches */}
      {Array.from({ length: 14 }, (_, i) => (
        <ellipse key={i} cx={rnd(i + 400) * WORLD_W} cy={rnd(i + 500) * WORLD_H} rx={220 + rnd(i + 600) * 260} ry={140 + rnd(i + 700) * 160} fill={mix('#8EE065', '#1A3460')} />
      ))}
      {/* pond */}
      <path d="M 460 420 Q 560 260 780 300 Q 1010 340 980 540 Q 950 760 720 740 Q 470 720 440 580 Q 420 500 460 420 Z" fill={mix(P.water, '#1E3A8A')} />
      <path d="M 560 470 Q 650 420 760 450" stroke="#fff" strokeOpacity={0.5} strokeWidth={10} fill="none" strokeLinecap="round" />
      {/* paths: edge then fill */}
      {[MAIN, BRANCH, BRANCH2].map((pts, i) => (
        <g key={i}>
          <polyline points={poly(pts)} fill="none" stroke={mix(P.pathEdge, '#20345C')} strokeWidth={i === 0 ? 120 : 92} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={poly(pts)} fill="none" stroke={mix(P.path, P.nightPath)} strokeWidth={i === 0 ? 96 : 70} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={poly(pts)} fill="none" stroke={mix('#FFF1D0', '#3B5A94')} strokeWidth={6} strokeDasharray="2 40" strokeLinecap="round" opacity={0.8} />
        </g>
      ))}
      {/* trees (top-down blobs with a highlight) */}
      {TREES.map((t, i) => (
        <g key={i}>
          <circle cx={t.x + 14} cy={t.y + 18} r={t.r} fill="rgba(0,0,0,0.14)" />
          <circle cx={t.x} cy={t.y} r={t.r} fill={mix(i % 3 === 0 ? P.grassDark : P.grassDeep, '#12305A')} />
          <circle cx={t.x - t.r * 0.25} cy={t.y - t.r * 0.25} r={t.r * 0.45} fill={mix('#9BE36B', '#1E4277')} opacity={0.8} />
        </g>
      ))}
      {showVaults && (
        <>
          <VaultIcon x={1180} y={600} s={1.1} />
          <VaultIcon x={2550} y={1250} s={1.1} />
        </>
      )}
      {COIN_SPOTS.map((u, i) => {
        if (hideCoins.includes(i)) return null;
        const p = pathAt(u);
        const still = i === stillCoin;
        const bob = still ? 0 : Math.sin(frame / 8 + i) * 6;
        return (
          <g key={i}>
            <Coin x={p.x} y={p.y - 10 + bob} r={34} kind={i % 3 === 2 ? 'gold' : i % 3 === 1 ? 'silver' : 'bronze'} spin={still ? 0 : frame / 12 + i} />
            <Sparkle x={p.x + 28} y={p.y - 46 + bob} s={0.5 + 0.4 * Math.max(0, Math.sin(frame / 6 + i * 2))} />
          </g>
        );
      })}
    </g>
  );
};

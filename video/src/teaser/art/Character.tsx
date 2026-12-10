import React from 'react';
import { P } from '../lib';

/**
 * Flat, geometric cartoon person (no outlines), drawn with the origin at the feet.
 * Height ≈ 330 units at scale 1. Every limb is a separate rotatable part so code can animate poses.
 */
export interface Look {
  skin: string;
  shirt: string;
  pants: string;
  shoes?: string;
  hair: 'puff' | 'swoop' | 'hood' | 'bun' | 'short';
  hairColor?: string;
  accent?: string; // headband / hood rim
  backpack?: string;
  /** a bandit eye mask (Heist crew); the eyes are drawn on top of it */
  mask?: string;
}

export interface Pose {
  legL?: number; // degrees, + = forward swing
  legR?: number;
  armL?: number; // + = forward
  armR?: number;
  bob?: number; // body offset (negative = up)
  lean?: number; // whole-body lean, degrees forward
  look?: [number, number]; // pupil offset −1..1
  mouth?: 'smile' | 'open' | 'grin' | 'o' | 'flat' | 'sly';
  brows?: 'up' | 'down' | 'worried' | 'flat';
  eyes?: 'open' | 'closed' | 'sly' | 'wide';
  squash?: [number, number];
  headTilt?: number;
}

export const LOOKS: Record<string, Look> = {
  runner: { skin: P.skin1, shirt: P.gold, pants: '#2563EB', shoes: '#1E293B', hair: 'puff', hairColor: '#1F1A17', accent: P.crimson, backpack: '#EC4899' },
  ben: { skin: P.skin2, shirt: P.mint, pants: '#334155', shoes: '#0F172A', hair: 'swoop', hairColor: '#F97316' },
  chi: { skin: '#E8B48F', shirt: P.violet, pants: '#0EA5E9', shoes: '#1E293B', hair: 'bun', hairColor: '#111827' },
  hunter: { skin: P.skin3, shirt: P.crimson, pants: '#1E293B', shoes: '#0F172A', hair: 'hood', hairColor: '#111827', accent: P.crimsonDeep },
  // Heist: the Runner crew wears bandit masks; a second Hunter in a darker hood
  miaHeist: { skin: P.skin1, shirt: P.gold, pants: '#2563EB', shoes: '#1E293B', hair: 'puff', hairColor: '#1F1A17', accent: P.crimson, backpack: '#EC4899', mask: '#1F2937' },
  benHeist: { skin: P.skin2, shirt: P.mint, pants: '#334155', shoes: '#0F172A', hair: 'swoop', hairColor: '#F97316', mask: '#1F2937' },
  chiHeist: { skin: '#E8B48F', shirt: P.violet, pants: '#0EA5E9', shoes: '#1E293B', hair: 'bun', hairColor: '#111827', mask: '#1F2937' },
  hunter2: { skin: P.skin2, shirt: '#BE123C', pants: '#0F172A', shoes: '#0F172A', hair: 'hood', hairColor: '#111827', accent: '#881337' },
};

const Limb: React.FC<{ x: number; y: number; angle: number; len: number; w: number; color: string; end?: string; endR?: number; sleeve?: string }> = ({
  x,
  y,
  angle,
  len,
  w,
  color,
  end,
  endR = 0,
  sleeve,
}) => (
  <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <rect x={-w / 2} y={0} width={w} height={len} rx={w / 2} fill={color} />
    {sleeve && <rect x={-w / 2 - 2} y={-4} width={w + 4} height={len * 0.42} rx={(w + 4) / 2} fill={sleeve} />}
    {end && <circle cx={0} cy={len} r={endR} fill={end} />}
  </g>
);

export const Character: React.FC<{ look: Look; pose?: Pose; x?: number; y?: number; scale?: number; flip?: boolean }> = ({
  look,
  pose = {},
  x = 0,
  y = 0,
  scale = 1,
  flip = false,
}) => {
  const { legL = 0, legR = 0, armL = 0, armR = 0, bob = 0, lean = 0, look: eye = [0.3, 0], mouth = 'smile', brows = 'flat', eyes = 'open', squash = [1, 1], headTilt = 0 } = pose;
  const shoes = look.shoes ?? '#1E293B';
  const hc = look.hairColor ?? '#1F1A17';
  const px = eye[0] * 6;
  const py = eye[1] * 6;

  const browAngle = brows === 'down' ? 14 : brows === 'up' ? -10 : brows === 'worried' ? -18 : 0;
  const browY = brows === 'up' ? -300 : brows === 'worried' ? -298 : -294;

  return (
    <g transform={`translate(${x} ${y}) scale(${(flip ? -1 : 1) * scale} ${scale})`}>
      {/* ground shadow */}
      <ellipse cx={0} cy={4} rx={70} ry={12} fill="rgba(0,0,0,0.16)" />
      <g transform={`scale(${squash[0]} ${squash[1]}) rotate(${lean} 0 -100) translate(0 ${bob})`}>
        {/* back arm + leg */}
        <Limb x={-14} y={-102} angle={-legR} len={78} w={32} color={look.pants} end={shoes} endR={0} />
        <g transform={`translate(-14 -102) rotate(${-legR}) translate(0 78)`}>
          <ellipse cx={10} cy={2} rx={26} ry={13} fill={shoes} />
        </g>
        {look.backpack && <rect x={-86} y={-196} width={44} height={84} rx={18} fill={look.backpack} />}
        <Limb x={-40} y={-182} angle={-armR} len={88} w={28} color={look.skin} sleeve={look.shirt} end={look.skin} endR={16} />
        {/* torso */}
        <rect x={-58} y={-206} width={116} height={118} rx={46} fill={look.shirt} />
        {look.hair === 'hood' && <path d="M -58 -150 Q 0 -120 58 -150 L 58 -130 Q 0 -100 -58 -130 Z" fill={look.accent} opacity={0.6} />}
        <rect x={-54} y={-118} width={108} height={34} rx={16} fill={look.pants} />
        {/* front leg */}
        <Limb x={14} y={-102} angle={-legL} len={78} w={32} color={look.pants} />
        <g transform={`translate(14 -102) rotate(${-legL}) translate(0 78)`}>
          <ellipse cx={10} cy={2} rx={26} ry={13} fill={shoes} />
        </g>
        {/* head */}
        <g transform={`rotate(${headTilt} 0 -210)`}>
          {look.hair === 'hood' && <rect x={-80} y={-352} width={160} height={162} rx={68} fill={look.shirt} />}
          {look.hair === 'bun' && <circle cx={0} cy={-352} r={30} fill={hc} />}
          {look.hair === 'puff' && (
            <g fill={hc}>
              <circle cx={-46} cy={-318} r={36} />
              <circle cx={0} cy={-338} r={44} />
              <circle cx={46} cy={-318} r={36} />
              <circle cx={58} cy={-286} r={26} />
              <circle cx={-58} cy={-286} r={26} />
            </g>
          )}
          <rect x={-62} y={-332} width={124} height={132} rx={50} fill={look.skin} />
          {look.hair === 'hood' && <rect x={-62} y={-332} width={124} height={20} rx={10} fill={look.accent} opacity={0.9} />}
          {look.hair === 'swoop' && <path d="M -64 -282 Q -70 -350 0 -350 Q 70 -352 70 -300 Q 30 -322 -10 -300 Q -40 -286 -64 -282 Z" fill={hc} />}
          {look.hair === 'short' && <path d="M -64 -290 Q -64 -346 0 -346 Q 64 -346 64 -290 Q 30 -312 -64 -290 Z" fill={hc} />}
          {look.hair === 'bun' && <path d="M -64 -280 Q -66 -344 0 -344 Q 66 -344 64 -280 Q 50 -320 0 -318 Q -50 -320 -64 -280 Z" fill={hc} />}
          {look.hair === 'puff' && look.accent && <rect x={-66} y={-318} width={132} height={18} rx={9} fill={look.accent} />}
          {look.mask && (
            <g>
              <path d="M 62 -272 Q 92 -284 100 -262 Q 84 -262 62 -256 Z" fill={look.mask} />
              <rect x={-68} y={-292} width={136} height={46} rx={22} fill={look.mask} />
            </g>
          )}
          {/* eyes */}
          {[-24, 26].map((ex) => (
            <g key={ex}>
              {eyes === 'closed' ? (
                <path d={`M ${ex - 14} -266 Q ${ex} -256 ${ex + 14} -266`} stroke="#1F1A17" strokeWidth={6} fill="none" strokeLinecap="round" />
              ) : (
                <>
                  <ellipse cx={ex} cy={-268} rx={eyes === 'wide' ? 20 : 17} ry={eyes === 'wide' ? 23 : 20} fill="#fff" />
                  <circle cx={ex + px} cy={-266 + py} r={eyes === 'wide' ? 8 : 9.5} fill="#1F1A17" />
                  <circle cx={ex + px + 3} cy={-270 + py} r={3} fill="#fff" />
                  {eyes === 'sly' && <rect x={ex - 20} y={-292} width={40} height={20} fill={look.skin} transform={`rotate(${ex < 0 ? 12 : -12} ${ex} -276)`} />}
                </>
              )}
            </g>
          ))}
          {/* brows */}
          {[-24, 26].map((ex) => (
            <rect key={ex} x={ex - 15} y={browY} width={30} height={8} rx={4} fill={hc === '#F97316' ? '#C2410C' : '#1F1A17'} transform={`rotate(${ex < 0 ? browAngle : -browAngle} ${ex} ${browY + 4})`} />
          ))}
          {/* nose */}
          <rect x={-8} y={-252} width={16} height={18} rx={8} fill="rgba(0,0,0,0.12)" />
          {/* mouth */}
          {mouth === 'smile' && <path d="M -20 -226 Q 0 -210 20 -226" stroke="#7C2D12" strokeWidth={6} fill="none" strokeLinecap="round" />}
          {mouth === 'flat' && <rect x={-14} y={-226} width={28} height={6} rx={3} fill="#7C2D12" />}
          {mouth === 'o' && <ellipse cx={0} cy={-222} rx={9} ry={11} fill="#7C2D12" />}
          {mouth === 'open' && (
            <g>
              <path d="M -24 -230 Q 0 -230 24 -230 Q 22 -200 0 -200 Q -22 -200 -24 -230 Z" fill="#7C1D1D" />
              <ellipse cx={0} cy={-207} rx={12} ry={6} fill="#F87171" />
            </g>
          )}
          {(mouth === 'grin' || mouth === 'sly') && (
            <g>
              <path d={mouth === 'sly' ? 'M -26 -232 Q 4 -226 30 -238 Q 26 -210 0 -212 Q -20 -214 -26 -232 Z' : 'M -28 -232 L 28 -232 Q 24 -204 0 -204 Q -24 -204 -28 -232 Z'} fill="#7C1D1D" />
              <path d={mouth === 'sly' ? 'M -24 -231 Q 4 -226 28 -236 L 26 -228 Q 2 -220 -22 -226 Z' : 'M -26 -231 L 26 -231 L 24 -223 L -24 -223 Z'} fill="#fff" />
            </g>
          )}
          {/* cheeks */}
          <circle cx={-44} cy={-238} r={9} fill="rgba(244,63,94,0.22)" />
          <circle cx={46} cy={-238} r={9} fill="rgba(244,63,94,0.22)" />
        </g>
        {/* front arm */}
        <Limb x={40} y={-182} angle={-armL} len={88} w={28} color={look.skin} sleeve={look.shirt} end={look.skin} endR={16} />
      </g>
    </g>
  );
};

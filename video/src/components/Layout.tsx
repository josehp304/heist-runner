import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { useGlide } from '../anim';
import { SCREEN_RATIO } from '../theme';
import { Phone } from './Devices';

/** Outer size of a <Phone> with screen height `h` (matches the padding in Devices.tsx). */
export const phoneSize = (h: number) => {
  const pad = h * 0.016;
  return { w: h / SCREEN_RATIO + pad * 2, h: h + pad * 2, pad };
};

/** Scene px of a point given in screen-relative coordinates (0–1) of a phone centred at (cx, cy). */
export const screenPoint = (cx: number, cy: number, h: number, x: number, y: number) => {
  const s = phoneSize(h);
  return { x: cx - s.w / 2 + s.pad + x * (s.w - s.pad * 2), y: cy - s.h / 2 + s.pad + y * h };
};

/**
 * A phone centred at (cx, cy) that glides in from an offset, with a gentle idle float.
 * `swap` cross-fades to a second capture at frame `swapAt` (a screen "transformation").
 */
export const PhoneAt: React.FC<{
  cx: number;
  cy: number;
  h?: number;
  src: string;
  swap?: { src: string; at: number };
  from?: { x?: number; y?: number; rotate?: number; scale?: number };
  rotate?: number;
  rotateY?: number;
  delay?: number;
  zoom?: number;
  focus?: { x: number; y: number };
  zoomAt?: number;
  glow?: string;
  float?: boolean;
  children?: React.ReactNode;
}> = ({ cx, cy, h = 820, src, swap, from = { y: 140 }, rotate = 0, rotateY = 0, delay = 0, zoom = 1, focus, zoomAt = 30, glow, float = true, children }) => {
  const f = useCurrentFrame();
  const t = useGlide(delay, 32);
  const z = useGlide(zoomAt, 40);
  const s = phoneSize(h);
  const bob = float ? Math.sin((f + delay * 7) / 38) * 6 : 0;
  const x = interpolate(t, [0, 1], [from.x ?? 0, 0]);
  const y = interpolate(t, [0, 1], [from.y ?? 0, 0]) + bob;
  const r = interpolate(t, [0, 1], [from.rotate ?? rotate, rotate]);
  const sc = interpolate(t, [0, 1], [from.scale ?? 1, 1]);
  const swapT = swap ? interpolate(f, [swap.at, swap.at + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  const zoomNow = interpolate(z, [0, 1], [1, zoom]);
  return (
    <div
      style={{
        position: 'absolute',
        left: cx - s.w / 2,
        top: cy - s.h / 2,
        transform: `perspective(2200px) translate(${x}px, ${y}px) rotate(${r}deg) rotateY(${rotateY}deg) scale(${sc})`,
        opacity: Math.min(1, t * 1.6),
      }}
    >
      <Phone src={src} height={h} zoom={zoomNow} focus={focus} glow={glow}>
        {swap && (
          <Img
            src={staticFile(swap.src)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: swapT, transform: `scale(${zoomNow})`, transformOrigin: focus ? `${focus.x * 100}% ${focus.y * 100}%` : 'center' }}
          />
        )}
        {children}
      </Phone>
    </div>
  );
};

/** Left-aligned text column used by most feature scenes. */
export const TextBlock: React.FC<{ x: number; y: number; width?: number; children: React.ReactNode }> = ({ x, y, width = 760, children }) => (
  <div style={{ position: 'absolute', left: x, top: y, width, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 26 }}>{children}</div>
);

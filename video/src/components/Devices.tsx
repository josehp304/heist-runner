import { Img, staticFile } from 'remotion';
import { C, SCREEN_RATIO } from '../theme';

/**
 * A clean, generic phone frame around a real app capture (video/public/ui/*.png).
 * `zoom` scales the screen content around `focus` (0–1 coordinates of the capture) without
 * moving the frame, for "look here" moments.
 */
export const Phone: React.FC<{
  src: string;
  height?: number; // screen height in px
  zoom?: number;
  focus?: { x: number; y: number };
  glow?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode; // overlays drawn on the screen (screen-relative %, clipped to it)
}> = ({ src, height = 820, zoom = 1, focus = { x: 0.5, y: 0.5 }, glow, style, children }) => {
  const sw = height / SCREEN_RATIO;
  const pad = height * 0.016;
  return (
    <div
      style={{
        position: 'relative',
        width: sw + pad * 2,
        height: height + pad * 2,
        padding: pad,
        borderRadius: height * 0.075,
        background: 'linear-gradient(145deg, #3a4356 0%, #151c2b 45%, #0b111c 100%)',
        boxShadow: `0 ${height * 0.05}px ${height * 0.12}px rgba(0,0,0,0.55), inset 0 0 0 2px rgba(255,255,255,0.10)${
          glow ? `, 0 0 ${height * 0.12}px ${glow}55` : ''
        }`,
        ...style,
      }}
    >
      {/* side buttons */}
      <div style={{ position: 'absolute', right: -3, top: height * 0.22, width: 4, height: height * 0.1, borderRadius: 3, background: '#2a3242' }} />
      <div style={{ position: 'absolute', left: -3, top: height * 0.18, width: 4, height: height * 0.06, borderRadius: 3, background: '#2a3242' }} />
      <div style={{ position: 'absolute', left: -3, top: height * 0.27, width: 4, height: height * 0.06, borderRadius: 3, background: '#2a3242' }} />
      <div style={{ position: 'relative', width: sw, height, borderRadius: height * 0.06, overflow: 'hidden', background: C.ink2 }}>
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            transform: `scale(${zoom})`,
            transformOrigin: `${focus.x * 100}% ${focus.y * 100}%`,
          }}
        />
        {children}
      </div>
    </div>
  );
};

/** A slim display for the TV/projector view captures (16:9, 1920×1080). */
export const Monitor: React.FC<{ src: string; width?: number; style?: React.CSSProperties }> = ({ src, width = 1100, style }) => {
  const h = (width * 9) / 16;
  return (
    <div style={{ position: 'relative', width: width + 28, ...style }}>
      <div
        style={{
          padding: 14,
          borderRadius: 26,
          background: 'linear-gradient(145deg, #2c3446, #0d131f)',
          boxShadow: '0 50px 120px rgba(0,0,0,0.55), inset 0 0 0 2px rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ width, height: h, borderRadius: 14, overflow: 'hidden', background: C.ink2 }}>
          <Img src={staticFile(src)} style={{ width: '100%', height: '100%' }} />
        </div>
      </div>
      <div style={{ margin: '0 auto', width: 160, height: 46, background: 'linear-gradient(180deg, #1c2333, #0d131f)', clipPath: 'polygon(18% 0, 82% 0, 100% 100%, 0 100%)' }} />
      <div style={{ margin: '0 auto', width: 300, height: 12, borderRadius: 8, background: '#1c2333' }} />
    </div>
  );
};

/** A floating card for flat images such as the share card. */
export const Card: React.FC<{ src: string; width: number; ratio: number; style?: React.CSSProperties }> = ({ src, width, ratio, style }) => (
  <div style={{ width, height: width * ratio, borderRadius: width * 0.06, overflow: 'hidden', boxShadow: '0 40px 100px rgba(0,0,0,0.55)', ...style }}>
    <Img src={staticFile(src)} style={{ width: '100%', height: '100%' }} />
  </div>
);

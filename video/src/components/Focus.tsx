import { interpolate } from 'remotion';
import { useGlide, usePop } from '../anim';
import { C, fontFamily } from '../theme';

/**
 * A soft spotlight ring drawn on top of a phone screen, in screen-relative coordinates (0–1).
 * Place inside <Phone> as a child.
 */
export const Spot: React.FC<{ x: number; y: number; r: number; color?: string; delay?: number }> = ({ x, y, r, color = C.gold, delay = 0 }) => {
  const t = usePop(delay);
  return (
    <div
      style={{
        position: 'absolute',
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        width: `${r * 200}%`,
        aspectRatio: '1',
        transform: `translate(-50%, -50%) scale(${interpolate(t, [0, 1], [1.6, 1])})`,
        borderRadius: '50%',
        border: `4px solid ${color}`,
        boxShadow: `0 0 0 9999px rgba(2,6,23,${0.45 * Math.min(1, t)}), 0 0 30px ${color}`,
        opacity: Math.min(1, t),
        pointerEvents: 'none',
      }}
    />
  );
};

/** A callout label with a leader line, positioned in scene px. `side` decides where the line points. */
export const Callout: React.FC<{
  x: number;
  y: number;
  text: string;
  icon?: string;
  color?: string;
  side?: 'left' | 'right';
  line?: number;
  delay?: number;
}> = ({ x, y, text, icon, color = C.gold, side = 'right', line = 90, delay = 0 }) => {
  const t = usePop(delay);
  const g = useGlide(delay, 18);
  const dir = side === 'right' ? 1 : -1;
  return (
    <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: -9, top: -9, width: 18, height: 18, borderRadius: 18, background: color, boxShadow: `0 0 18px ${color}`, transform: `scale(${t})` }} />
      <div
        style={{
          position: 'absolute',
          top: -1.5,
          left: dir > 0 ? 0 : -line * g,
          width: line * g,
          height: 3,
          background: color,
          borderRadius: 3,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: -34,
          ...(dir > 0 ? { left: line + 12 } : { right: line + 12 }),
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '14px 22px',
          borderRadius: 18,
          background: 'rgba(15,23,42,0.9)',
          border: `1.5px solid ${color}66`,
          boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
          fontFamily,
          fontWeight: 900,
          fontSize: 28,
          color: C.text,
          whiteSpace: 'nowrap',
          opacity: Math.min(1, t * 1.3),
          transform: `scale(${interpolate(t, [0, 1], [0.7, 1])})`,
          transformOrigin: dir > 0 ? 'left center' : 'right center',
        }}
      >
        {icon && <span style={{ fontSize: 30 }}>{icon}</span>}
        {text}
      </div>
    </div>
  );
};

/** Big number that counts up. */
export const CountUp: React.FC<{ to: number; delay?: number; suffix?: string; decimals?: number; style?: React.CSSProperties }> = ({
  to,
  delay = 0,
  suffix = '',
  decimals = 0,
  style,
}) => {
  const t = useGlide(delay, 45);
  const v = to * t;
  return (
    <span style={{ fontFamily, fontVariantNumeric: 'tabular-nums', ...style }}>
      {v.toFixed(decimals)}
      {suffix}
    </span>
  );
};

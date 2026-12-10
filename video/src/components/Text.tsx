import { interpolate } from 'remotion';
import { useGlide, usePop } from '../anim';
import { C, fontFamily } from '../theme';

/**
 * Kinetic headline: words rise, unblur and fade in one after another.
 * Wrap words in **double asterisks** to colour them with `accent`.
 */
export const Headline: React.FC<{
  text: string;
  delay?: number;
  size?: number;
  accent?: string;
  align?: 'left' | 'center';
  stagger?: number;
  style?: React.CSSProperties;
}> = ({ text, delay = 0, size = 84, accent = C.gold, align = 'left', stagger = 3, style }) => {
  const words = text.split(' ');
  let hi = false;
  return (
    <div
      style={{
        fontFamily,
        fontWeight: 900,
        fontSize: size,
        lineHeight: 1.05,
        letterSpacing: '-0.02em',
        color: C.text,
        textAlign: align,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: align === 'center' ? 'center' : 'flex-start',
        columnGap: size * 0.26,
        ...style,
      }}
    >
      {words.map((w, i) => {
        const starts = w.startsWith('**');
        const ends = w.endsWith('**');
        if (starts) hi = true;
        const color = hi ? accent : undefined;
        if (ends) hi = false;
        return <Word key={i} word={w.replace(/\*\*/g, '')} delay={delay + i * stagger} color={color} />;
      })}
    </div>
  );
};

const Word: React.FC<{ word: string; delay: number; color?: string }> = ({ word, delay, color }) => {
  const t = useGlide(delay, 22);
  return (
    <span
      style={{
        display: 'inline-block',
        color,
        opacity: t,
        transform: `translateY(${interpolate(t, [0, 1], [0.5, 0])}em)`,
        filter: `blur(${interpolate(t, [0, 1], [10, 0])}px)`,
      }}
    >
      {word}
    </span>
  );
};

/** Small pill label above a headline, e.g. "FOR RUNNERS". */
export const Eyebrow: React.FC<{ text: string; color?: string; delay?: number }> = ({ text, color = C.gold, delay = 0 }) => {
  const t = useGlide(delay, 20);
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 20px',
        borderRadius: 999,
        background: `${color}1f`,
        border: `1.5px solid ${color}66`,
        color,
        fontFamily,
        fontWeight: 900,
        fontSize: 22,
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
        opacity: t,
        transform: `translateY(${(1 - t) * 16}px)`,
      }}
    >
      <span style={{ width: 9, height: 9, borderRadius: 9, background: color, boxShadow: `0 0 12px ${color}` }} />
      {text}
    </div>
  );
};

/** Supporting line under a headline. */
export const Sub: React.FC<{ text: string; delay?: number; size?: number; style?: React.CSSProperties }> = ({ text, delay = 0, size = 32, style }) => {
  const t = useGlide(delay, 24);
  return (
    <div
      style={{
        fontFamily,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1.35,
        color: C.muted,
        opacity: t,
        transform: `translateY(${(1 - t) * 18}px)`,
        ...style,
      }}
    >
      {text}
    </div>
  );
};

/** A chip like the game's chunky buttons; pops in. */
export const Chip: React.FC<{ icon?: string; text: string; color?: string; delay?: number; style?: React.CSSProperties }> = ({
  icon,
  text,
  color = C.gold,
  delay = 0,
  style,
}) => {
  const t = usePop(delay);
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '16px 24px',
        borderRadius: 20,
        background: 'rgba(15,23,42,0.82)',
        border: `1.5px solid ${color}55`,
        boxShadow: `0 6px 0 ${color}55, 0 18px 40px rgba(0,0,0,0.45)`,
        fontFamily,
        fontWeight: 900,
        fontSize: 28,
        color: C.text,
        whiteSpace: 'nowrap',
        opacity: Math.min(1, t * 1.4),
        transform: `scale(${interpolate(t, [0, 1], [0.6, 1])})`,
        ...style,
      }}
    >
      {icon && <span style={{ fontSize: 30 }}>{icon}</span>}
      {text}
    </div>
  );
};

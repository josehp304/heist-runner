import { useEffect, useState } from 'react';

/** Pip, the fox explorer. Mood changes the face. */
export function Pip({ mood = 'happy', size = 120 }: { mood?: 'happy' | 'cheer' | 'worried' | 'sleep'; size?: number }) {
  const eyes =
    mood === 'sleep' ? (
      <>
        <path d="M44 60q6 4 12 0" stroke="#1f2937" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M64 60q6 4 12 0" stroke="#1f2937" strokeWidth="4" fill="none" strokeLinecap="round" />
      </>
    ) : mood === 'cheer' ? (
      <>
        <path d="M43 62q7-9 14 0" stroke="#1f2937" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <path d="M63 62q7-9 14 0" stroke="#1f2937" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      </>
    ) : (
      <>
        <circle cx="50" cy="60" r="6" fill="#1f2937" />
        <circle cx="70" cy="60" r="6" fill="#1f2937" />
        <circle cx="52" cy="58" r="2" fill="#fff" />
        <circle cx="72" cy="58" r="2" fill="#fff" />
      </>
    );
  const mouth =
    mood === 'worried' ? (
      <path d="M53 80q7-5 14 0" stroke="#1f2937" strokeWidth="4" fill="none" strokeLinecap="round" />
    ) : (
      <path d="M52 76q8 8 16 0" stroke="#1f2937" strokeWidth="4" fill={mood === 'cheer' ? '#be123c' : 'none'} strokeLinecap="round" />
    );
  return (
    <svg className="pip" width={size} height={size} viewBox="0 0 120 120" aria-label="Pip the fox">
      <ellipse cx="60" cy="112" rx="30" ry="5" fill="rgba(0,0,0,0.15)" />
      {/* backpack */}
      <rect x="84" y="62" width="22" height="30" rx="8" fill="#CE82FF" stroke="#A568CC" strokeWidth="3" />
      {/* ears */}
      <path d="M28 40 L38 10 L54 34 Z" fill="#F97316" stroke="#c2410c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M92 40 L82 10 L66 34 Z" fill="#F97316" stroke="#c2410c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M36 32 L39 20 L46 30 Z" fill="#fff1e6" />
      <path d="M84 32 L81 20 L74 30 Z" fill="#fff1e6" />
      {/* head/body */}
      <circle cx="60" cy="66" r="40" fill="#F97316" stroke="#c2410c" strokeWidth="3" />
      <path d="M30 74 Q60 112 90 74 Q76 92 60 92 Q44 92 30 74 Z" fill="#fff1e6" />
      {eyes}
      <ellipse cx="60" cy="70" rx="5" ry="3.5" fill="#1f2937" />
      {mouth}
      {(mood === 'worried') && <path d="M88 44q4 6 0 10q-4-4 0-10z" fill="#38bdf8" />}
      <circle cx="40" cy="74" r="5" fill="#fb7185" opacity="0.5" />
      <circle cx="80" cy="74" r="5" fill="#fb7185" opacity="0.5" />
    </svg>
  );
}

export function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <div className="avatar" style={{ background: color, width: size, height: size, fontSize: size * 0.45 }}>
      {(name || '?').slice(0, 1).toUpperCase()}
    </div>
  );
}

/** Rolls a number up to its new value. */
export function Counter({ value, duration = 600 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const from = shown;
    if (from === value) return;
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const f = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - f, 3);
      setShown(Math.round(from + (value - from) * e));
      if (f < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span className="num">{shown}</span>;
}

export function Confetti({ count = 80 }: { count?: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.8,
      dur: 2.2 + Math.random() * 1.8,
      color: ['#FFC800', '#58CC02', '#CE82FF', '#FF4B4B', '#1CB0F6'][i % 5],
      rot: Math.random() * 360,
    })),
  );
  return (
    <div className="confetti">
      {pieces.map((p, i) => (
        <i key={i} style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, transform: `rotate(${p.rot}deg)` }} />
      ))}
    </div>
  );
}

export const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

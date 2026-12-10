import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Pip } from '../../../app/src/components/bits';
import { useGlide, usePop } from '../anim';
import { Background } from '../components/Background';
import { Chip, Headline } from '../components/Text';
import { C, fontFamily } from '../theme';
import type { SceneSpec } from '../storyboard';

export const Outro: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const pip = usePop(6);
  const url = useGlide(40, 26);
  return (
    <AbsoluteFill>
      <Background rings={{ x: 960, y: 300, color: C.gold }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <div style={{ transform: `scale(${pip}) translateY(${Math.sin(f / 14) * 6}px)` }}>
          <Pip mood="cheer" size={190} />
        </div>
        <Headline text={spec.copy.title} size={130} align="center" delay={12} stagger={5} />
        <Headline text={spec.copy.cta} size={52} align="center" delay={28} style={{ color: '#CBD5E1', fontWeight: 800 }} />
        <div
          style={{
            marginTop: 30,
            padding: '20px 40px',
            borderRadius: 999,
            background: C.gold,
            color: '#3B2A00',
            fontFamily,
            fontWeight: 900,
            fontSize: 40,
            boxShadow: `0 8px 0 ${C.goldEdge}, 0 30px 60px rgba(255,184,0,0.35)`,
            opacity: url,
            transform: `translateY(${interpolate(url, [0, 1], [30, 0])}px) scale(${interpolate(url, [0, 1], [0.9, 1])})`,
          }}
        >
          {spec.copy.url}
        </div>
        <div style={{ display: 'flex', gap: 16, marginTop: 44 }}>
          <Chip icon="💰" text="Collect" delay={64} />
          <Chip icon="🏦" text="Bank" color={C.mint} delay={70} />
          <Chip icon="📡" text="Ping" color={C.violet} delay={76} />
          <Chip icon="🎯" text="Tag" color={C.crimson} delay={82} />
          <Chip icon="🔥" text="Frenzy" color="#F97316" delay={88} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

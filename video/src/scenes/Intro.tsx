import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
// The real mascot component from the app (pure SVG), so the video uses the same character.
import { Pip } from '../../../app/src/components/bits';
import { usePop, useProgress } from '../anim';
import { Background } from '../components/Background';
import { Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

export const Intro: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const pip = usePop(4);
  const drift = useProgress(0, spec.frames); // slow push-in over the whole scene
  return (
    <AbsoluteFill>
      <Background rings={{ x: 960, y: 330, color: C.gold }} />
      <AbsoluteFill style={{ transform: `scale(${interpolate(drift, [0, 1], [1, 1.06])})`, alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ transform: `scale(${pip}) translateY(${Math.sin(f / 14) * 6}px)`, marginBottom: 10 }}>
          <Pip mood="cheer" size={230} />
        </div>
        <Headline text={spec.copy.title} size={150} align="center" delay={12} stagger={5} style={{ letterSpacing: '-0.03em' }} />
        <div style={{ height: 22 }} />
        <Headline text={spec.copy.tagline} size={58} align="center" delay={30} stagger={3} accent={C.gold} style={{ color: '#CBD5E1', fontWeight: 800 }} />
        <div style={{ height: 30 }} />
        <Sub text="A real-world GPS chase game" delay={48} size={28} style={{ letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 900 }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

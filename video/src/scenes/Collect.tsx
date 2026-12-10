import { AbsoluteFill } from 'remotion';
import { Background } from '../components/Background';
import { Callout } from '../components/Focus';
import { PhoneAt, screenPoint, TextBlock } from '../components/Layout';
import { Chip, Eyebrow, Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

const PHONE = { cx: 1340, cy: 540, h: 820 };

export const Collect: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const compass = screenPoint(PHONE.cx, PHONE.cy, PHONE.h, 0.2, 0.865);
  return (
    <AbsoluteFill>
      <Background tint={C.gold} tint2={C.violet} />
      <TextBlock x={150} y={230}>
        <Eyebrow text={spec.copy.eyebrow} color={C.gold} delay={4} />
        <Headline text={spec.copy.headline} size={92} delay={8} />
        <Sub text={spec.copy.sub} delay={26} />
        <div style={{ display: 'flex', gap: 16, marginTop: 18 }}>
          <Chip icon="🟠" text={spec.copy.chip1} color="#CD7F32" delay={50} />
          <Chip icon="⚪" text={spec.copy.chip2} color="#CBD5E1" delay={57} />
          <Chip icon="🟡" text={spec.copy.chip3} color={C.gold} delay={64} />
        </div>
      </TextBlock>
      {/* the Runner's map, then the same view after a pickup */}
      <PhoneAt {...PHONE} src="ui/runner-hud.png" swap={{ src: 'ui/runner-collect.png', at: 78 }} from={{ x: 220 }} delay={4} glow={C.gold} />
      <Callout x={compass.x} y={compass.y} text={spec.copy.callout} icon="🧭" side="left" line={110} delay={110} />
    </AbsoluteFill>
  );
};

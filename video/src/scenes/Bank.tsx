import { AbsoluteFill } from 'remotion';
import { Background } from '../components/Background';
import { Callout } from '../components/Focus';
import { PhoneAt, screenPoint, TextBlock } from '../components/Layout';
import { Eyebrow, Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

// Same phone position as Collect, so the dissolve between them reads as one screen changing.
const PHONE = { cx: 1340, cy: 540, h: 820 };

export const Bank: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const banked = screenPoint(PHONE.cx, PHONE.cy, PHONE.h, 0.42, 0.04);
  return (
    <AbsoluteFill>
      <Background tint={C.mint} tint2={C.gold} />
      <TextBlock x={150} y={260}>
        <Eyebrow text={spec.copy.eyebrow} color={C.mint} delay={2} />
        <Headline text={spec.copy.headline} size={88} delay={6} accent={C.mint} />
        <Sub text={spec.copy.sub} delay={24} />
      </TextBlock>
      <PhoneAt {...PHONE} src="ui/runner-banked.png" swap={{ src: 'ui/runner-banked-2.png', at: 90 }} from={{}} delay={0} glow={C.mint} />
      <Callout x={banked.x} y={banked.y} text={spec.copy.callout} icon="🏦" color={C.mint} side="left" line={120} delay={40} />
    </AbsoluteFill>
  );
};

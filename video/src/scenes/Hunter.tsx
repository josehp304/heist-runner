import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Background } from '../components/Background';
import { Callout, Spot } from '../components/Focus';
import { PhoneAt, screenPoint, TextBlock } from '../components/Layout';
import { Eyebrow, Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

const PHONE = { cx: 580, cy: 540, h: 820 };
// where the Hunter's red circle sits in the runner-tagged capture
const RED = { x: 0.425, y: 0.49 };

/** A Runner's view: the Hunter is only a red circle, and the screen pulses red when they are close. */
export const Hunter: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  // anchor on the lower-right edge of the highlight ring, so the label sits under the text column
  const p = screenPoint(PHONE.cx, PHONE.cy, PHONE.h, 0.517, 0.532);
  const pulse = 0.5 + 0.5 * Math.sin(f / 5);
  return (
    <AbsoluteFill>
      <Background tint={C.crimson} tint2={C.violet} />
      <AbsoluteFill style={{ background: `radial-gradient(800px 600px at 30% 50%, rgba(244,63,94,${interpolate(pulse, [0, 1], [0.05, 0.16])}), transparent 70%)` }} />
      <PhoneAt {...PHONE} src="ui/runner-tagged.png" from={{ x: -200 }} delay={4} glow={C.crimson} zoom={1.25} focus={RED} zoomAt={40}>
        <Spot x={RED.x} y={RED.y} r={0.13} color={C.crimson} delay={60} />
      </PhoneAt>
      <Callout x={p.x} y={p.y} text={spec.copy.callout} icon="💓" color={C.crimson} side="right" line={230} delay={78} />
      <TextBlock x={1010} y={120} width={780}>
        <Eyebrow text={spec.copy.eyebrow} color={C.crimson} delay={6} />
        <Headline text={spec.copy.headline} size={92} delay={10} accent={C.crimson} />
        <Sub text={spec.copy.sub} delay={28} />
      </TextBlock>
    </AbsoluteFill>
  );
};

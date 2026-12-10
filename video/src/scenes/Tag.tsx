import { AbsoluteFill } from 'remotion';
import { Background } from '../components/Background';
import { PhoneAt, TextBlock } from '../components/Layout';
import { Eyebrow, Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

/** The Hunter's real tag sheet: "Who did you tag?" with the Runner 8 m away. */
export const Tag: React.FC<{ spec: SceneSpec }> = ({ spec }) => (
  <AbsoluteFill>
    <Background tint={C.crimson} tint2={C.gold} />
    <TextBlock x={150} y={260}>
      <Eyebrow text={spec.copy.eyebrow} color={C.crimson} delay={4} />
      <Headline text={spec.copy.headline} size={92} delay={8} accent={C.crimson} />
      <Sub text={spec.copy.sub} delay={26} />
    </TextBlock>
    <PhoneAt cx={1340} cy={540} h={820} src="ui/hunter-tag-sheet.png" from={{ x: 200 }} delay={4} glow={C.crimson} zoom={1.18} focus={{ x: 0.5, y: 0.86 }} zoomAt={60} />
  </AbsoluteFill>
);

import { AbsoluteFill } from 'remotion';
import { Background, Sonar } from '../components/Background';
import { PhoneAt, TextBlock } from '../components/Layout';
import { Eyebrow, Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

const PHONE = { cx: 580, cy: 540, h: 820 };

/** The Hunter's screen during a ping, with sonar rings radiating from the phone. */
export const Ping: React.FC<{ spec: SceneSpec }> = ({ spec }) => (
  <AbsoluteFill>
    <Background tint={C.violet} tint2={C.crimson} />
    <Sonar x={PHONE.cx} y={PHONE.cy} color={C.violet} period={45} max={1100} />
    <PhoneAt {...PHONE} src="ui/hunter-ping.png" from={{ scale: 0.9, y: 0 }} delay={0} glow={C.violet} zoom={1.3} focus={{ x: 0.55, y: 0.45 }} zoomAt={50} />
    <TextBlock x={1010} y={270} width={780}>
      <Eyebrow text={spec.copy.eyebrow} color={C.violet} delay={6} />
      <Headline text={spec.copy.headline} size={92} delay={10} accent={C.violet} />
      <Sub text={spec.copy.sub} delay={28} />
    </TextBlock>
  </AbsoluteFill>
);

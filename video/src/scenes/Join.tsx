import { AbsoluteFill } from 'remotion';
import { Background } from '../components/Background';
import { PhoneAt, TextBlock } from '../components/Layout';
import { Chip, Eyebrow, Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

export const Join: React.FC<{ spec: SceneSpec }> = ({ spec }) => (
  <AbsoluteFill>
    <Background tint={C.mint} tint2={C.gold} />
    <TextBlock x={150} y={250}>
      <Eyebrow text={spec.copy.eyebrow} color={C.mint} delay={4} />
      <Headline text={spec.copy.headline} size={92} delay={8} accent={C.mint} />
      <Sub text={spec.copy.sub} delay={26} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'flex-start', marginTop: 18 }}>
        <Chip icon="📱" text={spec.copy.chip1} color={C.mint} delay={44} />
        <Chip icon="👥" text={spec.copy.chip2} color={C.gold} delay={52} />
        <Chip icon="🤖" text={spec.copy.chip3} color={C.violet} delay={60} />
      </div>
    </TextBlock>
    <PhoneAt cx={1640} cy={575} h={700} src="ui/home.png" rotate={7} from={{ x: 120, y: 60, rotate: 12 }} delay={20} />
    <PhoneAt cx={1300} cy={540} h={820} src="ui/lobby-host.png" from={{ x: 200, y: 0 }} delay={6} glow={C.mint} />
  </AbsoluteFill>
);

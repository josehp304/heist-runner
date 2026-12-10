import { AbsoluteFill } from 'remotion';
import { Background } from '../components/Background';
import { PhoneAt } from '../components/Layout';
import { Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

/** Three real screens fan out: the Hunter's ping, a Runner collecting, the workout results. */
export const Hook: React.FC<{ spec: SceneSpec }> = ({ spec }) => (
  <AbsoluteFill>
    <Background tint={C.gold} tint2={C.crimson} />
    <div style={{ position: 'absolute', top: 64, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <Headline text={spec.copy.headline} size={70} align="center" delay={4} />
      <Sub text={spec.copy.sub} delay={22} size={30} />
    </div>
    <PhoneAt cx={540} cy={700} h={640} src="ui/hunter-ping.png" rotate={-9} from={{ x: 260, y: 160, rotate: 0 }} delay={14} glow={C.crimson} />
    <PhoneAt cx={1380} cy={700} h={640} src="ui/results-workout.png" rotate={9} from={{ x: -260, y: 160, rotate: 0 }} delay={18} glow={C.mint} />
    <PhoneAt cx={960} cy={680} h={720} src="ui/runner-frenzy.png" from={{ y: 220, scale: 0.9 }} delay={8} glow={C.gold} />
  </AbsoluteFill>
);

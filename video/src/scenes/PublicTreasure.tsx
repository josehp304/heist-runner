import { AbsoluteFill } from 'remotion';
import { Background } from '../components/Background';
import { PhoneAt } from '../components/Layout';
import { Chip, Headline } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

/** Side by side: the Runner sees the public treasure now, the Hunter gets a countdown. */
export const PublicTreasure: React.FC<{ spec: SceneSpec }> = ({ spec }) => (
  <AbsoluteFill>
    <Background tint={C.gold} tint2={C.violet} />
    <div style={{ position: 'absolute', top: 56, left: 0, right: 0 }}>
      <Headline text={spec.copy.headline} size={70} align="center" delay={4} />
    </div>
    <PhoneAt cx={690} cy={612} h={740} src="ui/runner-ping.png" rotate={-3} from={{ x: -160, y: 120 }} delay={8} glow={C.gold} />
    <PhoneAt cx={1230} cy={612} h={740} src="ui/hunter-public.png" rotate={3} from={{ x: 160, y: 120 }} delay={14} glow={C.crimson} />
    <div style={{ position: 'absolute', left: 690, top: 960, transform: 'translateX(-50%)' }}>
      <Chip icon="🏃" text={spec.copy.left} color={C.gold} delay={40} />
    </div>
    <div style={{ position: 'absolute', left: 1230, top: 960, transform: 'translateX(-50%)' }}>
      <Chip icon="⏳" text={spec.copy.right} color={C.crimson} delay={52} />
    </div>
  </AbsoluteFill>
);

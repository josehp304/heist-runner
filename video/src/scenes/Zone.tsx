import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Background } from '../components/Background';
import { PhoneAt, TextBlock } from '../components/Layout';
import { Chip, Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

const SWAP = 85;

/** Outside-the-zone warning, then the Frenzy screen; the backdrop warms to gold at the swap. */
export const Zone: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const frenzy = interpolate(f, [SWAP, SWAP + 20], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill>
      <Background tint={C.sky} tint2={C.crimson} />
      <AbsoluteFill style={{ opacity: frenzy }}>
        <Background tint={C.gold} tint2={C.gold} />
      </AbsoluteFill>
      <TextBlock x={150} y={260}>
        <Headline text={spec.copy.headline} size={88} delay={6} accent={C.gold} />
        <Sub text={spec.copy.sub} delay={30} />
        <div style={{ display: 'flex', gap: 16, marginTop: 18 }}>
          <Chip icon="⭕" text={spec.copy.chip1} color={C.sky} delay={50} />
          <Chip icon="🔥" text={spec.copy.chip2} color={C.gold} delay={SWAP + 6} />
        </div>
      </TextBlock>
      <PhoneAt cx={1340} cy={540} h={820} src="ui/runner-zone-warning.png" swap={{ src: 'ui/runner-frenzy.png', at: SWAP }} from={{ x: 200 }} delay={4} glow={frenzy > 0.5 ? C.gold : C.sky} />
    </AbsoluteFill>
  );
};

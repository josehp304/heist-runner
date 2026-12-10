import { AbsoluteFill, interpolate } from 'remotion';
import { useGlide } from '../anim';
import { Background } from '../components/Background';
import { PhoneAt } from '../components/Layout';
import { Headline, Sub } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

/** The two reveal cards start stacked, then split apart and turn toward each other. */
export const Roles: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const split = useGlide(26, 40);
  const dx = interpolate(split, [0, 1], [0, 260]);
  const turn = interpolate(split, [0, 1], [0, 14]);
  return (
    <AbsoluteFill>
      <Background tint={C.crimson} tint2={C.mint} />
      <div style={{ position: 'absolute', top: 60, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <Headline text={spec.copy.headline} size={84} align="center" delay={4} accent={C.crimson} />
        <Sub text={spec.copy.sub} delay={22} size={30} />
      </div>
      <PhoneAt cx={960 - dx} cy={650} h={700} src="ui/reveal-runner.png" rotateY={turn} rotate={-turn / 3} from={{ y: 200 }} delay={6} glow={C.mint} />
      <PhoneAt cx={960 + dx} cy={650} h={700} src="ui/reveal-hunter.png" rotateY={-turn} rotate={turn / 3} from={{ y: 200 }} delay={10} glow={C.crimson} />
    </AbsoluteFill>
  );
};

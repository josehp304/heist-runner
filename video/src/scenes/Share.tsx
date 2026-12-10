import { AbsoluteFill, interpolate } from 'remotion';
import { useGlide } from '../anim';
import { Background } from '../components/Background';
import { Card, Monitor } from '../components/Devices';
import { Chip, Headline } from '../components/Text';
import { C } from '../theme';
import type { SceneSpec } from '../storyboard';

/** The live TV view on a monitor, and the share card floating beside it. */
export const Share: React.FC<{ spec: SceneSpec }> = ({ spec }) => {
  const tv = useGlide(6, 34);
  const card = useGlide(22, 34);
  return (
    <AbsoluteFill>
      <Background tint={C.sky} tint2={C.gold} />
      <div style={{ position: 'absolute', top: 54, left: 0, right: 0 }}>
        <Headline text={spec.copy.headline} size={68} align="center" delay={4} />
      </div>
      <div style={{ position: 'absolute', left: 110, top: 220, opacity: tv, transform: `translateY(${interpolate(tv, [0, 1], [80, 0])}px) scale(${interpolate(tv, [0, 1], [0.94, 1])})` }}>
        <Monitor src="ui/tv-live.png" width={1060} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 1330,
          top: 230,
          opacity: card,
          transform: `translateY(${interpolate(card, [0, 1], [120, 0])}px) rotate(${interpolate(card, [0, 1], [14, 5])}deg)`,
        }}
      >
        <Card src="ui/share-card.png" width={460} ratio={1350 / 1080} />
      </div>
      <div style={{ position: 'absolute', left: 640, top: 960, transform: 'translateX(-50%)' }}>
        <Chip icon="📺" text={spec.copy.tv} color={C.sky} delay={44} />
      </div>
      <div style={{ position: 'absolute', left: 1560, top: 960, transform: 'translateX(-50%)' }}>
        <Chip icon="📤" text={spec.copy.card} color={C.gold} delay={56} />
      </div>
    </AbsoluteFill>
  );
};

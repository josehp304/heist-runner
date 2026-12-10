import { AbsoluteFill } from 'remotion';
import { useGlide } from '../anim';
import { Background } from '../components/Background';
import { CountUp } from '../components/Focus';
import { PhoneAt, TextBlock } from '../components/Layout';
import { Chip, Eyebrow, Headline } from '../components/Text';
import { C, fontFamily } from '../theme';
import type { SceneSpec } from '../storyboard';
// Real numbers from the captured match (written by video/capture/capture.ts)
import results from '../../public/ui/results.json';

type Row = { name: string; distanceM: number; kcal: number; sprints: number; topSpeed: number };
const ben = ((results as { rows: Row[] } | null)?.rows.find((r) => r.name === 'Ben') ?? { distanceM: 658, kcal: 43, sprints: 8, topSpeed: 6.9 }) as Row;

const Stat: React.FC<{ value: number; label: string; suffix?: string; color: string; delay: number }> = ({ value, label, suffix, color, delay }) => {
  const t = useGlide(delay, 24);
  return (
    <div style={{ opacity: t, transform: `translateY(${(1 - t) * 30}px)`, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <CountUp to={value} delay={delay} suffix={suffix} style={{ fontSize: 120, fontWeight: 900, color, lineHeight: 1, letterSpacing: '-0.03em' }} />
      <div style={{ fontFamily, fontWeight: 900, fontSize: 26, color: C.muted, letterSpacing: '0.16em', textTransform: 'uppercase' }}>{label}</div>
    </div>
  );
};

export const Workout: React.FC<{ spec: SceneSpec }> = ({ spec }) => (
  <AbsoluteFill>
    <Background tint={C.mint} tint2={C.gold} />
    <PhoneAt cx={560} cy={540} h={820} src="ui/streak.png" swap={{ src: 'ui/results-workout.png', at: 70 }} from={{ x: -200 }} delay={4} glow={C.mint} />
    <TextBlock x={1000} y={170} width={820}>
      <Eyebrow text={spec.copy.eyebrow} color={C.mint} delay={6} />
      <Headline text={spec.copy.headline} size={92} delay={10} accent={C.mint} />
      <div style={{ display: 'flex', gap: 64, marginTop: 30 }}>
        <Stat value={ben.distanceM} suffix=" m" label={spec.copy.distance} color={C.text} delay={40} />
        <Stat value={ben.kcal} label={spec.copy.kcal} color={C.gold} delay={50} />
        <Stat value={ben.sprints} label={spec.copy.sprints} color={C.sky} delay={60} />
      </div>
      <div style={{ marginTop: 24 }}>
        <Chip icon="🔥" text={spec.copy.streak} color="#F97316" delay={90} />
      </div>
    </TextBlock>
  </AbsoluteFill>
);

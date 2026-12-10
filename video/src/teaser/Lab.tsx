import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Character, LOOKS } from './art/Character';
import { P, run } from './lib';

/** Art test bench: characters in a few poses. Not part of the teaser. */
export const Lab: React.FC = () => {
  const f = useCurrentFrame();
  const r = run(f);
  return (
    <AbsoluteFill style={{ background: P.sky }}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080}>
        <rect x={0} y={780} width={1920} height={300} fill={P.grass} />
        <Character look={LOOKS.runner} pose={{ ...r, mouth: 'open', brows: 'up' }} x={300} y={820} />
        <Character look={LOOKS.ben} pose={{ armL: 150, armR: -20, mouth: 'grin', eyes: 'wide', brows: 'up' }} x={700} y={820} />
        <Character look={LOOKS.chi} pose={{ armL: 20, armR: -20, mouth: 'o', brows: 'worried', look: [-0.6, 0] }} x={1100} y={820} />
        <Character look={LOOKS.hunter} pose={{ armL: 60, armR: -40, mouth: 'sly', eyes: 'sly', brows: 'down', look: [0.8, 0.2] }} x={1550} y={820} flip />
      </svg>
    </AbsoluteFill>
  );
};

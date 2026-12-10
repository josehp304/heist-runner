import { TransitionSeries } from '@remotion/transitions';
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Bank } from './scenes/Bank';
import { Collect } from './scenes/Collect';
import { Hook } from './scenes/Hook';
import { Hunter } from './scenes/Hunter';
import { Intro } from './scenes/Intro';
import { Join } from './scenes/Join';
import { Outro } from './scenes/Outro';
import { Ping } from './scenes/Ping';
import { PublicTreasure } from './scenes/PublicTreasure';
import { Roles } from './scenes/Roles';
import { Share } from './scenes/Share';
import { Tag } from './scenes/Tag';
import { Workout } from './scenes/Workout';
import { Zone } from './scenes/Zone';
import { STORYBOARD, TRANSITION_FRAMES, type SceneSpec } from './storyboard';
import { cardPush, dissolve, smooth, sonarReveal, zoomThrough } from './transitions';
import { C, fontFamily } from './theme';

const SCENES: Record<string, React.FC<{ spec: SceneSpec }>> = {
  intro: Intro,
  hook: Hook,
  join: Join,
  roles: Roles,
  collect: Collect,
  bank: Bank,
  hunter: Hunter,
  ping: Ping,
  public: PublicTreasure,
  tag: Tag,
  zone: Zone,
  workout: Workout,
  share: Share,
  outro: Outro,
};

const presentationFor = (s: SceneSpec) => {
  switch (s.transitionIn) {
    case 'sonar':
      return sonarReveal(s.sonarFrom);
    case 'push':
      return cardPush('right');
    case 'dissolve':
      return dissolve();
    default:
      return zoomThrough();
  }
};

export const Promo: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink, fontFamily }}>
    <TransitionSeries>
      {STORYBOARD.map((s, i) => {
        const Scene = SCENES[s.id];
        return (
          <React.Fragment key={s.id}>
            {i > 0 && <TransitionSeries.Transition presentation={presentationFor(s) as never} timing={smooth(TRANSITION_FRAMES)} />}
            <TransitionSeries.Sequence durationInFrames={s.frames}>
              <Scene spec={s} />
            </TransitionSeries.Sequence>
          </React.Fragment>
        );
      })}
    </TransitionSeries>
  </AbsoluteFill>
);

import { Composition } from 'remotion';
import { Promo } from './Promo';
import { Lab } from './teaser/Lab';
import { Teaser, teaserFrames } from './teaser/Teaser';
import { HeistTeaser, heistFrames } from './heist/HeistTeaser';
import { totalFrames } from './storyboard';
import { FPS, H, W } from './theme';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Promo" component={Promo} durationInFrames={totalFrames()} fps={FPS} width={W} height={H} />
    <Composition id="Teaser" component={Teaser} durationInFrames={teaserFrames()} fps={FPS} width={W} height={H} />
    <Composition id="HeistTeaser" component={HeistTeaser} durationInFrames={heistFrames()} fps={FPS} width={W} height={H} />
    <Composition id="Lab" component={Lab} durationInFrames={60} fps={FPS} width={W} height={H} />
  </>
);

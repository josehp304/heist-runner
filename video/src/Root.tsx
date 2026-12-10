import { Composition } from 'remotion';
import { Promo } from './Promo';
import { totalFrames } from './storyboard';
import { FPS, H, W } from './theme';

export const RemotionRoot: React.FC = () => (
  <Composition id="Promo" component={Promo} durationInFrames={totalFrames()} fps={FPS} width={W} height={H} />
);

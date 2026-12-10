import { loadFont } from '@remotion/google-fonts/Nunito';

// Same typeface and palette as the app (app/src/styles.css), so the video reads as one brand.
export const { fontFamily } = loadFont('normal', { weights: ['700', '800', '900'], subsets: ['latin'] });

export const C = {
  gold: '#FFB800',
  goldEdge: '#D99A00',
  crimson: '#F43F5E',
  mint: '#10B981',
  violet: '#8B5CF6',
  sky: '#38BDF8',
  ink: '#0B1120',
  ink2: '#0F172A',
  ink3: '#1E293B',
  text: '#F8FAFC',
  muted: '#94A3B8',
  cream: '#FFF8EC',
};

export const FPS = 30;
export const W = 1920;
export const H = 1080;

/** Phone screen captures are 390×844 CSS px (iPhone-sized). */
export const SCREEN_RATIO = 844 / 390;

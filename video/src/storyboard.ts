/**
 * The whole video in one place: scene order, length (frames at 30 fps), on-screen copy, and the
 * transition INTO each scene. Edit copy and timing here; scene layouts live in src/scenes/.
 *
 * Copy markup: wrap words in **double asterisks** to highlight them in the scene's accent colour.
 * Transitions: 'zoom' (push through), 'sonar' (ping-style circle reveal), 'push' (card slide),
 * 'dissolve' (soft cross-fade, best when the phone stays in the same place across the cut).
 */
export type TransitionKind = 'zoom' | 'sonar' | 'push' | 'dissolve';

export interface SceneSpec {
  id: string;
  frames: number;
  transitionIn?: TransitionKind;
  /** for 'sonar': where the circle opens (px in the 1920×1080 frame) and its colour */
  sonarFrom?: { x: number; y: number; color: string };
  copy: Record<string, string>;
}

export const TRANSITION_FRAMES = 20;

export const STORYBOARD: SceneSpec[] = [
  {
    id: 'intro',
    frames: 105,
    copy: { title: 'Treasure Rush', tagline: 'Turn any park into a **real-life chase.**' },
  },
  {
    id: 'hook',
    frames: 150,
    transitionIn: 'zoom',
    copy: { headline: 'Grab treasure. **Dodge the Hunter.** Get moving.', sub: 'A GPS chase game for your friends, your class or your team.' },
  },
  {
    id: 'join',
    frames: 175,
    transitionIn: 'push',
    copy: {
      eyebrow: 'Start in seconds',
      headline: 'One code. **Everyone’s in.**',
      sub: 'No app to install. Scan the QR or type the code.',
      chip1: 'Works in any phone browser',
      chip2: '2–12 players',
      chip3: 'Practice solo vs a bot',
    },
  },
  {
    id: 'roles',
    frames: 150,
    transitionIn: 'zoom',
    copy: { headline: 'Who’s the **Hunter?**', sub: 'Roles are revealed when the hunt starts. Runners get a head start.' },
  },
  {
    id: 'collect',
    frames: 200,
    transitionIn: 'push',
    copy: {
      eyebrow: 'Runners',
      headline: 'Walk to treasure. **It’s yours.**',
      sub: 'Coins, mystery boxes and power-ups spawn on public paths around you.',
      chip1: 'Bronze 10',
      chip2: 'Silver 25',
      chip3: 'Gold 50',
      callout: 'Arrow to the nearest treasure',
    },
  },
  {
    id: 'bank',
    frames: 165,
    transitionIn: 'dissolve',
    copy: {
      eyebrow: 'Runners',
      headline: 'Bank it in a **Vault** before you get caught.',
      sub: 'Loot in your bag is at risk. Stand in a Vault for 3 seconds to keep it forever.',
      callout: 'Safe forever',
    },
  },
  {
    id: 'hunter',
    frames: 200,
    transitionIn: 'sonar',
    sonarFrom: { x: 1340, y: 540, color: '#F43F5E' },
    copy: {
      eyebrow: 'The Hunter',
      headline: 'You only see a **red circle.**',
      sub: 'Somewhere inside it is the Hunter. A heartbeat warns you when they are close.',
      callout: 'Hunter is within 35 m',
    },
  },
  {
    id: 'ping',
    frames: 175,
    transitionIn: 'sonar',
    sonarFrom: { x: 580, y: 520, color: '#8B5CF6' },
    copy: {
      eyebrow: 'Every 60 seconds',
      headline: 'A **ping** reveals every Runner.',
      sub: 'The Hunter sees everyone for 10 seconds. The leader wears a crown.',
    },
  },
  {
    id: 'public',
    frames: 165,
    transitionIn: 'push',
    copy: { headline: '**Public treasure.** Worth 100. Runners see it first.', left: 'Runners: right now', right: 'Hunter: 15 s later' },
  },
  {
    id: 'tag',
    frames: 175,
    transitionIn: 'zoom',
    copy: {
      eyebrow: 'Tag in real life',
      headline: 'Get close. **Tag.** Steal half their bag.',
      sub: 'Touch them, then tap their name. The server checks you are within 25 m.',
    },
  },
  {
    id: 'zone',
    frames: 185,
    transitionIn: 'push',
    copy: {
      headline: 'The zone **shrinks.** The last minute is **Frenzy.**',
      sub: 'Double treasure and pings every 30 seconds.',
      chip1: '3 shrinks',
      chip2: 'Double treasure',
    },
  },
  {
    id: 'workout',
    frames: 210,
    transitionIn: 'zoom',
    copy: { eyebrow: 'Fitness, disguised', headline: 'Every match is a **workout.**', streak: '7-day streak', distance: 'distance', kcal: 'kcal', sprints: 'sprints' },
  },
  {
    id: 'share',
    frames: 175,
    transitionIn: 'push',
    copy: { headline: 'Put it on the **big screen.** Share your run.', tv: 'Live TV view for a projector', card: 'Share card for your story' },
  },
  {
    id: 'outro',
    frames: 165,
    transitionIn: 'sonar',
    sonarFrom: { x: 960, y: 540, color: '#FFB800' },
    copy: { title: 'Treasure Rush', cta: 'Play free in your browser', url: 'treasure-rush.tr-server.workers.dev' },
  },
];

export const totalFrames = () => STORYBOARD.reduce((a, s) => a + s.frames, 0) - (STORYBOARD.length - 1) * TRANSITION_FRAMES;

import React from 'react';
import { AbsoluteFill, Series } from 'remotion';
import { ShotChase, ShotTag } from './shots/Chase';
import { ShotEnd, ShotResults, ShotZone } from './shots/Finale';
import { ShotPark, ShotPhone } from './shots/Open';
import { ShotNight, ShotPing, ShotVault } from './shots/Vault';

/**
 * The 30-second Duolingo-style teaser: ten illustrated shots, each turning into the next.
 * Shot lengths (frames at 30 fps) live here; each shot's animation is in src/teaser/shots/.
 */
export const SHOTS: { id: string; frames: number; C: React.FC }[] = [
  { id: 'phone', frames: 90, C: ShotPhone },
  { id: 'park', frames: 105, C: ShotPark },
  { id: 'vault', frames: 90, C: ShotVault },
  { id: 'night', frames: 90, C: ShotNight },
  { id: 'ping', frames: 75, C: ShotPing },
  { id: 'chase', frames: 120, C: ShotChase },
  { id: 'tag', frames: 90, C: ShotTag },
  { id: 'zone', frames: 90, C: ShotZone },
  { id: 'results', frames: 90, C: ShotResults },
  { id: 'end', frames: 90, C: ShotEnd },
];

export const teaserFrames = () => SHOTS.reduce((a, s) => a + s.frames, 0);

export const Teaser: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Series>
      {SHOTS.map((s) => (
        <Series.Sequence key={s.id} durationInFrames={s.frames}>
          <s.C />
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);

/**
 * NOTE: the game is now called "Heist Runner"; these recorded lines still say "Treasure Rush" (on-screen text was
 * renamed, the audio was kept on purpose). Re-record the name lines to update it.
 * Voice-over for the teaser (ElevenLabs, voice "Elodie – Bubbly & Upbeat", model eleven_v4).
 * Both takes of the full script live in public/audio/vo/ (take1.mp3 is used, take2.mp3 is a spare).
 *
 * Each line is cut out of the take by its word timestamps (`from`/`to`, seconds in the take) and placed
 * at `at` (seconds in the teaser) so it lands on its shot. To retime a line, change `at`.
 * To use the other take, switch TAKE and copy its timestamps from the ElevenLabs generation.
 */
export const TAKE = 'audio/vo/take1.mp3';

export interface VoLine {
  text: string;
  from: number; // start in the take (s)
  to: number; // end in the take (s)
  at: number; // where it plays in the teaser (s)
}

export const VO: VoLine[] = [
  { text: 'Your park is now a game board!', from: 0.08, to: 2.04, at: 0.5 }, // 1 phone + Pip
  { text: 'Grab treasure along the paths...', from: 3.28, to: 5.16, at: 3.4 }, // 2 park
  { text: 'and bank it before you get caught.', from: 5.96, to: 7.8, at: 5.6 }, // 2→3 coin becomes the Vault
  { text: 'But somebody is hunting you.', from: 8.64, to: 10.92, at: 9.8 }, // 4 red circle
  { text: 'Every minute, a ping gives you away!', from: 11.76, to: 14.2, at: 12.55 }, // 5 ping
  { text: 'So... RUN!', from: 14.8, to: 16.12, at: 15.3 }, // 6 "RUN!" lands as the Hunter launches
  { text: 'Get tagged? They steal your loot.', from: 16.88, to: 19.29, at: 19.7 }, // 7 just after the TAG hit
  { text: 'The zone closes in...', from: 19.84, to: 21.44, at: 22.15 }, // 8 iris
  { text: 'FRENZY!', from: 21.92, to: 22.8, at: 23.76 }, // 8 on the Frenzy burst
  { text: 'And every match is a real workout.', from: 23.49, to: 25.88, at: 25.2 }, // 9 results
  { text: 'Treasure Rush. Play free in your browser!', from: 26.4, to: 29.12, at: 28.15 }, // 10 end card
];

export const VO_PAD_BEFORE = 0.06; // keep the start of the first consonant
export const VO_PAD_AFTER = 0.16; // let the last word ring out

/** True while a voice-over line is playing at teaser time t (s), with a short lead-in/out for ducking. */
export function voActive(t: number, lead = 0.12) {
  return VO.some((l) => t >= l.at - lead && t <= l.at + (l.to - l.from) + lead);
}

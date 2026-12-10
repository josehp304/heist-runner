/**
 * NOTE: the game is now called "Heist Runner"; these recorded lines still say "Treasure Rush" (on-screen text was
 * renamed, the audio was kept on purpose). Re-record the name lines to update it.
 * Voice-over for the Heist teaser (ElevenLabs, voice "Elodie – Bubbly & Upbeat", model eleven_v4, same as the
 * main teaser). Both takes of the script are in public/audio/vo/ (heist-take1.mp3 is used, heist-take2.mp3 is
 * a spare). Each line is cut out of the take by its word timestamps (`from`/`to`, seconds in the take) and
 * placed at `at` (seconds in the Heist teaser) so it lands on its shot. To retime a line, change `at`.
 */
export const TAKE = 'audio/vo/heist-take1.mp3';

export interface VoLine {
  text: string;
  from: number; // start in the take (s)
  to: number; // end in the take (s)
  at: number; // where it plays in the Heist teaser (s)
  padAfter?: number; // override the ring-out when the next word in the take follows closely
}

// Shot starts (s): 0 phone · 3 crew · 6.5 plan · 10 crack · 13.5 bag · 16.5 relay · 21 reboot · 23.5 bank · 27 end
export const VO: VoLine[] = [
  { text: 'Treasure Rush just got a HEIST mode!', from: 0.08, to: 2.2, at: 0.45 }, // 1 phone + HEIST slam
  { text: 'Runners team up... Hunters hunt them down.', from: 2.4, to: 5.2, at: 3.35 }, // 2 crew vs Hunters
  { text: 'Find a vault... and crack it!', from: 5.28, to: 6.96, at: 7.0 }, // 3 the plan → push into a vault
  { text: '[gasps] But the alarm tells the Hunters where you are!', from: 7.12, to: 9.76, at: 10.9 }, // 4 alarm goes off
  { text: 'Grab the bag... now every Hunter can see you!', from: 10.16, to: 12.88, at: 13.75 }, // 5 bag + spotted
  { text: 'Caught?', from: 13.28, to: 13.68, at: 17.75 }, // 6 right after the TAG hit
  { text: 'Drop the bag... a teammate grabs it!', from: 14.08, to: 16.24, at: 18.6 }, // 6 the relay
  { text: 'Reboot your crew back into the game.', from: 16.56, to: 18.8, at: 21.2, padAfter: 0.08 }, // 7 reboot pad
  { text: 'Bank one bag... and your whole team wins!', from: 18.92, to: 21.68, at: 23.75 }, // 8 bank → RUNNERS WIN
  { text: 'Treasure Rush Heist. Play free in your browser!', from: 21.973, to: 24.96, at: 27.4 }, // 9 end card
];

export const VO_PAD_BEFORE = 0.06; // keep the start of the first consonant
export const VO_PAD_AFTER = 0.16; // let the last word ring out

/** True while a voice-over line is playing at time t (s), with a short lead-in/out for ducking. */
export function voActive(t: number, lead = 0.12) {
  return VO.some((l) => t >= l.at - lead && t <= l.at + (l.to - l.from) + lead);
}

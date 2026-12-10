import { HEIST_POWER_UPS, RULES as R } from '@shared/config';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const H = R.heist;
const closes = R.zoneStages.map((z) => mmss(z.startS)).join(', ');

/** How-to-play rows for Heist mode. Keep in sync with docs/game-rules.md. Numbers come from RULES. */
export const HEIST_RULES: { icon: string; title: string; body: string }[] = [
  { icon: '🦹', title: 'Two teams', body: 'Runners vs Hunters. Teams stay the same all round. Runners steal one bag of gold; Hunters stop them.' },
  { icon: '🔓', title: 'Crack a vault', body: `Stand inside a vault (${H.objectiveM} m) and tap Crack. Hold ${H.crackS} s without leaving. Starting a crack alerts the Hunters and shows them that vault.` },
  { icon: '💰', title: 'Grab the bag', body: 'A cracked vault drops a bag. Walk over it to pick it up. Hunters see the bag carrier live, so team up and cover them.' },
  { icon: '🏦', title: 'Bank it to win', body: `Carry the bag into the bank (${H.objectiveM} m) and the Runners win at once. Only Runners can see the bank.` },
  { icon: '🎯', title: 'Tags knock you out', body: 'A Hunter tag eliminates a Runner. A carried bag drops right there for a teammate to grab.' },
  { icon: '♻️', title: 'Reboot', body: `Stand in the reboot point and tap Reboot. Hold ${H.rebootS} s to bring back the teammate who has been out longest. Each Runner can be rebooted once and gets a ${H.rebootShieldS} s shield. It alerts the Hunters too.` },
  { icon: '⭕', title: 'Vaults close', body: `The zone shrinks ${R.zoneStages.length} times (${closes}). Each shrink closes a vault. The bank and the reboot point stay inside the last circle.` },
  { icon: '📡', title: `Pings every ${R.pingEveryS} s`, body: `Hunters see every active Runner for ${R.pingVisibleS} s each ping. Runners see each other live all game.` },
  { icon: '🏁', title: 'How Hunters win', body: 'Every Runner is out, time runs out, or no vault can be cracked and no bag is left in play.' },
  { icon: '🎁', title: 'Power-ups', body: 'Each Runner starts with one power-up. No treasure or crates in Heist.' },
  { icon: '🚧', title: 'Barricades', body: `A Hunter who crosses a Runner's barricade is frozen for ${H.barricadeFreezeS} s and can't tag. Draw them across paths, never roads.` },
];

HEIST_RULES.push({ icon: '🚧', title: 'Report a blocked location', body: `Within ${R.locationReportRangeM} m of a Vault, Bank or Reboot point, tap “Report location” if it is inaccessible. It moves once to another spot.` });

export const HEIST_POWER_LIST = HEIST_POWER_UPS;

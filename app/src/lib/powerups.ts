import { RULES, type PowerUp } from '@shared/config';

/** How each power-up looks and what it does, in player words. Numbers come from RULES. */
export const POWER_INFO: Record<PowerUp, { icon: string; name: string; desc: string }> = {
  ghost: { icon: '👻', name: 'Ghost', desc: 'You are left out of the next ping.' },
  decoy: { icon: '🎭', name: 'Decoy', desc: `The Hunter's next ping shows you ${RULES.decoyMinM}–${RULES.decoyMaxM} m away.` },
  magnet: { icon: '🧲', name: 'Magnet', desc: `Double pickup radius for ${RULES.magnetS} s.` },
  shield: { icon: '🛡️', name: 'Shield', desc: `Cannot be tagged for ${RULES.shieldS} s.` },
  barricade: {
    icon: '🚧',
    name: 'Barricade',
    desc: `Draw a ${RULES.barricadeMinM}–${RULES.barricadeMaxM} m line anywhere in the zone for ${RULES.barricadeS} s. Anyone else who crosses it loses ${RULES.barricadePenalty} points.`,
  },
  flare: { icon: '🔦', name: 'Flare', desc: `Pick a rival Runner: the Hunter sees them live for ${RULES.flareS} s.` },
  adrenaline: { icon: '⚡', name: 'Adrenaline', desc: `For ${RULES.adrenalineS} s, treasure grabbed while sprinting is worth double.` },
  spyglass: { icon: '🔭', name: 'Spyglass', desc: `See exactly where the Hunter is for ${RULES.spyglassS} s.` },
  jammer: { icon: '📵', name: 'Jammer', desc: `The Hunter's Scan and distances go dark for ${RULES.jammerS} s.` },
  quickbank: { icon: '🗝️', name: 'Quick Bank', desc: `Your next bank takes ${RULES.quickBankHoldS} s instead of ${RULES.bankHoldS} s.` },
  bait: { icon: '🪤', name: 'Bait', desc: `Rig a coin on the map. Runners can't tell. Whoever grabs it gets nothing and is shown to you for ${RULES.baitRevealS} s.` },
  lockdown: { icon: '🔒', name: 'Lockdown', desc: `Close one Vault for ${RULES.lockdownS} s (never the last open one).` },
  tracker: { icon: '🎯', name: 'Tracker', desc: `Mark a Runner within ${RULES.trackerRangeM} m: they show in the next ${RULES.trackerPings} pings, even with Ghost.` },
};

export const powerLabel = (pu: PowerUp) => `${POWER_INFO[pu].icon} ${POWER_INFO[pu].name}`;

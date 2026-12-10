/**
 * Every tunable number from the rule book lives here.
 * Times are in seconds at timeScale 1 (a real match). The engine multiplies
 * them by settings.timeScale, so tests and demos can run a whole match fast.
 */
export const RULES = {
  headStartS: 45,
  matchS: 600,
  frenzyS: 60, // final seconds

  zoneRadii: { small: 200, medium: 300, large: 450 } as const,
  /** Shrink stages as fractions of the starting radius, with start/end times (s from match start). */
  zoneStages: [
    { startS: 180, endS: 210, factor: 0.667 },
    { startS: 360, endS: 390, factor: 0.4 },
    { startS: 510, endS: 540, factor: 0.2 },
  ],
  zoneWarnS: 30,
  outsideDrainPerS: 5,

  pingEveryS: 60,
  pingEveryFrenzyS: 30,
  pingVisibleS: 10,

  redCircleRadiusM: 35, // 70 m across
  redCircleRefreshS: 15,
  heartbeatM: 35,

  treasuresPerRunner: 3,
  minTreasures: 8,
  treasureMinGapM: 40,
  kinds: {
    bronze: { value: 10, weight: 60 },
    silver: { value: 25, weight: 27 },
    gold: { value: 50, weight: 13 },
  },
  mysteryEveryS: 120,
  publicValue: 100,
  publicLifeS: 45,
  publicHunterDelayS: 15,
  pickupMinM: 12,
  pickupMaxM: 25,
  locationReportRangeM: 60, // player must be this close to report an objective
  locationReportMoveMinM: 20, // preferred minimum move distance when the spawn area allows it

  vaultCount: 3,
  vaultRadiusM: 20,
  vaultMinGapM: 80,
  bankHoldS: 3,
  vaultMaxStayS: 10,
  vaultCooldownS: 30,
  vaultCampM: 30,
  vaultCampS: 20,
  campRevealS: 10,

  tagRangeM: 25,
  tagStealFraction: 0.5,
  leaderBounty: 0.25,
  tagBonus: 30,
  tagShieldS: 30,
  retagCooldownS: 90,

  scanCooldownS: 120,
  scanShowS: 5,
  silentStepS: 30,

  /** Chance that a mystery box holds a power-up (otherwise 0–100 points). */
  mysteryPowerUpChance: 0.6,
  shieldS: 20,
  magnetS: 30,
  decoyMinM: 50,
  decoyMaxM: 100,

  // Barricade: a short line drawn anywhere inside the zone. Crossing it costs points (the placer is immune).
  barricadeMinM: 10,
  barricadeMaxM: 15,
  barricadeS: 60,
  barricadePenalty: 1000,
  /** A crossing counts only between fixes at least this far from the line on each side (absorbs GPS jitter). */
  barricadeSideM: 8,
  /** Fixes less accurate than this never count as a crossing. */
  barricadeMaxAccM: 20,
  /** Players get a warning when they come this close to someone else's barricade. */
  barricadeWarnM: 20,

  flareS: 12, // a flared Runner is shown live to the Hunter
  adrenalineS: 30, // pickups made while sprinting are worth double
  spyglassS: 8, // the Runner sees the Hunter's exact position
  jammerS: 20, // the Hunter's Scan and tag-list distances go dark
  quickBankHoldS: 1, // the next bank needs 1 s instead of bankHoldS

  // Hunter crates: only the Hunter sees them; walking into one gives a Hunter power-up.
  hunterCrateFirstS: 90,
  hunterCrateEveryS: 120,
  baitLifeS: 120, // how long a coin rigged by the Hunter stays a trap (then it is real again)
  baitPickM: 40, // the Hunter's tap must be this close to a coin to rig it
  baitRevealS: 10, // whoever grabs the bait is shown live to the Hunter
  lockdownS: 30, // one Vault closes (never the last open one)
  trackerRangeM: 40,
  trackerPings: 2, // a tracked Runner shows in the next 2 pings, Ghost and Decoy ignored

  vehicleSpeed: 7, // m/s
  vehicleSustainS: 5,
  maxJumpSpeed: 12,
  maxAccuracyM: 50,
  sprintSpeed: 3,

  disconnectGraceS: 60,
  hunterLockM: 30,
  hunterEarlyFreezeS: 15,

  // Heist mode: a Runner team cracks vaults and banks a bag; Hunters eliminate Runners.
  heist: {
    vaults: 3,
    /** radius of a vault, the bank and the reboot point (you must stand inside to act there) */
    objectiveM: 20,
    crackS: 10, // holding a vault to crack it (alerts the Hunters, reveals the vault)
    rebootS: 10, // holding the reboot point to bring back one eliminated Runner (alerts the Hunters)
    minHunters: 1,
    /** where a dropped bag may land: the nearest public path point within this distance of the catch */
    dropSnapM: 20,
    /** a Hunter who crosses a Runner's barricade is frozen (cannot tag) this long */
    barricadeFreezeS: 15,
    /** a rebooted Runner is safe from tags this long */
    rebootShieldS: 30,
    /** result points (for XP and the results table) */
    score: { win: 200, crack: 50, bank: 150, reboot: 75, catch: 75 },
  },

  botHunterSpeed: 2.2,
  botSightM: 45,
  botTagM: 10,
} as const;

export type TreasureKind = 'bronze' | 'silver' | 'gold' | 'mystery' | 'public';
export type RunnerPowerUp = 'ghost' | 'decoy' | 'magnet' | 'shield' | 'barricade' | 'flare' | 'adrenaline' | 'spyglass' | 'jammer' | 'quickbank';
export type HunterPowerUp = 'bait' | 'lockdown' | 'tracker';
export type PowerUp = RunnerPowerUp | HunterPowerUp;
/** Runner power-ups come from mystery boxes. */
export const POWER_UPS: RunnerPowerUp[] = ['ghost', 'decoy', 'magnet', 'shield', 'barricade', 'flare', 'adrenaline', 'spyglass', 'jammer', 'quickbank'];
/** In Heist every Runner starts with one of these (no treasure, so no mystery boxes). */
export const HEIST_POWER_UPS: RunnerPowerUp[] = ['shield', 'ghost', 'decoy', 'barricade', 'jammer', 'spyglass'];
/** Hunter power-ups come from Hunter crates. */
export const HUNTER_POWER_UPS: HunterPowerUp[] = ['bait', 'lockdown', 'tracker'];
/** Power-ups that need a target (a player id, a Vault id) or map points when used. */
export const POWER_UP_INPUT: Partial<Record<PowerUp, 'runner' | 'nearbyRunner' | 'vault' | 'line' | 'point'>> = {
  barricade: 'line',
  flare: 'runner',
  bait: 'point',
  lockdown: 'vault',
  tracker: 'nearbyRunner',
};

/** Estimated kcal from distance: ~1 kcal per kg per km, assume 65 kg. */
export const kcalFromMeters = (m: number) => Math.round((m / 1000) * 65);

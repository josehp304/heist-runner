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

  shieldS: 20,
  magnetS: 30,
  decoyMinM: 50,
  decoyMaxM: 100,

  vehicleSpeed: 7, // m/s
  vehicleSustainS: 5,
  maxJumpSpeed: 12,
  maxAccuracyM: 50,
  sprintSpeed: 3,

  disconnectGraceS: 60,
  hunterLockM: 30,
  hunterEarlyFreezeS: 15,

  botHunterSpeed: 2.2,
  botSightM: 45,
  botTagM: 10,
} as const;

export type TreasureKind = 'bronze' | 'silver' | 'gold' | 'mystery' | 'public';
export type PowerUp = 'ghost' | 'decoy' | 'magnet' | 'shield';
export const POWER_UPS: PowerUp[] = ['ghost', 'decoy', 'magnet', 'shield'];

/** Estimated kcal from distance: ~1 kcal per kg per km, assume 65 kg. */
export const kcalFromMeters = (m: number) => Math.round((m / 1000) * 65);

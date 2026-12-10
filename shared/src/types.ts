import type { LatLng } from './geo';
import type { PowerUp, TreasureKind } from './config';

export type Role = 'runner' | 'hunter';
export type Phase = 'lobby' | 'headstart' | 'playing' | 'ended';
export type Mode = 'quick' | 'series' | 'practice';
export type ArenaSize = 'small' | 'medium' | 'large';
/** classic: everyone for themselves, treasure and Vaults. heist: Runner team vs Hunter team. */
export type GameKind = 'classic' | 'heist';
export type RunnerStatus = 'active' | 'eliminated';
export type HeistWinner = 'runners' | 'hunters';
export type HeistEndReason = 'banked' | 'eliminated' | 'time' | 'noVaults' | 'abandoned';
export type LocationReportKind = 'vault' | 'heistVault' | 'bank' | 'reboot' | 'power';

export interface Settings {
  size: ArenaSize;
  mode: Mode;
  /** 1 = real match. Smaller values compress every timer (tests, demos). */
  timeScale: number;
  game: GameKind;
  /** Heist: how many Hunters (the rest are Runners) */
  hunters: number;
}

/**
 * Heist state as one player may see it. Runners see every objective. Hunters and the TV see a vault only
 * after a crack alert, the reboot point only after a reboot alert, and never the bank.
 */
export interface HeistView {
  vaults: { id: string; pos: LatLng; state: 'ready' | 'cracking' | 'cracked' | 'closed'; crackEndsAt: number | null; reported: boolean }[];
  bank: LatLng | null;
  bankReported: boolean;
  reboot: { pos: LatLng; revealed: boolean; endsAt: number | null; reported: boolean } | null;
  /** a carried bag is at its carrier's live position (Hunters see carriers live) */
  bags: { id: string; pos: LatLng; carrierId: string | null }[];
  runners: { id: string; status: RunnerStatus; rebooted: boolean; carrying: boolean }[];
  /** what I am holding right now */
  myAction: { kind: 'crack' | 'reboot'; endsAt: number } | null;
  winner: HeistWinner | null;
}

export interface Treasure {
  id: string;
  kind: TreasureKind;
  pos: LatLng;
  value: number;
  reported?: boolean;
}

export interface Vault {
  id: string;
  pos: LatLng;
  /** closed by a Hunter's Lockdown until then */
  lockedUntil?: number;
  reported?: boolean;
}

export interface Zone {
  center: LatLng;
  radius: number;
}

export interface PlayerPublic {
  id: string;
  name: string;
  color: string;
  role: Role;
  score: number;
  connected: boolean;
  bot?: boolean;
  isHost: boolean;
  ready: boolean;
}

export interface MeView {
  id: string;
  role: Role;
  pos: LatLng | null;
  carried: number;
  banked: number;
  hunterPoints: number;
  distanceM: number;
  shieldUntil: number;
  magnetUntil: number;
  powerUp: PowerUp | null;
  vehicleUntil: number;
  frozenUntil: number;
  bankProgress: number; // 0..1 while standing in a vault
  vaultBlockedUntil: number;
  outside: boolean;
  danger: boolean; // heartbeat
  scanReadyAt: number;
  scanUntil: number;
  scanBearing: number | null;
  silentUsed: boolean;
  silentUntil: number;
  hiddenFromPing: boolean;
  decoyNext: boolean;
  pickupRadius: number;
  adrenalineUntil: number;
  spyglassUntil: number;
  quickBank: boolean;
  /** pings left in which a Hunter's Tracker shows this Runner */
  trackedPings: number;
  /** until when this Runner is shown live to the Hunter (Flare or Bait) */
  exposedUntil: number;
  exposedWhy: 'flare' | 'bait';
  /** Hunter: Scan and tag-list distances are jammed until then */
  jammedUntil: number;
}

/** A barricade line. Everyone sees it; crossing it costs RULES.barricadePenalty (its owner is immune). */
export interface Barricade {
  id: string;
  ownerId: string;
  a: LatLng;
  b: LatLng;
  expiresAt: number;
}

export interface PingView {
  at: number;
  positions: { id: string; pos: LatLng; leader: boolean }[];
}

export interface Snapshot {
  now: number;
  phase: Phase;
  settings: Settings;
  hostId: string | null;
  round: number;
  /** whether treasure will spawn on public paths (from OpenStreetMap) */
  pathsStatus: 'none' | 'loading' | 'ready' | 'failed';
  headstartEndsAt: number;
  startsAt: number;
  endsAt: number;
  frenzy: boolean;
  me: MeView | null;
  players: PlayerPublic[];
  zone: Zone | null;
  nextZone: (Zone & { at: number }) | null;
  nextPingAt: number;
  ping: PingView | null;
  treasures: Treasure[];
  publicTreasure: { pos: LatLng | null; revealAt: number; expiresAt: number; id: string } | null;
  vaults: (Vault & { open: boolean; locked: boolean })[];
  barricades: Barricade[];
  /** Runner-only: every other Runner's live position */
  runnersLive: { id: string; pos: LatLng }[];
  /** Hunter-only: Runners exposed by a Flare or by grabbing Bait */
  exposedRunners: { id: string; pos: LatLng; why: 'flare' | 'bait' }[];
  /** Hunter-only: coins rigged with Bait (Runners see them as ordinary coins) */
  baits: { id: string; kind: TreasureKind; pos: LatLng; expiresAt: number }[];
  /** Hunter-only: the current Hunter crate */
  hunterCrate: { id: string; pos: LatLng; reported: boolean } | null;
  heist: HeistView | null;
  redCircles: { hunterId: string; center: LatLng; radius: number }[];
  huntersExact: { id: string; pos: LatLng }[]; // own pos for hunter, or camping reveal for runners
  outsideRunners: { id: string; pos: LatLng }[]; // hunter-only
  nearbyRunners: { id: string; name: string; distance: number }[]; // hunter-only, for the tag list
  feed: FeedItem[];
}

export interface FeedItem {
  at: number;
  text: string;
  kind: 'tag' | 'bank' | 'public' | 'zone' | 'frenzy' | 'info' | 'collect';
}

export type GameEvent =
  | { type: 'collected'; playerId: string; kind: TreasureKind; value: number; pos: LatLng }
  | { type: 'banked'; playerId: string; amount: number }
  | { type: 'tagged'; hunterId: string; runnerId: string; stolen: number; bounty: number }
  | { type: 'ping'; at: number }
  | { type: 'zoneNext'; at: number }
  | { type: 'zoneShrink' }
  | { type: 'publicTreasure'; forRole: Role }
  | { type: 'frenzy' }
  | { type: 'powerup'; playerId: string; powerUp: PowerUp | null; points: number }
  | { type: 'heartbeat'; playerId: string; on: boolean }
  | { type: 'reveal'; hunterId: string }
  | { type: 'barricade'; ownerId: string }
  | { type: 'barricadeHit'; playerId: string; ownerId: string; penalty: number; frozenS?: number }
  | { type: 'flared'; runnerId: string; byId: string }
  | { type: 'baited'; runnerId: string }
  | { type: 'jammed'; byId: string }
  | { type: 'lockdown'; vaultId: string }
  | { type: 'tracked'; runnerId: string }
  | { type: 'heistAlert'; kind: 'crack' | 'reboot'; pos: LatLng }
  | { type: 'heistCracked'; vaultId: string; byId: string }
  | { type: 'heistCancelled'; playerId: string; kind: 'crack' | 'reboot' }
  | { type: 'bagPicked'; runnerId: string }
  | { type: 'eliminated'; runnerId: string; hunterId: string; droppedBag: boolean }
  | { type: 'rebooted'; runnerId: string; byId: string }
  | { type: 'heistEnd'; winner: HeistWinner; reason: HeistEndReason }
  | { type: 'locationMoved'; playerId: string; kind: LocationReportKind }
  | { type: 'phase'; phase: Phase }
  | { type: 'error'; playerId: string; message: string };

export interface ResultRow {
  id: string;
  name: string;
  color: string;
  role: Role;
  score: number;
  total: number; // series total
  distanceM: number;
  topSpeed: number;
  sprints: number;
  kcal: number;
  tagsTaken: number;
  tagsMade: number;
  awards: string[];
  /** Heist only */
  cracks?: number;
  bagsBanked?: number;
  reboots?: number;
}

export interface Results {
  round: number;
  rows: ResultRow[];
  heist?: { winner: HeistWinner; reason: HeistEndReason; vaultsCracked: number; bagsBanked: number; reboots: number };
}

/* ---------- wire protocol ---------- */

export type ClientMsg =
  | { t: 'join'; name: string; color: string; deviceId: string; spectate?: boolean }
  | { t: 'pos'; lat: number; lng: number; acc: number; ts: number }
  | { t: 'ready'; ready: boolean }
  | { t: 'settings'; settings: Partial<Settings> }
  | { t: 'start' }
  | { t: 'tag'; target: string }
  | { t: 'ability'; ability: 'scan' | 'silent' }
  | { t: 'powerup'; target?: string; points?: LatLng[] }
  | { t: 'heist'; action: 'crack' | 'reboot' }
  | { t: 'rematch' }
  | { t: 'leave' }
  | { t: 'reportLocation'; kind: LocationReportKind; targetId: string }
  | { t: 'sync'; clientTs: number };

export type ServerMsg =
  | { t: 'welcome'; you: string; code: string }
  | { t: 'snap'; s: Snapshot }
  | { t: 'ev'; e: GameEvent }
  | { t: 'results'; r: Results }
  | { t: 'sync'; clientTs: number; serverTs: number }
  | { t: 'error'; message: string };

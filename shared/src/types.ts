import type { LatLng } from './geo';
import type { PowerUp, TreasureKind } from './config';

export type Role = 'runner' | 'hunter';
export type Phase = 'lobby' | 'headstart' | 'playing' | 'ended';
export type Mode = 'quick' | 'series' | 'practice';
export type ArenaSize = 'small' | 'medium' | 'large';

export interface Settings {
  size: ArenaSize;
  mode: Mode;
  /** 1 = real match. Smaller values compress every timer (tests, demos). */
  timeScale: number;
}

export interface Treasure {
  id: string;
  kind: TreasureKind;
  pos: LatLng;
  value: number;
}

export interface Vault {
  id: string;
  pos: LatLng;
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
  vaults: (Vault & { open: boolean })[];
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
}

export interface Results {
  round: number;
  rows: ResultRow[];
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
  | { t: 'powerup' }
  | { t: 'rematch' }
  | { t: 'sync'; clientTs: number };

export type ServerMsg =
  | { t: 'welcome'; you: string; code: string }
  | { t: 'snap'; s: Snapshot }
  | { t: 'ev'; e: GameEvent }
  | { t: 'results'; r: Results }
  | { t: 'sync'; clientTs: number; serverTs: number }
  | { t: 'error'; message: string };

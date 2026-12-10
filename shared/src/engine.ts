import { RULES, POWER_UPS, HUNTER_POWER_UPS, HEIST_POWER_UPS, kcalFromMeters, type PowerUp, type TreasureKind } from './config';
import {
  bearing,
  distance,
  lerpPoint,
  moveToward,
  offset,
  randomPointInCircle,
  segmentsCross,
  sideOfLine,
  toLocal,
  type LatLng,
} from './geo';
import type {
  Barricade,
  FeedItem,
  HeistEndReason,
  HeistView,
  HeistWinner,
  LocationReportKind,
  RunnerStatus,
  GameEvent,
  Phase,
  PlayerPublic,
  Results,
  ResultRow,
  Role,
  Settings,
  Snapshot,
  Treasure,
  Vault,
  Zone,
} from './types';

interface Player {
  id: string;
  name: string;
  color: string;
  role: Role;
  bot: boolean;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number;
  joinOrder: number;

  pos: LatLng | null;
  acc: number;
  lastFixAt: number;
  speed: number;
  fastSince: number;
  vehicleUntil: number;
  frozenUntil: number;

  carried: number;
  banked: number;
  hunterPoints: number;
  total: number; // across series rounds

  distanceM: number;
  topSpeed: number;
  sprints: number;
  sprinting: boolean;
  tagsTaken: number;
  tagsMade: number;
  biggestBank: number;

  shieldUntil: number;
  retagUntil: number;
  magnetUntil: number;
  hiddenFromPing: boolean;
  decoyNext: boolean;
  powerUp: PowerUp | null;
  adrenalineUntil: number;
  spyglassUntil: number;
  quickBank: boolean;
  trackedPings: number;
  exposedUntil: number;
  exposedWhy: 'flare' | 'bait';
  jammedUntil: number; // hunter
  /** barricade penalties not yet shown in the public score (a sudden −1000 would reveal where they are) */
  penaltyHidden: number;

  // heist
  status: RunnerStatus;
  /** already brought back once (each Runner can be rebooted only once per match) */
  rebooted: boolean;
  eliminatedAt: number;
  cracks: number;
  bagsBanked: number;
  reboots: number;

  vaultId: string | null;
  vaultEnteredAt: number;
  vaultBlockedUntil: number;
  outside: boolean;
  danger: boolean;

  // hunter-only
  scanReadyAt: number;
  scanUntil: number;
  silentUsed: boolean;
  silentUntil: number;
  campVaultId: string | null;
  campSince: number;
  revealUntil: number;
  redCircle: LatLng | null;
  redCircleAt: number;
  botTarget: LatLng | null;
}

/** What a player sends with a power-up that needs a target or map points. */
export interface PowerUpInput {
  target?: string;
  points?: LatLng[];
}

interface BarricadeState extends Barricade {
  /** per player: the last side of the line they were clearly on, and a pending crossing */
  sides: Record<string, { side: number; pos: LatLng; pend?: { side: number; crossed: boolean } }>;
  /** players already penalised by this barricade */
  hit: string[];
}

/** A real coin rigged by the Hunter: Runners still see it exactly as before (same id, kind, spot). */
interface Bait extends Treasure {
  ownerId: string;
  expiresAt: number;
}

interface HeistVault {
  id: string;
  pos: LatLng;
  /** Hunters (and the TV) see it once a crack has started here */
  revealed: boolean;
  cracked: boolean;
  crackerId: string | null;
  crackStartedAt: number;
}

interface HeistState {
  vaults: HeistVault[];
  bank: LatLng;
  reboot: { pos: LatLng; revealed: boolean; userId: string | null; startedAt: number };
  bags: { id: string; vaultId: string; pos: LatLng; carrierId: string | null }[];
  winner: HeistWinner | null;
  reason: HeistEndReason | null;
}

interface PublicTreasure {
  id: string;
  pos: LatLng;
  spawnedAt: number;
  revealAt: number;
  expiresAt: number;
  hunterNotified: boolean;
}

/**
 * The barricade actually placed for a drawn line: the drawn direction is kept, a line longer than
 * barricadeMaxM is trimmed from its first point, and a shorter one than barricadeMinM is stretched around
 * its middle. Null if the two taps are (almost) the same point. The app uses it for the preview.
 */
export function shapeBarricade(a: LatLng, b: LatLng): [LatLng, LatLng] | null {
  const v = toLocal(a, b);
  const len = Math.hypot(v.x, v.y);
  if (len < 2) return null;
  const ux = v.x / len;
  const uy = v.y / len;
  if (len > RULES.barricadeMaxM) return [a, offset(a, ux * RULES.barricadeMaxM, uy * RULES.barricadeMaxM)];
  if (len < RULES.barricadeMinM) {
    const mid = offset(a, v.x / 2, v.y / 2);
    const h = RULES.barricadeMinM / 2;
    return [offset(mid, -ux * h, -uy * h), offset(mid, ux * h, uy * h)];
  }
  return [a, b];
}

const COLORS = ['#FFB800', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#84CC16', '#06B6D4', '#EAB308'];

export interface EngineOptions {
  rng?: () => number;
}

export class Match {
  phase: Phase = 'lobby';
  settings: Settings = { size: 'medium', mode: 'quick', timeScale: 1, game: 'classic', hunters: 1 };
  hostId: string | null = null;
  /** Public walkable points around the host (from OpenStreetMap). Not part of toJSON: the server stores them separately. */
  paths: LatLng[] = [];
  pathsCenter: LatLng | null = null;
  pathsStatus: 'none' | 'loading' | 'ready' | 'failed' = 'none';
  private pathPoolCache: { key: string; pts: LatLng[] } | null = null;
  round = 0;
  hunterRotation = 0;

  players = new Map<string, Player>();
  treasures: Treasure[] = [];
  vaults: Vault[] = [];
  publicTreasure: PublicTreasure | null = null;
  barricades: BarricadeState[] = [];
  baits: Bait[] = [];
  hunterCrate: { id: string; pos: LatLng } | null = null;
  reportedLocations = new Set<string>();
  nextCrateAt = 0;
  /** Heist mode state (null in Classic) */
  heist: HeistState | null = null;

  origin: LatLng | null = null;
  zoneStages: { startAt: number; endAt: number; from: Zone; to: Zone; warned: boolean; done: boolean }[] = [];
  baseZone: Zone | null = null;

  headstartEndsAt = 0;
  startsAt = 0;
  endsAt = 0;
  nextPingAt = 0;
  nextMysteryAt = 0;
  lastPing: { at: number; positions: { id: string; pos: LatLng; leader: boolean }[] } | null = null;
  frenzyAnnounced = false;
  lastTickAt = 0;
  results: Results | null = null;
  feed: FeedItem[] = [];

  private rng: () => number;
  private seq = 0;
  private joinCounter = 0;
  private events: GameEvent[] = [];

  constructor(opts: EngineOptions = {}) {
    this.rng = opts.rng ?? Math.random;
  }

  /* ---------------- helpers ---------------- */

  private s(sec: number) {
    return sec * 1000 * this.settings.timeScale;
  }
  private id(prefix: string) {
    return `${prefix}${++this.seq}`;
  }
  private emit(e: GameEvent) {
    this.events.push(e);
  }
  private log(now: number, kind: FeedItem['kind'], text: string) {
    this.feed.push({ at: now, kind, text });
    if (this.feed.length > 20) this.feed.shift();
  }
  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
  get runners() {
    return [...this.players.values()].filter((p) => p.role === 'runner');
  }
  get hunters() {
    return [...this.players.values()].filter((p) => p.role === 'hunter');
  }
  private leaderId(): string | null {
    let best: Player | null = null;
    for (const p of this.runners) if (!best || p.banked > best.banked) best = p;
    return best && best.banked > 0 ? best.id : null;
  }

  /* ---------------- lobby ---------------- */

  addPlayer(id: string, name: string, color?: string, now = Date.now()): Player {
    const existing = this.players.get(id);
    if (existing) {
      existing.connected = true;
      existing.name = name || existing.name;
      if (color) existing.color = color;
      return existing;
    }
    if (this.phase !== 'lobby' && this.phase !== 'ended') {
      // late joiners join as runners
    }
    const p: Player = {
      id,
      name: name.slice(0, 16) || 'Runner',
      color: color || COLORS[this.players.size % COLORS.length],
      role: 'runner',
      bot: false,
      ready: false,
      connected: true,
      disconnectedAt: 0,
      joinOrder: this.joinCounter++,
      pos: null,
      acc: 99,
      lastFixAt: 0,
      speed: 0,
      fastSince: 0,
      vehicleUntil: 0,
      frozenUntil: 0,
      carried: 0,
      banked: 0,
      hunterPoints: 0,
      total: 0,
      distanceM: 0,
      topSpeed: 0,
      sprints: 0,
      sprinting: false,
      tagsTaken: 0,
      tagsMade: 0,
      biggestBank: 0,
      shieldUntil: 0,
      retagUntil: 0,
      magnetUntil: 0,
      hiddenFromPing: false,
      decoyNext: false,
      powerUp: null,
      adrenalineUntil: 0,
      spyglassUntil: 0,
      quickBank: false,
      trackedPings: 0,
      exposedUntil: 0,
      exposedWhy: 'flare',
      jammedUntil: 0,
      penaltyHidden: 0,
      status: 'active',
      rebooted: false,
      eliminatedAt: 0,
      cracks: 0,
      bagsBanked: 0,
      reboots: 0,
      vaultId: null,
      vaultEnteredAt: 0,
      vaultBlockedUntil: 0,
      outside: false,
      danger: false,
      scanReadyAt: 0,
      scanUntil: 0,
      silentUsed: false,
      silentUntil: 0,
      campVaultId: null,
      campSince: 0,
      revealUntil: 0,
      redCircle: null,
      redCircleAt: 0,
      botTarget: null,
    };
    this.players.set(id, p);
    if (!this.hostId) this.hostId = id;
    if (this.phase === 'headstart' || this.phase === 'playing') this.log(now, 'info', `${p.name} joined`);
    return p;
  }

  disconnect(id: string, now = Date.now()) {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = false;
    p.disconnectedAt = now;
    if (this.phase === 'lobby' || this.phase === 'ended') {
      this.players.delete(id);
      if (this.hostId === id) this.hostId = [...this.players.values()].find((x) => !x.bot)?.id ?? null;
    }
  }

  /** Explicitly remove a player who chose to leave the current match. */
  leave(id: string, now = Date.now()) {
    const p = this.players.get(id);
    if (!p) return;
    if (this.phase === 'lobby' || this.phase === 'ended') return this.disconnect(id, now);

    const H = this.heist;
    if (H) {
      for (const v of H.vaults) if (v.crackerId === id) v.crackerId = null;
      if (H.reboot.userId === id) H.reboot.userId = null;
      const bag = H.bags.find((b) => b.carrierId === id);
      if (bag) {
        bag.carrierId = null;
        bag.pos = this.dropPoint(p.pos ?? bag.pos, now);
      }
    }

    this.players.delete(id);
    if (this.hostId === id) this.hostId = [...this.players.values()].find((x) => !x.bot)?.id ?? null;

    const humans = [...this.players.values()].filter((x) => !x.bot);
    const hasHumanHunter = humans.some((x) => x.role === 'hunter');
    const hasHumanRunner = humans.some((x) => x.role === 'runner');
    if (H && (!hasHumanHunter || !hasHumanRunner)) {
      const winner = hasHumanHunter ? 'hunters' : hasHumanRunner ? 'runners' : p.role === 'hunter' ? 'runners' : 'hunters';
      return this.finish(now, winner, 'abandoned');
    }
    if (humans.length <= 1) return this.finish(now);

    // Keep a Classic match going if its only Hunter chose to leave.
    if (!H && p.role === 'hunter' && !this.hunters.some((x) => x.bot || x.connected)) {
      const sub = this.runners
        .filter((x) => x.connected)
        .sort((a, b) => a.banked + a.carried - (b.banked + b.carried))[0];
      if (sub) {
        sub.role = 'hunter';
        sub.powerUp = null;
        this.refreshRedCircle(sub, now);
        this.log(now, 'info', `${sub.name} is now the Hunter`);
      }
    }
  }

  setReady(id: string, ready: boolean) {
    const p = this.players.get(id);
    if (p) p.ready = ready;
  }

  updateSettings(id: string, s: Partial<Settings>) {
    if (id !== this.hostId || (this.phase !== 'lobby' && this.phase !== 'ended')) return;
    if (s.size && s.size in RULES.zoneRadii) this.settings.size = s.size;
    if (s.mode && ['quick', 'series', 'practice'].includes(s.mode)) this.settings.mode = s.mode;
    if (typeof s.timeScale === 'number' && s.timeScale >= 0.02 && s.timeScale <= 1) this.settings.timeScale = s.timeScale;
    if (s.game === 'classic' || s.game === 'heist') this.settings.game = s.game;
    if (typeof s.hunters === 'number' && Number.isInteger(s.hunters) && s.hunters >= RULES.heist.minHunters && s.hunters <= 11) this.settings.hunters = s.hunters;
  }

  private reportKey(kind: LocationReportKind, id: string) {
    return `${kind}:${id}`;
  }

  private reportDestination(
    old: LatLng,
    center: LatLng,
    radius: number,
    excluded: LatLng[],
    outside?: Zone,
  ): LatLng {
    let best: LatLng | null = null;
    let bestDistance = 0;
    const consider = (candidate: LatLng) => {
      if (outside && distance(candidate, outside.center) <= outside.radius + 10) return null;
      const moved = distance(old, candidate);
      if (moved > bestDistance) {
        best = candidate;
        bestDistance = moved;
      }
      if (moved < RULES.locationReportMoveMinM) return null;
      if (excluded.some((p) => distance(p, candidate) < RULES.vaultMinGapM / 2)) return null;
      return candidate;
    };
    // Use public paths whenever they offer a valid replacement.
    for (let i = 0; i < 100; i++) {
      const candidate = this.pickPath(center, radius * 0.9);
      if (!candidate) break;
      const valid = consider(candidate);
      if (valid) return valid;
    }
    // Thin or missing path data uses a random point within the same objective area.
    for (let i = 0; i < 100; i++) {
      const valid = consider(randomPointInCircle(center, radius * 0.9, this.rng));
      if (valid) return valid;
    }
    return best ?? randomPointInCircle(center, radius * 0.9, this.rng);
  }

  /** Move a reported objective to another public path or a random fallback within its spawn area. */
  reportLocation(id: string, kind: LocationReportKind, targetId: string, now = Date.now()): string | null {
    if (this.phase !== 'playing') return 'Location reports are available during the match';
    const p = this.players.get(id);
    if (!p?.pos) return 'Your location is not available yet';

    const key = this.reportKey(kind, targetId);
    let pos: LatLng | null = null;
    let move: ((old: LatLng) => LatLng) | null = null;
    if (kind === 'vault' && !this.heist) {
      const vault = this.vaults.find((v) => v.id === targetId);
      if (vault) {
        pos = vault.pos;
        const index = this.vaults.indexOf(vault);
        const stages = this.zoneStages.map((st) => st.to);
        const target: Zone =
          index === 0 && stages.length >= 1
            ? { center: stages[stages.length - 1].center, radius: stages[stages.length - 1].radius * 0.8 }
            : index === 1 && stages.length >= 2
              ? { center: stages[stages.length - 2].center, radius: stages[stages.length - 2].radius * 0.8 }
              : { center: this.baseZone!.center, radius: this.baseZone!.radius * 0.75 };
        move = (old) => this.reportDestination(old, target.center, target.radius, this.vaults.filter((v) => v.id !== targetId).map((v) => v.pos));
      }
    } else if (kind === 'heistVault' && this.heist) {
      const vault = this.heist.vaults.find((v) => v.id === targetId);
      if (vault && !vault.cracked && !vault.crackerId && (p.role === 'runner' || vault.revealed)) {
        pos = vault.pos;
        const circles: Zone[] = [this.baseZone!, ...this.zoneStages.map((st) => st.to)];
        const index = this.heist.vaults.indexOf(vault);
        const outer = circles[Math.min(index, circles.length - 2)];
        const inner = circles[Math.min(index + 1, circles.length - 1)];
        move = (old) => this.reportDestination(
          old,
          outer.center,
          outer.radius,
          [...this.heist!.vaults.filter((v) => v.id !== targetId).map((v) => v.pos), this.heist!.bank, this.heist!.reboot.pos],
          inner,
        );
      }
    } else if (kind === 'bank' && this.heist && p.role === 'runner' && targetId === 'bank') {
      pos = this.heist.bank;
      const final = this.zoneStages[this.zoneStages.length - 1]?.to ?? this.baseZone!;
      move = (old) => this.reportDestination(old, final.center, final.radius * 0.6, [...this.heist!.vaults.map((v) => v.pos), this.heist!.reboot.pos]);
    } else if (kind === 'reboot' && this.heist && targetId === 'reboot' && !this.heist.reboot.userId && (p.role === 'runner' || this.heist.reboot.revealed)) {
      pos = this.heist.reboot.pos;
      const final = this.zoneStages[this.zoneStages.length - 1]?.to ?? this.baseZone!;
      move = (old) => this.reportDestination(old, final.center, final.radius * 0.8, [...this.heist!.vaults.map((v) => v.pos), this.heist!.bank]);
    } else if (kind === 'power' && !this.heist) {
      const mystery = this.treasures.find((t) => t.id === targetId && t.kind === 'mystery');
      if (mystery) {
        pos = mystery.pos;
        const zone = this.nextZone(now) ?? this.zoneAt(now)!;
        move = (old) => this.reportDestination(old, zone.center, zone.radius, [...this.treasures.filter((t) => t.id !== targetId).map((t) => t.pos), ...[...this.players.values()].flatMap((x) => x.pos ? [x.pos] : [])]);
      } else if (this.hunterCrate?.id === targetId && p.role === 'hunter') {
        pos = this.hunterCrate.pos;
        const zone = this.nextZone(now) ?? this.zoneAt(now)!;
        move = (old) => this.reportDestination(old, zone.center, zone.radius, [...this.treasures.map((t) => t.pos), ...[...this.players.values()].flatMap((x) => x.pos ? [x.pos] : [])]);
      }
    }

    if (!pos || !move) return 'That location cannot be reported';
    if (this.reportedLocations.has(key)) return 'This location has already been moved';
    if (distance(p.pos, pos) > RULES.locationReportRangeM) return `Get within ${RULES.locationReportRangeM} m to report this location`;
    const next = move(pos);
    if (distance(pos, next) < 2) return 'Could not find another location nearby';

    if (kind === 'vault') this.vaults.find((v) => v.id === targetId)!.pos = next;
    else if (kind === 'heistVault') this.heist!.vaults.find((v) => v.id === targetId)!.pos = next;
    else if (kind === 'bank') this.heist!.bank = next;
    else if (kind === 'reboot') this.heist!.reboot.pos = next;
    else if (kind === 'power') {
      const treasure = this.treasures.find((t) => t.id === targetId);
      if (treasure) treasure.pos = next;
      else if (this.hunterCrate?.id === targetId) this.hunterCrate.pos = next;
    }
    this.reportedLocations.add(key);
    this.emit({ type: 'locationMoved', playerId: id, kind });
    return null;
  }

  get isHeist() {
    return this.settings.game === 'heist';
  }

  /* ---------------- start ---------------- */

  start(byId: string, now = Date.now()): string | null {
    if (byId !== this.hostId) return 'Only the host can start';
    if (this.phase !== 'lobby' && this.phase !== 'ended') return 'Match already running';
    const host = this.players.get(byId)!;
    if (!host.pos) return 'Waiting for your location';
    // remove bots from previous rounds
    for (const p of [...this.players.values()]) if (p.bot) this.players.delete(p.id);
    // drop stale disconnected players
    for (const p of [...this.players.values()]) if (!p.connected) this.players.delete(p.id);

    const humans = [...this.players.values()].sort((a, b) => a.joinOrder - b.joinOrder);
    const heist = this.settings.game === 'heist';
    const practice = !heist && this.settings.mode === 'practice';
    if (heist && humans.length < 2) return 'Heist needs at least 2 players';
    if (!practice && humans.length < 2) return 'Need at least 2 players (or use Practice)';

    this.round++;
    this.reportedLocations.clear();
    for (const p of humans) this.resetForRound(p);

    if (heist) {
      // fixed teams: the host picks how many Hunters; at least one Runner always remains
      const count = Math.max(RULES.heist.minHunters, Math.min(this.settings.hunters, humans.length - 1));
      const order = humans.map((p) => ({ p, k: this.rng() })).sort((a, b) => a.k - b.k);
      for (const [i, { p }] of order.entries()) p.role = i < count ? 'hunter' : 'runner';
    } else if (practice) {
      for (const p of humans) p.role = 'runner';
      const bot = this.addPlayer('bot-hunter', 'Shade Bot', '#F43F5E', now);
      bot.bot = true;
      bot.role = 'hunter';
      this.resetForRound(bot);
    } else {
      let hunterIdx: number;
      if (this.settings.mode === 'series') hunterIdx = this.hunterRotation++ % humans.length;
      else hunterIdx = Math.floor(this.rng() * humans.length);
      const huntersWanted = humans.length >= 9 ? 2 : 1;
      humans.forEach((p, i) => {
        p.role = 'runner';
        for (let k = 0; k < huntersWanted; k++) if (i === (hunterIdx + k) % humans.length) p.role = 'hunter';
      });
    }

    this.origin = { ...host.pos };
    const R = RULES.zoneRadii[this.settings.size];
    this.baseZone = { center: { ...this.origin }, radius: R };

    this.headstartEndsAt = now + this.s(RULES.headStartS);
    this.startsAt = this.headstartEndsAt;
    this.endsAt = this.startsAt + this.s(RULES.matchS);
    this.nextPingAt = this.startsAt + this.s(RULES.pingEveryS);
    this.nextMysteryAt = this.startsAt + this.s(RULES.mysteryEveryS) / 2;
    this.nextCrateAt = this.startsAt + this.s(RULES.hunterCrateFirstS);
    this.barricades = [];
    this.baits = [];
    this.hunterCrate = null;
    this.frenzyAnnounced = false;
    this.lastPing = null;
    this.publicTreasure = null;
    this.results = null;
    this.feed = [];
    this.lastTickAt = now;

    // Precompute the zone schedule; each new circle lies inside the previous one.
    this.zoneStages = [];
    let prev: Zone = { ...this.baseZone };
    for (const st of RULES.zoneStages) {
      const radius = R * st.factor;
      const reach = Math.max(0, prev.radius - radius) * 0.9;
      // centre each smaller circle on a public path so the final area always has reachable loot
      const onPath = this.pickPath(prev.center, reach);
      const center = onPath ?? randomPointInCircle(prev.center, reach, this.rng);
      const to = { center, radius };
      this.zoneStages.push({
        startAt: this.startsAt + this.s(st.startS),
        endAt: this.startsAt + this.s(st.endS),
        from: prev,
        to,
        warned: false,
        done: false,
      });
      prev = to;
    }

    this.treasures = [];
    if (heist) {
      this.vaults = [];
      this.spawnHeist();
      // no treasure in a heist, so every Runner starts with one team-friendly power-up
      for (const r of this.runners) r.powerUp = HEIST_POWER_UPS[Math.floor(this.rng() * HEIST_POWER_UPS.length)];
    } else {
      this.heist = null;
      this.spawnVaults();
      this.refillTreasures(now);
    }

    for (const h of this.hunters) {
      if (h.bot) {
        // the bot starts at the arena edge so the player gets a fair head start
        const th = this.rng() * Math.PI * 2;
        h.pos = offset(this.origin, Math.cos(th) * R * 0.85, Math.sin(th) * R * 0.85);
        h.acc = 5;
      }
      this.refreshRedCircle(h, now);
    }

    this.phase = 'headstart';
    this.emit({ type: 'phase', phase: 'headstart' });
    const hunterNames = this.hunters.map((h) => h.name).join(' & ');
    if (heist) this.log(now, 'info', `Hunters: ${hunterNames}. Runners, crack a vault and bank the bag!`);
    else this.log(now, 'info', `${hunterNames} is the Hunter. Runners, scatter!`);
    return null;
  }

  private resetForRound(p: Player) {
    Object.assign(p, {
      carried: 0,
      banked: 0,
      hunterPoints: 0,
      distanceM: 0,
      topSpeed: 0,
      sprints: 0,
      sprinting: false,
      tagsTaken: 0,
      tagsMade: 0,
      biggestBank: 0,
      shieldUntil: 0,
      retagUntil: 0,
      magnetUntil: 0,
      hiddenFromPing: false,
      decoyNext: false,
      powerUp: null,
      adrenalineUntil: 0,
      spyglassUntil: 0,
      quickBank: false,
      trackedPings: 0,
      exposedUntil: 0,
      exposedWhy: 'flare',
      jammedUntil: 0,
      penaltyHidden: 0,
      status: 'active',
      rebooted: false,
      eliminatedAt: 0,
      cracks: 0,
      bagsBanked: 0,
      reboots: 0,
      vaultId: null,
      vaultEnteredAt: 0,
      vaultBlockedUntil: 0,
      outside: false,
      danger: false,
      scanReadyAt: 0,
      scanUntil: 0,
      silentUsed: false,
      silentUntil: 0,
      campVaultId: null,
      campSince: 0,
      revealUntil: 0,
      redCircle: null,
      redCircleAt: 0,
      botTarget: null,
      vehicleUntil: 0,
      frozenUntil: 0,
      fastSince: 0,
      ready: false,
    } satisfies Partial<Player>);
  }

  /**
   * Vaults must stay usable as the zone shrinks, or nobody can bank late in the match. Vault 1 is
   * placed inside the final circle, vault 2 inside the second-to-last circle, the rest anywhere in the
   * arena. Candidates are drawn from inside each target circle (public paths first), keeping the
   * minimum gap when possible and otherwise the candidate farthest from the other Vaults.
   */
  private spawnVaults() {
    this.vaults = [];
    const zone = this.baseZone!;
    const stages = this.zoneStages.map((st) => st.to);
    for (let i = 0; i < RULES.vaultCount; i++) {
      const target: Zone =
        i === 0 && stages.length >= 1
          ? { center: stages[stages.length - 1].center, radius: stages[stages.length - 1].radius * 0.8 }
          : i === 1 && stages.length >= 2
            ? { center: stages[stages.length - 2].center, radius: stages[stages.length - 2].radius * 0.8 }
            : { center: zone.center, radius: zone.radius * 0.75 };
      const rand = () => this.pickPath(target.center, target.radius) ?? randomPointInCircle(target.center, target.radius, this.rng);
      const gapTo = (p: LatLng) => Math.min(Infinity, ...this.vaults.map((v) => distance(v.pos, p)));
      let best = rand();
      for (let tries = 0; tries < 60; tries++) {
        const cand = rand();
        if (gapTo(cand) >= RULES.vaultMinGapM) {
          best = cand;
          break;
        }
        if (gapTo(cand) > gapTo(best)) best = cand;
      }
      this.vaults.push({ id: this.id('v'), pos: best });
    }
  }

  /**
   * Heist objectives. The shared bank and the reboot point sit inside the final circle, so they stay
   * usable to the end. The three vaults close one by one as the zone shrinks: vault 1 lies inside the full
   * arena but outside the first smaller circle, vault 2 inside the first but outside the second, vault 3
   * inside the second but outside the final one. Public paths first, random points as the fallback.
   */
  private spawnHeist() {
    const base = this.baseZone!;
    const circles: Zone[] = [base, ...this.zoneStages.map((st) => st.to)];
    const final = circles[circles.length - 1];
    const inCircle = (z: Zone, f: number) => this.pickPath(z.center, z.radius * f) ?? randomPointInCircle(z.center, z.radius * f, this.rng);
    const bank = inCircle(final, 0.6);
    // the reboot point: far from the bank when the final circle allows it
    let reboot = inCircle(final, 0.8);
    for (let i = 0; i < 30 && distance(reboot, bank) < 30; i++) {
      const c = inCircle(final, 0.8);
      if (distance(c, bank) > distance(reboot, bank)) reboot = c;
    }
    const vaults: HeistVault[] = [];
    for (let i = 0; i < RULES.heist.vaults; i++) {
      const k = Math.min(i, circles.length - 2);
      const outer = circles[k];
      const inner = circles[k + 1];
      const score = (p: LatLng) => {
        // outside the next circle is what matters; then stay apart from the other objectives
        const outside = distance(p, inner.center) - inner.radius;
        const gap = Math.min(distance(p, bank), ...vaults.map((v) => distance(v.pos, p)));
        return (outside > 10 ? 1000 : outside) + Math.min(gap, RULES.vaultMinGapM);
      };
      let best = inCircle(outer, 0.9);
      for (let tries = 0; tries < 80; tries++) {
        const c = inCircle(outer, 0.9);
        if (score(c) > score(best)) best = c;
      }
      vaults.push({ id: this.id('hv'), pos: best, revealed: false, cracked: false, crackerId: null, crackStartedAt: 0 });
    }
    this.heist = {
      vaults,
      bank,
      reboot: { pos: reboot, revealed: false, userId: null, startedAt: 0 },
      bags: [],
      winner: null,
      reason: null,
    };
  }

  /** A Runner starts cracking the vault they stand in, or starts a reboot at the reboot point. */
  heistAction(id: string, action: 'crack' | 'reboot', now = Date.now()): string | null {
    const H = this.heist;
    const p = this.players.get(id);
    if (!H) return 'Not a heist';
    if (this.phase !== 'playing') return 'The heist has not started';
    if (!p || p.role !== 'runner') return 'Runners only';
    if (p.status !== 'active') return 'You are out — a teammate must reboot you';
    if (!p.pos) return 'Waiting for GPS';
    const R = RULES.heist.objectiveM;
    if (H.vaults.some((v) => v.crackerId === p.id) || H.reboot.userId === p.id) return 'You are already holding';
    if (action === 'crack') {
      const v = H.vaults
        .filter((x) => !x.cracked && distance(x.pos, p.pos!) <= R)
        .sort((a, b) => distance(a.pos, p.pos!) - distance(b.pos, p.pos!))[0];
      if (!v) return `Stand inside a vault (${R} m) to crack it`;
      if (!this.inZone(v.pos, now)) return 'That vault is closed (outside the zone)';
      if (v.crackerId) return `${this.players.get(v.crackerId)?.name ?? 'A teammate'} is already cracking it`;
      v.crackerId = p.id;
      v.crackStartedAt = now;
      v.revealed = true;
      this.emit({ type: 'heistAlert', kind: 'crack', pos: v.pos });
      this.log(now, 'info', '🚨 A vault is being cracked!');
      return null;
    }
    if (distance(H.reboot.pos, p.pos) > R) return `Stand inside the reboot point (${R} m)`;
    if (!this.inZone(H.reboot.pos, now)) return 'The reboot point is outside the zone';
    if (H.reboot.userId) return `${this.players.get(H.reboot.userId)?.name ?? 'A teammate'} is already rebooting`;
    if (!this.rebootTarget()) return 'Nobody can be rebooted (each Runner only once)';
    H.reboot.userId = p.id;
    H.reboot.startedAt = now;
    H.reboot.revealed = true;
    this.emit({ type: 'heistAlert', kind: 'reboot', pos: H.reboot.pos });
    this.log(now, 'info', '🚨 A Runner is being rebooted!');
    return null;
  }

  /** The eliminated Runner who has waited longest and has not been rebooted yet. */
  private rebootTarget(): Player | null {
    // connected players first: reviving someone whose phone is gone would waste the team's reboot
    return (
      this.runners
        .filter((r) => r.status === 'eliminated' && !r.rebooted)
        .sort((a, b) => Number(b.connected) - Number(a.connected) || a.eliminatedAt - b.eliminatedAt)[0] ?? null
    );
  }

  private activeRunners() {
    return this.runners.filter((r) => r.status !== 'eliminated');
  }

  /** Where a caught carrier's bag lands: inside the zone, snapped to a nearby public path when there is one. */
  private dropPoint(pos: LatLng, now: number): LatLng {
    const z = this.zoneAt(now)!;
    let p = pos;
    const d = distance(p, z.center);
    if (d > z.radius * 0.9) p = moveToward(z.center, p, z.radius * 0.9);
    let best: LatLng | null = null;
    for (const q of this.arenaPaths()) {
      const dq = distance(q, p);
      if (dq <= RULES.heist.dropSnapM && this.inZone(q, now) && (!best || dq < distance(best, p))) best = q;
    }
    return best ?? p;
  }

  private eliminate(r: Player, h: Player, now: number) {
    const H = this.heist!;
    r.status = 'eliminated';
    r.eliminatedAt = now;
    r.tagsTaken++;
    r.shieldUntil = 0;
    h.tagsMade++;
    for (const v of H.vaults) if (v.crackerId === r.id) v.crackerId = null;
    if (H.reboot.userId === r.id) H.reboot.userId = null;
    const bag = H.bags.find((b) => b.carrierId === r.id);
    if (bag) {
      bag.carrierId = null;
      bag.pos = this.dropPoint(r.pos ?? bag.pos, now);
    }
    this.emit({ type: 'eliminated', runnerId: r.id, hunterId: h.id, droppedBag: !!bag });
    this.log(now, 'tag', `${h.name} caught ${r.name}${bag ? ' — the bag is down!' : ''}`);
    if (this.activeRunners().length === 0) this.finish(now, 'hunters', 'eliminated');
  }

  /** Crack and reboot timers, bag pickups, banking and the early end. Runs every tick in a heist. */
  private tickHeist(now: number) {
    const H = this.heist!;
    const R = RULES.heist.objectiveM;
    for (const v of H.vaults) {
      if (!v.crackerId) continue;
      const c = this.players.get(v.crackerId);
      if (!c || c.status !== 'active' || !c.pos || distance(c.pos, v.pos) > R || !this.inZone(v.pos, now)) {
        v.crackerId = null;
        if (c) this.emit({ type: 'heistCancelled', playerId: c.id, kind: 'crack' });
        continue;
      }
      if (now - v.crackStartedAt >= this.s(RULES.heist.crackS)) {
        v.cracked = true;
        v.crackerId = null;
        c.cracks++;
        H.bags.push({ id: this.id('bag'), vaultId: v.id, pos: { ...v.pos }, carrierId: null });
        this.emit({ type: 'heistCracked', vaultId: v.id, byId: c.id });
        this.log(now, 'info', '💰 A vault was cracked! Grab the bag'); // the feed goes to Hunters too: no names
      }
    }
    const rb = H.reboot;
    if (rb.userId) {
      const u = this.players.get(rb.userId);
      const target = this.rebootTarget();
      if (!u || u.status !== 'active' || !u.pos || distance(u.pos, rb.pos) > R || !target) {
        rb.userId = null;
        if (u) this.emit({ type: 'heistCancelled', playerId: u.id, kind: 'reboot' });
      } else if (now - rb.startedAt >= this.s(RULES.heist.rebootS)) {
        rb.userId = null;
        target.status = 'active';
        target.rebooted = true;
        target.shieldUntil = now + this.s(RULES.heist.rebootShieldS);
        u.reboots++;
        this.emit({ type: 'rebooted', runnerId: target.id, byId: u.id });
        this.log(now, 'info', `🔁 ${target.name} is back in the game!`);
      }
    }
    // bags: pick up, follow the carrier, bank
    for (const b of H.bags) {
      if (b.carrierId) {
        const c = this.players.get(b.carrierId);
        if (!c || c.status !== 'active') {
          b.carrierId = null;
          continue;
        }
        if (c.pos) b.pos = { ...c.pos };
        if (c.pos && distance(c.pos, H.bank) <= R) {
          c.bagsBanked++;
          this.log(now, 'bank', `🏦 ${c.name} banked the bag!`);
          return this.finish(now, 'runners', 'banked');
        }
        continue;
      }
      const taker = this.activeRunners()
        .filter((r) => r.pos && r.vehicleUntil <= now && !H.bags.some((x) => x.carrierId === r.id))
        .filter((r) => distance(r.pos!, b.pos) <= this.pickupRadius(r, now))
        .sort((x, y) => distance(x.pos!, b.pos) - distance(y.pos!, b.pos))[0];
      if (taker) {
        b.carrierId = taker.id;
        b.pos = { ...taker.pos! };
        this.emit({ type: 'bagPicked', runnerId: taker.id });
        this.log(now, 'info', `👜 ${taker.name} has the bag — the Hunters can see them!`);
      }
    }
    if (this.activeRunners().length === 0) return this.finish(now, 'hunters', 'eliminated');
    // nothing left to win with: every vault is closed or cracked and no bag is in play
    const crackable = H.vaults.some((v) => !v.cracked && this.inZone(v.pos, now));
    if (!crackable && H.bags.length === 0) this.finish(now, 'hunters', 'noVaults');
  }

  /* ---------------- zone ---------------- */

  zoneAt(now: number): Zone | null {
    if (!this.baseZone) return null;
    let z: Zone = this.baseZone;
    for (const st of this.zoneStages) {
      if (now >= st.endAt) z = st.to;
      else if (now >= st.startAt) {
        const f = (now - st.startAt) / (st.endAt - st.startAt);
        return { center: lerpPoint(st.from.center, st.to.center, f), radius: st.from.radius + (st.to.radius - st.from.radius) * f };
      } else break;
    }
    return z;
  }

  private nextZone(now: number): (Zone & { at: number }) | null {
    for (const st of this.zoneStages) {
      if (now < st.startAt && now >= st.startAt - this.s(RULES.zoneWarnS)) return { ...st.to, at: st.startAt };
      if (now >= st.startAt && now < st.endAt) return { ...st.to, at: st.startAt };
    }
    return null;
  }

  private inZone(pos: LatLng, now: number): boolean {
    const z = this.zoneAt(now);
    return !z || distance(pos, z.center) <= z.radius;
  }

  private vaultOpen(v: Vault, now: number) {
    return this.inZone(v.pos, now) && !((v.lockedUntil ?? 0) > now);
  }

  /* ---------------- treasures ---------------- */

  private spawnPoint(now: number, edgeBias = false): LatLng {
    const z = this.zoneAt(now)!;
    const nz = this.nextZone(now);
    const target = nz ?? z; // spawn where the zone is going, so loot doesn't vanish immediately
    const rand = () =>
      (edgeBias ? this.pickPath(target.center, target.radius * 0.9, target.radius * 0.65) : null) ??
      this.pickPath(target.center, target.radius * 0.9) ??
      (edgeBias
        ? (() => {
            const th = this.rng() * Math.PI * 2;
            const r = target.radius * (0.65 + this.rng() * 0.25);
            return offset(target.center, r * Math.cos(th), r * Math.sin(th));
          })()
        : randomPointInCircle(target.center, target.radius * 0.9, this.rng));
    let best = rand();
    for (let tries = 0; tries < 25; tries++) {
      const cand = rand();
      const farFromPlayers = [...this.players.values()].every((p) => !p.pos || distance(p.pos, cand) >= RULES.treasureMinGapM);
      const farFromTreasure = this.treasures.every((t) => distance(t.pos, cand) >= 15);
      if (farFromPlayers && farFromTreasure) {
        best = cand;
        break;
      }
    }
    return best;
  }

  /* ---------------- public paths ---------------- */

  /** Store walkable points fetched around `center` (the host's position when fetched). */
  setPaths(center: LatLng, pts: LatLng[]) {
    this.paths = pts;
    this.pathsCenter = center;
    this.pathsStatus = pts.length ? 'ready' : 'failed';
    this.pathPoolCache = null;
  }

  /** Path points usable this round: only if they were fetched near where the arena actually is. */
  private arenaPaths(): LatLng[] {
    if (!this.origin || !this.pathsCenter || !this.paths.length) return [];
    if (distance(this.origin, this.pathsCenter) > 120) return []; // stale: host moved since the fetch
    const R = this.baseZone?.radius ?? 0;
    const key = `${this.round}:${this.origin.lat}:${this.origin.lng}:${R}:${this.paths.length}`;
    if (this.pathPoolCache?.key !== key) {
      this.pathPoolCache = { key, pts: this.paths.filter((p) => distance(p, this.origin!) <= R) };
    }
    // too few points means the map data is thin here; random spawns are the better fallback
    return this.pathPoolCache.pts.length >= 12 ? this.pathPoolCache.pts : [];
  }

  /** A random public-path point between `minR` and `maxR` from `center`, or null if there is none. */
  private pickPath(center: LatLng, maxR: number, minR = 0): LatLng | null {
    const pool = this.arenaPaths();
    if (!pool.length) return null;
    const ok = pool.filter((p) => {
      const d = distance(p, center);
      return d <= maxR && d >= minR;
    });
    return ok.length ? ok[Math.floor(this.rng() * ok.length)] : null;
  }

  private pickKind(): TreasureKind {
    const k = RULES.kinds;
    const total = k.bronze.weight + k.silver.weight + k.gold.weight;
    let r = this.rng() * total;
    if ((r -= k.bronze.weight) < 0) return 'bronze';
    if ((r -= k.silver.weight) < 0) return 'silver';
    return 'gold';
  }

  private refillTreasures(now: number) {
    // rigged coins still count: Runners see them as part of the usual number of coins
    const regular = this.treasures.filter((t) => t.kind !== 'mystery').length + this.baits.length;
    const want = Math.max(RULES.minTreasures, this.runners.length * RULES.treasuresPerRunner);
    for (let i = regular; i < want; i++) {
      const kind = this.pickKind();
      this.treasures.push({
        id: this.id('t'),
        kind,
        pos: this.spawnPoint(now, kind === 'gold'),
        value: RULES.kinds[kind as 'bronze' | 'silver' | 'gold'].value,
      });
    }
  }

  /* ---------------- input ---------------- */

  /** A GPS fix from a phone. Returns false if the fix was rejected. */
  onPosition(id: string, pos: LatLng, acc: number, now = Date.now()): boolean {
    const p = this.players.get(id);
    if (!p || p.bot) return false;
    if (!isFinite(pos.lat) || !isFinite(pos.lng) || Math.abs(pos.lat) > 90 || Math.abs(pos.lng) > 180) return false;
    if (acc > RULES.maxAccuracyM) return false;

    if (p.pos && p.lastFixAt) {
      const dt = (now - p.lastFixAt) / 1000;
      const d = distance(p.pos, pos);
      if (dt > 0) {
        const v = d / dt;
        if (v > RULES.maxJumpSpeed && d > 30) return false; // GPS jump
        p.speed = p.speed * 0.5 + v * 0.5;
        if (p.speed > RULES.vehicleSpeed) {
          if (!p.fastSince) p.fastSince = now;
          if (now - p.fastSince > RULES.vehicleSustainS * 1000) p.vehicleUntil = now + 5000;
        } else p.fastSince = 0;
        const active = this.phase === 'playing' || this.phase === 'headstart';
        if (active && p.speed < RULES.vehicleSpeed && d < 50) {
          p.distanceM += d;
          p.topSpeed = Math.max(p.topSpeed, Math.min(p.speed, RULES.vehicleSpeed));
          if (p.speed >= RULES.sprintSpeed && !p.sprinting) {
            p.sprinting = true;
            p.sprints++;
          } else if (p.speed < RULES.sprintSpeed * 0.7) p.sprinting = false;
        }
      }
    }
    p.pos = pos;
    p.acc = acc;
    p.lastFixAt = now;

    // Hunter must stay near the start point during the head start.
    if (this.phase === 'headstart' && p.role === 'hunter' && this.origin && distance(pos, this.origin) > RULES.hunterLockM) {
      if (p.frozenUntil < this.startsAt) {
        p.frozenUntil = this.startsAt + this.s(RULES.hunterEarlyFreezeS);
        this.emit({ type: 'error', playerId: p.id, message: 'You left the start early — frozen for 15 s after the hunt begins' });
      }
    }
    if (this.phase === 'playing') {
      this.checkBarricades(p, now);
      // Classic only: a heist has no treasure, crates or bait (bags are handled in tickHeist)
      if (!this.heist) {
        if (p.role === 'runner') this.checkPickups(p, now);
        else this.checkCrate(p, now);
      }
    }
    return true;
  }

  /**
   * Barricade crossings. GPS jitters 10–25 m, so a crossing only counts when a player goes from clearly
   * one side (≥ barricadeSideM from the line) to clearly the other, the move passes through the line
   * itself, and two fixes in a row confirm the new side. The owner is immune; each barricade hits a
   * player at most once.
   */
  private checkBarricades(p: Player, now: number) {
    if (!p.pos || p.acc > RULES.barricadeMaxAccM) return;
    for (const b of this.barricades) {
      if (b.ownerId === p.id || b.expiresAt <= now || b.hit.includes(p.id)) continue;
      if (this.heist && p.role !== 'hunter') continue; // team play: barricades only stop Hunters
      const d = sideOfLine(p.pos, b.a, b.b);
      if (Math.abs(d) < RULES.barricadeSideM) continue;
      const side = Math.sign(d);
      const st = b.sides[p.id];
      if (!st || side === st.side) {
        b.sides[p.id] = { side, pos: { ...p.pos } };
        continue;
      }
      const crossedNow = segmentsCross(st.pos, p.pos, b.a, b.b);
      if (st.pend?.side !== side) {
        st.pend = { side, crossed: crossedNow };
        continue;
      }
      const crossed = st.pend.crossed || crossedNow;
      b.sides[p.id] = { side, pos: { ...p.pos } };
      if (!crossed) continue; // walked around the end
      if (this.heist) {
        // no points in a heist: the Hunter is frozen instead (cannot tag)
        p.frozenUntil = Math.max(p.frozenUntil, now + this.s(RULES.heist.barricadeFreezeS));
        b.hit.push(p.id);
        this.emit({ type: 'barricadeHit', playerId: p.id, ownerId: b.ownerId, penalty: 0, frozenS: RULES.heist.barricadeFreezeS });
        continue;
      }
      const penalty = RULES.barricadePenalty;
      if (p.role === 'hunter') p.hunterPoints -= penalty;
      else p.banked -= penalty;
      p.penaltyHidden += penalty; // the public score catches up at the next ping
      b.hit.push(p.id);
      this.emit({ type: 'barricadeHit', playerId: p.id, ownerId: b.ownerId, penalty });
    }
  }

  /** The Hunter walks into their crate to get a Hunter power-up (only if their slot is empty). */
  private checkCrate(p: Player, now: number) {
    const c = this.hunterCrate;
    if (!c || !p.pos || p.role !== 'hunter' || p.powerUp || p.vehicleUntil > now) return;
    if (distance(p.pos, c.pos) > this.pickupRadius(p, now)) return;
    const pu = HUNTER_POWER_UPS[Math.floor(this.rng() * HUNTER_POWER_UPS.length)];
    p.powerUp = pu;
    this.hunterCrate = null;
    this.nextCrateAt = now + this.s(RULES.hunterCrateEveryS);
    this.emit({ type: 'powerup', playerId: p.id, powerUp: pu, points: 0 });
  }

  pickupRadius(p: Player, now: number) {
    const base = Math.min(RULES.pickupMaxM, Math.max(RULES.pickupMinM, p.acc));
    return p.magnetUntil > now ? base * 2 : base;
  }

  private checkPickups(p: Player, now: number) {
    if (!p.pos || p.vehicleUntil > now) return;
    const r = this.pickupRadius(p, now);
    const sprintBoost = p.adrenalineUntil > now && p.speed >= RULES.sprintSpeed ? 2 : 1;
    const mult = (this.isFrenzy(now) ? 2 : 1) * sprintBoost;
    // Bait looks like gold to Runners; grabbing it shows you live to the Hunter
    for (const b of [...this.baits]) {
      if (distance(p.pos, b.pos) > r) continue;
      this.baits = this.baits.filter((x) => x.id !== b.id);
      p.exposedUntil = now + this.s(RULES.baitRevealS);
      p.exposedWhy = 'bait';
      this.emit({ type: 'baited', runnerId: p.id });
    }
    for (const t of [...this.treasures]) {
      if (distance(p.pos, t.pos) > r) continue;
      this.treasures = this.treasures.filter((x) => x.id !== t.id);
      if (t.kind === 'mystery') {
        const roll = this.rng();
        if (roll >= RULES.mysteryPowerUpChance) {
          const pts = Math.round(this.rng() * 10) * 10;
          p.carried += pts * mult;
          this.emit({ type: 'powerup', playerId: p.id, powerUp: null, points: pts * mult });
        } else {
          const pu = POWER_UPS[Math.floor(this.rng() * POWER_UPS.length)];
          p.powerUp = pu;
          this.emit({ type: 'powerup', playerId: p.id, powerUp: pu, points: 0 });
        }
        this.emit({ type: 'collected', playerId: p.id, kind: 'mystery', value: 0, pos: t.pos });
      } else {
        p.carried += t.value * mult;
        this.emit({ type: 'collected', playerId: p.id, kind: t.kind, value: t.value * mult, pos: t.pos });
      }
    }
    const pt = this.publicTreasure;
    if (pt && distance(p.pos, pt.pos) <= r) {
      p.carried += RULES.publicValue * mult;
      this.emit({ type: 'collected', playerId: p.id, kind: 'public', value: RULES.publicValue * mult, pos: pt.pos });
      this.log(now, 'public', `${p.name} grabbed the public treasure!`);
      this.publicTreasure = null;
    }
    this.refillTreasures(now);
  }

  tag(hunterId: string, runnerId: string, now = Date.now()): string | null {
    const h = this.players.get(hunterId);
    const r = this.players.get(runnerId);
    if (this.phase !== 'playing') return 'The hunt has not started';
    if (!h || h.role !== 'hunter') return 'Only the Hunter can tag';
    if (!r || r.role !== 'runner') return 'Not a runner';
    if (h.frozenUntil > now) return 'You are frozen';
    if (h.vehicleUntil > now) return 'Too fast — on foot only';
    if (!h.pos || !r.pos) return 'Waiting for GPS';
    if (!this.inZone(h.pos, now)) return 'You must be inside the zone to tag';
    if (this.heist && r.status !== 'active') return `${r.name} is already out`;
    if (r.shieldUntil > now) return `${r.name} is shielded`;
    if (this.heist) {
      const d = distance(h.pos, r.pos);
      if (d > RULES.tagRangeM) return this.tooFar(r, d);
      this.eliminate(r, h, now);
      return null;
    }
    if (r.retagUntil > now) return `${r.name} was tagged recently`;
    if (this.vaultProtected(r, now)) return `${r.name} is safe inside a Vault`;
    const d = distance(h.pos, r.pos);
    if (d > RULES.tagRangeM) return this.tooFar(r, d);

    const isLeader = this.leaderId() === r.id;
    const stolen = Math.floor(r.carried * RULES.tagStealFraction);
    const bounty = isLeader ? Math.round(stolen * RULES.leaderBounty) : 0;
    r.carried -= stolen;
    r.tagsTaken++;
    r.shieldUntil = now + this.s(RULES.tagShieldS);
    r.retagUntil = now + this.s(RULES.retagCooldownS);
    r.hiddenFromPing = true;
    h.hunterPoints += stolen + bounty + RULES.tagBonus;
    h.tagsMade++;
    this.emit({ type: 'tagged', hunterId: h.id, runnerId: r.id, stolen, bounty });
    this.log(now, 'tag', `${h.name} tagged ${r.name} (+${stolen + bounty + RULES.tagBonus})`);
    return null;
  }

  /** A refused tag only states the distance inside the tag list's range (otherwise it would be a position oracle). */
  private tooFar(r: Player, d: number) {
    return d <= RULES.tagRangeM * 2 ? `${r.name} is ${Math.round(d)} m away — get closer` : `${r.name} is too far away — get closer`;
  }

  private vaultProtected(r: Player, now: number) {
    if (!r.vaultId) return false;
    const v = this.vaults.find((x) => x.id === r.vaultId);
    return !!v && this.vaultOpen(v, now) && now - r.vaultEnteredAt <= this.s(RULES.vaultMaxStayS);
  }

  useAbility(id: string, ability: 'scan' | 'silent', now = Date.now()): string | null {
    const h = this.players.get(id);
    if (!h || h.role !== 'hunter') return 'Hunter only';
    if (this.phase !== 'playing') return 'The hunt has not started';
    if (ability === 'scan') {
      if (h.jammedUntil > now) return 'Scan is jammed';
      if (h.scanReadyAt > now) return 'Scan is recharging';
      h.scanReadyAt = now + this.s(RULES.scanCooldownS);
      h.scanUntil = now + this.s(RULES.scanShowS);
      return null;
    }
    if (h.silentUsed) return 'Silent step already used';
    h.silentUsed = true;
    h.silentUntil = now + this.s(RULES.silentStepS);
    return null;
  }

  usePowerUp(id: string, input: PowerUpInput = {}, now = Date.now()): string | null {
    const p = this.players.get(id);
    if (!p || !p.powerUp) return 'No power-up';
    if (this.phase !== 'playing') return 'The hunt has not started';
    if (p.status === 'eliminated') return 'You are out — a teammate must reboot you';
    const hunterPu = (HUNTER_POWER_UPS as PowerUp[]).includes(p.powerUp);
    if (hunterPu !== (p.role === 'hunter')) {
      p.powerUp = null; // left over from a role swap
      return 'That power-up is not for your role';
    }
    const validPoint = (q: unknown): q is LatLng =>
      !!q && typeof q === 'object' && isFinite((q as LatLng).lat) && isFinite((q as LatLng).lng) &&
      Math.abs((q as LatLng).lat) <= 90 && Math.abs((q as LatLng).lng) <= 180;
    switch (p.powerUp) {
      case 'ghost':
        p.hiddenFromPing = true;
        break;
      case 'decoy':
        p.decoyNext = true;
        break;
      case 'magnet':
        p.magnetUntil = now + this.s(RULES.magnetS);
        break;
      case 'shield':
        p.shieldUntil = now + this.s(RULES.shieldS);
        break;
      case 'barricade': {
        if (this.barricades.some((b) => b.ownerId === p.id && b.expiresAt > now)) return 'You already have a barricade up';
        const [a0, b0] = input.points ?? [];
        if (!validPoint(a0) || !validPoint(b0)) return 'Tap two points on the map';
        const a = { lat: Number(a0.lat), lng: Number(a0.lng) };
        const b1 = { lat: Number(b0.lat), lng: Number(b0.lng) };
        if (!this.inZone(a, now) || !this.inZone(b1, now)) return 'Barricades must be inside the zone';
        const shaped = shapeBarricade(a, b1);
        if (!shaped) return 'Draw a longer line';
        const [A, B] = shaped;
        this.barricades.push({ id: this.id('b'), ownerId: p.id, a: A, b: B, expiresAt: now + this.s(RULES.barricadeS), sides: {}, hit: [] });
        this.emit({ type: 'barricade', ownerId: p.id });
        this.log(now, 'info', `🚧 ${p.name} put up a barricade`);
        break;
      }
      case 'flare': {
        const t = input.target ? this.players.get(String(input.target)) : undefined;
        if (!t || t.role !== 'runner' || t.id === p.id) return 'Pick another Runner';
        if (!t.pos) return `${t.name} has no location yet`;
        t.exposedUntil = now + this.s(RULES.flareS);
        t.exposedWhy = 'flare';
        this.emit({ type: 'flared', runnerId: t.id, byId: p.id });
        break;
      }
      case 'adrenaline':
        p.adrenalineUntil = now + this.s(RULES.adrenalineS);
        break;
      case 'spyglass':
        p.spyglassUntil = now + this.s(RULES.spyglassS);
        break;
      case 'jammer':
        for (const h of this.hunters) {
          h.jammedUntil = now + this.s(RULES.jammerS);
          h.scanUntil = 0;
        }
        this.emit({ type: 'jammed', byId: p.id });
        break;
      case 'quickbank':
        p.quickBank = true;
        break;
      case 'bait': {
        // Rig an existing coin rather than adding one: nothing changes in what Runners receive
        // (same id, kind, value, spot, and the same number of coins), so it cannot be spotted.
        const q = input.points?.[0];
        if (!validPoint(q)) return 'Tap a coin to rig it';
        const tap = { lat: Number(q.lat), lng: Number(q.lng) };
        let best: Treasure | null = null;
        for (const t of this.treasures) {
          if (t.kind === 'mystery' || distance(t.pos, tap) > RULES.baitPickM) continue;
          if (!best || distance(t.pos, tap) < distance(best.pos, tap)) best = t;
        }
        if (!best) return 'Tap closer to a coin to rig it';
        const rigged = best;
        this.treasures = this.treasures.filter((t) => t.id !== rigged.id);
        this.baits.push({ ...rigged, ownerId: p.id, expiresAt: now + this.s(RULES.baitLifeS) });
        break;
      }
      case 'lockdown': {
        const v = this.vaults.find((x) => x.id === input.target);
        if (!v) return 'Pick a Vault';
        if (!this.vaultOpen(v, now)) return 'That Vault is already closed';
        if (this.vaults.filter((x) => this.vaultOpen(x, now)).length < 2) return 'You cannot close the last open Vault';
        v.lockedUntil = now + this.s(RULES.lockdownS);
        this.emit({ type: 'lockdown', vaultId: v.id });
        this.log(now, 'info', `🔒 The Hunter locked a Vault for ${RULES.lockdownS} s`);
        break;
      }
      case 'tracker': {
        const t = input.target ? this.players.get(String(input.target)) : undefined;
        if (!t || t.role !== 'runner') return 'Pick a Runner';
        if (!p.pos || !t.pos || distance(p.pos, t.pos) > RULES.trackerRangeM) return `Get within ${RULES.trackerRangeM} m to track`;
        t.trackedPings = RULES.trackerPings;
        this.emit({ type: 'tracked', runnerId: t.id });
        break;
      }
    }
    p.powerUp = null;
    return null;
  }

  /* ---------------- tick ---------------- */

  isFrenzy(now: number) {
    return this.phase === 'playing' && now >= this.endsAt - this.s(RULES.frenzyS);
  }

  tick(now = Date.now()) {
    const dt = Math.max(0, Math.min(2, (now - this.lastTickAt) / 1000));
    this.lastTickAt = now;

    // replace a Hunter who has been gone too long
    if (this.phase === 'headstart' || this.phase === 'playing') {
      for (const h of this.hunters) {
        if (!h.bot && !h.connected && now - h.disconnectedAt > RULES.disconnectGraceS * 1000) {
          // in a heist the team carries on while another Hunter is still here
          if (this.heist && this.hunters.some((x) => x !== h && (x.connected || x.bot))) continue;
          const H = this.heist;
          const busy = (r: Player) =>
            H ? Number(H.bags.some((b) => b.carrierId === r.id) || H.vaults.some((v) => v.crackerId === r.id) || H.reboot.userId === r.id) : 0;
          const sub = this.runners
            .filter((r) => r.connected && r.status !== 'eliminated')
            .sort((a, b) => busy(a) - busy(b) || a.banked + a.carried - (b.banked + b.carried))[0];
          if (sub) {
            if (this.heist) {
              // the new Hunter lets go of anything they held as a Runner
              const H = this.heist;
              for (const v of H.vaults) if (v.crackerId === sub.id) v.crackerId = null;
              if (H.reboot.userId === sub.id) H.reboot.userId = null;
              const bag = H.bags.find((b) => b.carrierId === sub.id);
              if (bag) {
                bag.carrierId = null;
                bag.pos = this.dropPoint(sub.pos ?? bag.pos, now);
              }
              h.status = 'eliminated'; // the absent Hunter joins the Runners as out, until rebooted
              h.eliminatedAt = now;
            }
            h.role = 'runner';
            sub.role = 'hunter';
            h.powerUp = null;
            sub.powerUp = null;
            this.refreshRedCircle(sub, now);
            this.log(now, 'info', `${sub.name} is now the Hunter`);
            if (this.heist && this.phase === 'playing' && this.activeRunners().length === 0) return this.finish(now, 'hunters', 'eliminated');
          }
        }
      }
    }

    if (this.phase === 'headstart') {
      if (now >= this.headstartEndsAt) {
        this.phase = 'playing';
        this.emit({ type: 'phase', phase: 'playing' });
        this.log(now, 'info', 'The hunt is on!');
      } else return;
    }
    if (this.phase !== 'playing') return;

    if (now >= this.endsAt) return this.finish(now);

    // zone warnings & shrink events
    for (const st of this.zoneStages) {
      if (!st.warned && now >= st.startAt - this.s(RULES.zoneWarnS)) {
        st.warned = true;
        this.emit({ type: 'zoneNext', at: st.startAt });
        this.log(now, 'zone', 'The zone will shrink in 30 s');
      }
      if (!st.done && now >= st.startAt) {
        st.done = true;
        this.emit({ type: 'zoneShrink' });
      }
    }
    const zone = this.zoneAt(now)!;

    if (this.heist) this.tickHeist(now);
    if (this.phase !== 'playing') return; // the heist just ended

    // remove loot that fell outside the zone
    const before = this.treasures.length;
    this.treasures = this.treasures.filter((t) => distance(t.pos, zone.center) <= zone.radius);
    if (this.treasures.length !== before) this.refillTreasures(now);

    // mystery boxes (Classic only: a heist has no treasure)
    if (!this.heist && now >= this.nextMysteryAt) {
      this.nextMysteryAt = now + this.s(RULES.mysteryEveryS);
      this.treasures.push({ id: this.id('m'), kind: 'mystery', pos: this.spawnPoint(now), value: 0 });
    }

    // hunter crates (only while a human hunts: the bot does not use power-ups)
    if (!this.heist && !this.hunterCrate && now >= this.nextCrateAt && this.hunters.some((h) => !h.bot)) {
      this.hunterCrate = { id: this.id('c'), pos: this.spawnPoint(now) };
    }
    if (this.hunterCrate && distance(this.hunterCrate.pos, zone.center) > zone.radius) this.hunterCrate.pos = this.spawnPoint(now);

    // expire barricades and bait; bait outside the zone disappears
    this.barricades = this.barricades.filter((b) => b.expiresAt > now);
    if (this.baits.length) {
      const keep: Bait[] = [];
      let culled = false;
      for (const b of this.baits) {
        if (distance(b.pos, zone.center) > zone.radius) culled = true; // gone like any coin outside the zone
        else if (b.expiresAt > now) keep.push(b);
        else this.treasures.push({ id: b.id, kind: b.kind, pos: b.pos, value: b.value }); // a real coin again
      }
      this.baits = keep;
      if (culled) this.refillTreasures(now);
    }

    // frenzy
    if (!this.frenzyAnnounced && this.isFrenzy(now)) {
      this.frenzyAnnounced = true;
      this.emit({ type: 'frenzy' });
      this.log(now, 'frenzy', 'FRENZY! Double treasure, pings every 30 s');
    }

    // pings
    if (now >= this.nextPingAt) this.doPing(now);

    // public treasure lifecycle
    const pt = this.publicTreasure;
    if (pt) {
      if (now >= pt.expiresAt) this.publicTreasure = null;
      else if (!pt.hunterNotified && now >= pt.revealAt) {
        pt.hunterNotified = true;
        this.emit({ type: 'publicTreasure', forRole: 'hunter' });
      }
    }

    // bots
    for (const h of this.hunters) if (h.bot) this.tickBot(h, now, dt);

    // per-runner state
    for (const r of this.runners) {
      if (!r.pos) continue;
      // outside zone drain
      r.outside = distance(r.pos, zone.center) > zone.radius;
      if (r.outside) r.carried = Math.max(0, r.carried - RULES.outsideDrainPerS * dt);

      // vault banking
      const v = this.vaults.find((x) => this.vaultOpen(x, now) && distance(x.pos, r.pos!) <= RULES.vaultRadiusM);
      if (v && r.vaultBlockedUntil <= now) {
        if (r.vaultId !== v.id) {
          r.vaultId = v.id;
          r.vaultEnteredAt = now;
        }
        const stay = now - r.vaultEnteredAt;
        if (stay >= this.bankHold(r) && r.carried >= 1) {
          const amt = Math.floor(r.carried);
          r.quickBank = false;
          r.banked += amt;
          r.biggestBank = Math.max(r.biggestBank, amt);
          r.carried = 0;
          this.emit({ type: 'banked', playerId: r.id, amount: amt });
          this.log(now, 'bank', `${r.name} banked ${amt}`);
        }
        if (stay > this.s(RULES.vaultMaxStayS)) {
          r.vaultBlockedUntil = now + this.s(RULES.vaultCooldownS);
          r.vaultId = null;
          this.emit({ type: 'error', playerId: r.id, message: 'Vault time is up — leave for 30 s' });
        }
      } else if (!v) {
        r.vaultId = null;
      }

      // heartbeat
      const near = r.status !== 'eliminated' && this.hunters.some((h) => h.pos && distance(h.pos, r.pos!) <= RULES.heartbeatM);
      if (near !== r.danger) {
        r.danger = near;
        this.emit({ type: 'heartbeat', playerId: r.id, on: near });
      }
    }

    // hunters: red circle refresh + vault camping
    for (const h of this.hunters) {
      if (!h.pos) continue;
      if (now - h.redCircleAt >= this.s(RULES.redCircleRefreshS) && h.silentUntil <= now) this.refreshRedCircle(h, now);
      // red circle must always contain the hunter; refresh early if they walked out of it
      if (h.redCircle && distance(h.redCircle, h.pos) > RULES.redCircleRadiusM && h.silentUntil <= now) this.refreshRedCircle(h, now);

      const camp = this.vaults.find((v) => this.vaultOpen(v, now) && distance(v.pos, h.pos!) <= RULES.vaultCampM);
      if (camp) {
        if (h.campVaultId !== camp.id) {
          h.campVaultId = camp.id;
          h.campSince = now;
        } else if (now - h.campSince > this.s(RULES.vaultCampS) && h.revealUntil < now) {
          h.revealUntil = now + this.s(RULES.campRevealS);
          h.campSince = now;
          this.emit({ type: 'reveal', hunterId: h.id });
          this.log(now, 'info', `${h.name} was caught camping a Vault — revealed!`);
        }
      } else h.campVaultId = null;
    }
  }

  private bankHold(r: Player) {
    return this.s(r.quickBank ? RULES.quickBankHoldS : RULES.bankHoldS);
  }

  private refreshRedCircle(h: Player, now: number) {
    if (!h.pos) return;
    const off = randomPointInCircle(h.pos, RULES.redCircleRadiusM * 0.85, this.rng);
    h.redCircle = off;
    h.redCircleAt = now;
  }

  private doPing(now: number) {
    const leader = this.leaderId();
    const positions: { id: string; pos: LatLng; leader: boolean }[] = [];
    for (const r of this.runners) {
      if (!r.pos || r.status === 'eliminated') continue; // eliminated Runners are out of play
      if (r.trackedPings > 0) {
        // a Tracker beats Ghost and Decoy; their effects wait for a later ping
        r.trackedPings--;
        positions.push({ id: r.id, pos: r.pos, leader: r.id === leader });
        continue;
      }
      if (r.hiddenFromPing) {
        r.hiddenFromPing = false;
        continue;
      }
      let pos = r.pos;
      if (r.decoyNext) {
        r.decoyNext = false;
        const d = RULES.decoyMinM + this.rng() * (RULES.decoyMaxM - RULES.decoyMinM);
        const th = this.rng() * Math.PI * 2;
        pos = offset(r.pos, d * Math.cos(th), d * Math.sin(th));
      }
      positions.push({ id: r.id, pos, leader: r.id === leader });
    }
    this.lastPing = { at: now, positions };
    for (const p of this.players.values()) p.penaltyHidden = 0; // scores catch up with barricade penalties
    const every = this.isFrenzy(now) ? RULES.pingEveryFrenzyS : RULES.pingEveryS;
    this.nextPingAt = now + this.s(every);
    this.emit({ type: 'ping', at: now });

    // public treasure spawns with every ping (Classic only)
    if (!this.heist) this.publicTreasure = {
      id: this.id('p'),
      pos: this.spawnPoint(now),
      spawnedAt: now,
      revealAt: now + this.s(RULES.publicHunterDelayS),
      expiresAt: now + this.s(RULES.publicLifeS),
      hunterNotified: false,
    };
    if (!this.heist) {
      this.emit({ type: 'publicTreasure', forRole: 'runner' });
      this.log(now, 'public', 'Public treasure spotted!');
    }

    // bot hunters head to the nearest pinged runner
    for (const h of this.hunters) {
      if (!h.bot || !h.pos) continue;
      let best: LatLng | null = null;
      for (const p of positions) if (!best || distance(h.pos, p.pos) < distance(h.pos, best)) best = p.pos;
      h.botTarget = best;
    }
  }

  private tickBot(h: Player, now: number, dt: number) {
    if (!h.pos) h.pos = this.origin ? { ...this.origin } : null;
    if (!h.pos) return;
    // head for a Runner exposed by a Flare or Bait
    for (const r of this.runners) if (r.pos && r.exposedUntil > now) h.botTarget = r.pos;
    // chase any runner it can "see"
    let target: Player | null = null;
    for (const r of this.runners) {
      if (!r.pos || r.shieldUntil > now || r.retagUntil > now) continue;
      const d = distance(h.pos, r.pos);
      if (d <= RULES.botSightM && (!target || d < distance(h.pos, target.pos!))) target = r;
    }
    const zone = this.zoneAt(now)!;
    let goal = target?.pos ?? h.botTarget ?? zone.center;
    if (!target && h.botTarget && distance(h.pos, h.botTarget) < 5) h.botTarget = null;
    if (distance(goal, zone.center) > zone.radius) goal = zone.center;
    const before = h.pos;
    h.pos = moveToward(h.pos, goal, RULES.botHunterSpeed * dt);
    h.distanceM += distance(before, h.pos);
    h.lastFixAt = now;
    this.checkBarricades(h, now);
    if (target && target.pos && distance(h.pos, target.pos) <= RULES.botTagM) this.tag(h.id, target.id, now);
  }

  private finish(_now: number, winner?: HeistWinner, reason?: HeistEndReason) {
    this.phase = 'ended';
    const H = this.heist;
    if (H) {
      H.winner = winner ?? 'hunters';
      H.reason = reason ?? 'time';
      for (const v of H.vaults) v.crackerId = null;
      H.reboot.userId = null;
      this.emit({ type: 'heistEnd', winner: H.winner, reason: H.reason });
    }
    const pts = RULES.heist.score;
    const heistScore = (p: Player) =>
      p.role === 'hunter'
        ? (H!.winner === 'hunters' ? pts.win : 0) + p.tagsMade * pts.catch
        : (H!.winner === 'runners' ? pts.win : 0) + p.cracks * pts.crack + p.bagsBanked * pts.bank + p.reboots * pts.reboot;
    const rows: ResultRow[] = [...this.players.values()].map((p) => {
      const score = H ? heistScore(p) : p.role === 'hunter' ? Math.round(p.hunterPoints) : Math.round(p.banked + p.carried * 0.5);
      p.total += score;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        role: p.role,
        score,
        total: p.total,
        distanceM: Math.round(p.distanceM),
        topSpeed: Math.round(p.topSpeed * 10) / 10,
        sprints: p.sprints,
        kcal: kcalFromMeters(p.distanceM),
        tagsTaken: p.tagsTaken,
        tagsMade: p.tagsMade,
        awards: [],
        ...(H ? { cracks: p.cracks, bagsBanked: p.bagsBanked, reboots: p.reboots } : {}),
      };
    });
    rows.sort((a, b) => b.score - a.score || b.distanceM - a.distanceM);
    const award = (name: string, pick: (r: ResultRow[]) => ResultRow | undefined) => {
      const w = pick(rows);
      if (w) w.awards.push(name);
    };
    award('Champion', (r) => r[0]);
    award('Ghost', (r) => [...r].filter((x) => x.role === 'runner').sort((a, b) => a.tagsTaken - b.tagsTaken || b.score - a.score)[0]);
    award('Apex Hunter', (r) => [...r].filter((x) => x.role === 'hunter').sort((a, b) => b.score - a.score)[0]);
    award('Marathoner', (r) => [...r].sort((a, b) => b.distanceM - a.distanceM)[0]);
    this.results = {
      round: this.round,
      rows,
      ...(H
        ? {
            heist: {
              winner: H.winner!,
              reason: H.reason!,
              vaultsCracked: H.vaults.filter((v) => v.cracked).length,
              bagsBanked: rows.reduce((n, r) => n + (r.bagsBanked ?? 0), 0),
              reboots: rows.reduce((n, r) => n + (r.reboots ?? 0), 0),
            },
          }
        : {}),
    };
    this.publicTreasure = null;
    this.emit({ type: 'phase', phase: 'ended' });
  }

  /* ---------------- views ---------------- */

  publicPlayers(_now?: number): PlayerPublic[] {
    return [...this.players.values()]
      .sort((a, b) => a.joinOrder - b.joinOrder)
      .map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        role: p.role,
        // barricade penalties stay out of the public score until the next ping (see penaltyHidden)
        score: Math.round((p.role === 'hunter' ? p.hunterPoints : p.banked) + (this.phase === 'ended' ? 0 : (p.penaltyHidden ?? 0))), // ?? 0: matches saved before this field existed
        connected: p.connected || p.bot,
        bot: p.bot || undefined,
        isHost: p.id === this.hostId,
        ready: p.ready,
      }))
;
  }

  /** The fog-of-war filter: each player only ever receives what their role may see. */
  viewFor(id: string, now = Date.now()): Snapshot {
    const p = this.players.get(id) ?? null;
    const zone = this.zoneAt(now);
    const isHunter = p?.role === 'hunter';
    const active = this.phase === 'playing' || this.phase === 'headstart';
    const showPing = this.lastPing && now - this.lastPing.at < this.s(RULES.pingVisibleS) + 2000;

    const jammed = !!p && isHunter && p.jammedUntil > now;
    let scanBearing: number | null = null;
    if (p && isHunter && !jammed && p.scanUntil > now && p.pos) {
      let best: Player | null = null;
      for (const r of this.runners) {
        if (!r.pos || r.status === 'eliminated') continue;
        if (!best || distance(p.pos, r.pos) < distance(p.pos, best.pos!)) best = r;
      }
      if (best?.pos) scanBearing = bearing(p.pos, best.pos);
    }

    const pt = this.publicTreasure;
    const publicTreasure = pt
      ? {
          id: pt.id,
          pos: !isHunter || now >= pt.revealAt ? pt.pos : null,
          revealAt: pt.revealAt,
          expiresAt: pt.expiresAt,
        }
      : null;

    let bankProgress = 0;
    if (p?.vaultId && p.role === 'runner') bankProgress = Math.min(1, (now - p.vaultEnteredAt) / this.bankHold(p));
    const isRunner = p?.role === 'runner';

    // Runners see bait as ordinary gold, ordered by id like everything else, so it cannot be singled out.
    // The Hunter sees only real treasure here and their bait in `baits`.
    const seq = (x: { id: string }) => Number(x.id.slice(1)) || 0;
    const treasures =
      active && this.phase === 'playing'
        ? isHunter
          ? this.treasures
          : [...this.treasures, ...this.baits.map((b) => ({ id: b.id, kind: b.kind, pos: b.pos, value: b.value }))].sort(
              (a, b) => seq(a) - seq(b),
            )
        : [];

    return {
      now,
      phase: this.phase,
      settings: this.settings,
      hostId: this.hostId,
      round: this.round,
      pathsStatus: this.pathsStatus,
      headstartEndsAt: this.headstartEndsAt,
      startsAt: this.startsAt,
      endsAt: this.endsAt,
      frenzy: this.isFrenzy(now),
      me: p
        ? {
            id: p.id,
            role: p.role,
            pos: p.pos,
            carried: Math.floor(p.carried),
            banked: p.banked,
            hunterPoints: Math.round(p.hunterPoints),
            distanceM: Math.round(p.distanceM),
            shieldUntil: p.shieldUntil,
            magnetUntil: p.magnetUntil,
            powerUp: p.powerUp,
            vehicleUntil: p.vehicleUntil,
            frozenUntil: p.frozenUntil,
            bankProgress,
            vaultBlockedUntil: p.vaultBlockedUntil,
            outside: p.outside,
            danger: p.danger,
            scanReadyAt: p.scanReadyAt,
            scanUntil: p.scanUntil,
            scanBearing,
            silentUsed: p.silentUsed,
            silentUntil: p.silentUntil,
            hiddenFromPing: p.hiddenFromPing,
            decoyNext: p.decoyNext,
            pickupRadius: this.pickupRadius(p, now),
            adrenalineUntil: p.adrenalineUntil,
            spyglassUntil: p.spyglassUntil,
            quickBank: p.quickBank,
            trackedPings: p.trackedPings,
            exposedUntil: p.exposedUntil,
            exposedWhy: p.exposedWhy,
            jammedUntil: p.jammedUntil,
          }
        : null,
      players: this.publicPlayers(now),
      zone: active ? zone : null,
      nextZone: active ? this.nextZone(now) : null,
      nextPingAt: this.nextPingAt,
      ping: active && showPing ? this.lastPing : null,
      treasures: treasures.map((t) => ({ ...t, reported: this.reportedLocations.has(this.reportKey('power', t.id)) })),
      publicTreasure: active ? publicTreasure : null,
      vaults: active ? this.vaults.map((v) => ({ ...v, reported: this.reportedLocations.has(this.reportKey('vault', v.id)), open: this.vaultOpen(v, now), locked: (v.lockedUntil ?? 0) > now })) : [],
      barricades: active ? this.barricades.filter((b) => b.expiresAt > now).map(({ id, ownerId, a, b, expiresAt }) => ({ id, ownerId, a, b, expiresAt })) : [],
      runnersLive: active && isRunner ? this.runners.filter((r) => r.id !== id && r.pos).map((r) => ({ id: r.id, pos: r.pos! })) : [],
      exposedRunners:
        active && isHunter ? this.runners.filter((r) => r.pos && r.exposedUntil > now).map((r) => ({ id: r.id, pos: r.pos!, why: r.exposedWhy })) : [],
      baits: active && isHunter ? this.baits.map((b) => ({ id: b.id, kind: b.kind, pos: b.pos, expiresAt: b.expiresAt })) : [],
      hunterCrate: active && isHunter && this.hunterCrate ? { ...this.hunterCrate, reported: this.reportedLocations.has(this.reportKey('power', this.hunterCrate.id)) } : null,
      heist: this.heist && (active || this.phase === 'ended') ? this.heistView(p, now) : null,
      redCircles: active
        ? this.hunters
            .filter((h) => h.redCircle && (h.id !== id || isHunter))
            .map((h) => ({ hunterId: h.id, center: h.redCircle!, radius: RULES.redCircleRadiusM }))
        : [],
      huntersExact: active
        ? this.hunters
            .filter((h) => h.pos && (h.id === id || (isHunter && h.id !== id) || h.revealUntil > now || (isRunner && p!.spyglassUntil > now)))
            .map((h) => ({ id: h.id, pos: h.pos! }))
        : [],
      outsideRunners:
        active && isHunter ? this.runners.filter((r) => r.outside && r.pos && r.status !== 'eliminated').map((r) => ({ id: r.id, pos: r.pos! })) : [],
      nearbyRunners:
        active && isHunter && p?.pos
          ? this.runners
              .filter((r) => r.pos && r.status !== 'eliminated' && distance(r.pos, p.pos!) <= RULES.tagRangeM * 2)
              .map((r) => ({ id: r.id, name: r.name, distance: Math.round(distance(r.pos!, p.pos!)) }))
              .sort((a, b) => a.distance - b.distance)
              // jammed: names only (distance -1), alphabetical so the order gives nothing away
              .map((r) => (jammed ? { ...r, distance: -1 } : r))
              .sort((a, b) => (jammed ? a.name.localeCompare(b.name) : 0))
          : [],
      feed: this.feed.slice(-6),
    };
  }

  /**
   * The heist as one player may see it (security-critical, like viewFor). Runners see every objective.
   * Hunters and spectators see a vault only once a crack started there, the reboot point only once a
   * reboot started, and never the bank. Bags are visible to all: a carried bag sits at its carrier's live
   * position (carriers are meant to be exposed), a dropped one where its carrier was caught.
   */
  private heistView(p: Player | null, now: number): HeistView {
    const H = this.heist!;
    const team = p?.role === 'runner';
    const rb = H.reboot;
    let myAction: HeistView['myAction'] = null;
    if (p) {
      const v = H.vaults.find((x) => x.crackerId === p.id);
      if (v) myAction = { kind: 'crack', endsAt: v.crackStartedAt + this.s(RULES.heist.crackS) };
      else if (rb.userId === p.id) myAction = { kind: 'reboot', endsAt: rb.startedAt + this.s(RULES.heist.rebootS) };
    }
    return {
      vaults: H.vaults
        .filter((v) => team || v.revealed)
        .map((v) => ({
          id: v.id,
          pos: v.pos,
          state: v.cracked ? 'cracked' : v.crackerId ? 'cracking' : this.inZone(v.pos, now) ? 'ready' : 'closed',
          crackEndsAt: v.crackerId ? v.crackStartedAt + this.s(RULES.heist.crackS) : null,
          reported: this.reportedLocations.has(this.reportKey('heistVault', v.id)),
        })),
      bank: team ? H.bank : null,
      bankReported: team && this.reportedLocations.has(this.reportKey('bank', 'bank')),
      reboot: team || rb.revealed ? { pos: rb.pos, revealed: rb.revealed, endsAt: rb.userId ? rb.startedAt + this.s(RULES.heist.rebootS) : null, reported: this.reportedLocations.has(this.reportKey('reboot', 'reboot')) } : null,
      bags: H.bags.map((b) => ({ id: b.id, pos: b.pos, carrierId: b.carrierId })),
      runners: this.runners.map((r) => ({ id: r.id, status: r.status, rebooted: r.rebooted, carrying: H.bags.some((b) => b.carrierId === r.id) })),
      myAction,
      winner: H.winner,
    };
  }

  /* ---------------- persistence ---------------- */

  toJSON() {
    return {
      phase: this.phase,
      settings: this.settings,
      hostId: this.hostId,
      round: this.round,
      hunterRotation: this.hunterRotation,
      players: [...this.players.values()],
      treasures: this.treasures,
      reportedLocations: [...this.reportedLocations],
      vaults: this.vaults,
      publicTreasure: this.publicTreasure,
      barricades: this.barricades,
      baits: this.baits,
      hunterCrate: this.hunterCrate,
      nextCrateAt: this.nextCrateAt,
      heist: this.heist,
      origin: this.origin,
      zoneStages: this.zoneStages,
      baseZone: this.baseZone,
      headstartEndsAt: this.headstartEndsAt,
      startsAt: this.startsAt,
      endsAt: this.endsAt,
      nextPingAt: this.nextPingAt,
      nextMysteryAt: this.nextMysteryAt,
      lastPing: this.lastPing,
      frenzyAnnounced: this.frenzyAnnounced,
      results: this.results,
      feed: this.feed,
      seq: this.seq,
      joinCounter: this.joinCounter,
    };
  }

  static fromJSON(data: ReturnType<Match['toJSON']>, opts: EngineOptions = {}): Match {
    const m = new Match(opts);
    const { players, seq, joinCounter, reportedLocations = [], ...rest } = data;
    Object.assign(m, rest);
    m.reportedLocations = new Set(reportedLocations);
    // every human gets a fresh disconnect grace period after a restore (otherwise a Hunter who never
    // disconnected, disconnectedAt 0, would be replaced on the first tick)
    const restoredAt = Date.now();
    m.players = new Map(players.map((p) => [p.id, { ...p, connected: p.bot, disconnectedAt: p.bot ? p.disconnectedAt : restoredAt }]));
    m.seq = seq;
    m.joinCounter = joinCounter;
    m.lastTickAt = Date.now();
    return m;
  }
}

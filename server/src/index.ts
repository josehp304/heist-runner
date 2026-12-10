import { DurableObject } from 'cloudflare:workers';
import { Match } from '../../shared/src/engine';
import { distance, type LatLng } from '../../shared/src/geo';
import { fetchPathPoints } from './paths';
import type { ClientMsg, GameEvent, ServerMsg } from '../../shared/src/types';

export interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
const TICK_MS = 200;
const SNAP_EVERY_TICKS = 2; // 2.5 snapshots per second
const SAVE_EVERY_MS = 5000;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors } });

function newCode() {
  let s = '';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  for (const b of bytes) s += CODE_CHARS[b % CODE_CHARS.length];
  return s;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    if (url.pathname === '/api/health') return json({ ok: true, t: Date.now() });

    if (url.pathname === '/api/new') {
      for (let i = 0; i < 5; i++) {
        const code = newCode();
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
        const r = await stub.fetch(new Request('https://room/init', { method: 'POST' }));
        if (r.ok) return json({ code });
      }
      return json({ error: 'Could not create a room' }, 500);
    }

    const m = url.pathname.match(/^\/(api\/room|ws)\/([A-Z]{4})$/i);
    if (m) {
      const code = m[2].toUpperCase();
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      if (m[1] === 'ws') {
        if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'Expected a WebSocket' }, 426);
        return stub.fetch(new Request(`https://room/ws?code=${code}`, req));
      }
      const r = await stub.fetch(new Request('https://room/exists'));
      return json(await r.json());
    }

    return json({ error: 'Not found' }, 404);
  },
};

interface Attachment {
  playerId: string | null;
  lastPosAt: number;
}

export class GameRoom extends DurableObject<Env> {
  private match: Match = new Match();
  private created = false;
  private code = '';
  private loop: ReturnType<typeof setInterval> | null = null;
  private tickCount = 0;
  private lastSave = 0;
  private resultsSentForRound = 0;
  private pathsFetching = false;
  private pathsTriedAt = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.created = (await ctx.storage.get<boolean>('created')) ?? false;
      this.code = (await ctx.storage.get<string>('code')) ?? '';
      const saved = await ctx.storage.get<ReturnType<Match['toJSON']>>('match');
      if (saved) {
        this.match = Match.fromJSON(saved);
        const paths = await ctx.storage.get<{ center: LatLng; pts: LatLng[] }>('paths');
        if (paths) this.match.setPaths(paths.center, paths.pts);
        // sockets that survived hibernation are still connected
        for (const ws of ctx.getWebSockets()) {
          const a = ws.deserializeAttachment() as Attachment | null;
          const p = a?.playerId ? this.match.players.get(a.playerId) : undefined;
          if (p) p.connected = true;
        }
        this.resultsSentForRound = this.match.results?.round ?? 0;
        if (this.isLive()) this.startLoop();
      }
    });
  }

  private isLive() {
    return this.match.phase === 'headstart' || this.match.phase === 'playing';
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (this.created) return new Response('taken', { status: 409 });
      this.created = true;
      await this.ctx.storage.put('created', true);
      return new Response('ok');
    }
    if (url.pathname === '/exists') {
      return Response.json({
        exists: this.created,
        phase: this.match.phase,
        players: [...this.match.players.values()].filter((p) => !p.bot).length,
      });
    }
    if (url.pathname === '/ws') {
      const code = url.searchParams.get('code') ?? '';
      if (code && this.code !== code) {
        this.code = code;
        await this.ctx.storage.put('code', code);
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ playerId: null, lastPosAt: 0 } satisfies Attachment);
      if (!this.created) {
        server.send(JSON.stringify({ t: 'error', message: 'Room not found' } satisfies ServerMsg));
        server.close(4004, 'Room not found');
      }
      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response('not found', { status: 404 });
  }

  /* ---------- sockets ---------- */

  private send(ws: WebSocket, msg: ServerMsg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      /* socket already closed */
    }
  }

  private socketsFor(playerId: string) {
    return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as Attachment | null)?.playerId === playerId);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 4096) return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const att = (ws.deserializeAttachment() as Attachment | null) ?? { playerId: null, lastPosAt: 0 };
    const now = Date.now();

    if (msg.t === 'sync') return this.send(ws, { t: 'sync', clientTs: msg.clientTs, serverTs: now });

    if (msg.t === 'join' && msg.spectate) {
      // TV / projector view: not a player, gets the same safe view a Runner would (no Hunter position)
      att.playerId = `tv-${crypto.randomUUID().slice(0, 8)}`;
      ws.serializeAttachment(att);
      this.send(ws, { t: 'welcome', you: att.playerId, code: this.code });
      if (this.match.results) this.send(ws, { t: 'results', r: this.match.results });
      this.send(ws, { t: 'snap', s: this.match.viewFor(att.playerId, now) });
      return;
    }

    if (msg.t === 'join') {
      const id = String(msg.deviceId || '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40);
      if (!id) return this.send(ws, { t: 'error', message: 'Bad device id' });
      const live = this.isLive();
      if (live && !this.match.players.has(id)) {
        return this.send(ws, { t: 'error', message: 'A match is in progress — wait for the next round' });
      }
      if (!this.match.players.has(id) && this.match.players.size >= 12) {
        return this.send(ws, { t: 'error', message: 'Room is full' });
      }
      // one socket per player: close older tabs
      for (const old of this.socketsFor(id)) if (old !== ws) old.close(4000, 'Opened elsewhere');
      att.playerId = id;
      ws.serializeAttachment(att);
      this.match.addPlayer(id, String(msg.name || '').trim(), msg.color, now);
      this.send(ws, { t: 'welcome', you: id, code: this.code });
      if (this.match.results) this.send(ws, { t: 'results', r: this.match.results });
      this.broadcastSnapshots(now);
      await this.save(true);
      return;
    }

    const pid = att.playerId;
    if (!pid) return this.send(ws, { t: 'error', message: 'Join first' });
    if (pid.startsWith('tv-')) return; // spectators are read-only
    let err: string | null = null;

    switch (msg.t) {
      case 'pos': {
        if (now - att.lastPosAt < 400) return; // rate limit: ~2 fixes per second max
        att.lastPosAt = now;
        ws.serializeAttachment(att);
        this.match.onPosition(pid, { lat: Number(msg.lat), lng: Number(msg.lng) }, Number(msg.acc) || 99, now);
        if (pid === this.match.hostId && !this.isLive()) this.maybeFetchPaths(now);
        this.flushEvents();
        if (!this.isLive()) this.broadcastSnapshots(now); // lobby: positions matter for the host's start point
        return;
      }
      case 'ready':
        this.match.setReady(pid, !!msg.ready);
        break;
      case 'settings':
        this.match.updateSettings(pid, msg.settings ?? {});
        break;
      case 'start':
        err = this.match.start(pid, now);
        if (!err) this.startLoop();
        break;
      case 'heist':
        err = this.match.heistAction(pid, msg.action === 'reboot' ? 'reboot' : 'crack', now);
        break;
      case 'reportLocation':
        err = typeof msg.targetId === 'string' ? this.match.reportLocation(pid, msg.kind, msg.targetId.slice(0, 64), now) : 'That location cannot be reported';
        break;
      case 'rematch':
        // back to lobby for everyone; host starts the next round
        if (this.match.phase === 'ended' && pid === this.match.hostId) {
          this.match.phase = 'lobby';
          this.match.results = null;
          for (const p of [...this.match.players.values()]) if (p.bot) this.match.players.delete(p.id);
        }
        break;
      case 'leave':
        this.match.leave(pid, now);
        break;
      case 'tag':
        err = this.match.tag(pid, String(msg.target), now);
        break;
      case 'ability':
        err = this.match.useAbility(pid, msg.ability === 'silent' ? 'silent' : 'scan', now);
        break;
      case 'powerup':
        err = this.match.usePowerUp(
          pid,
          {
            target: typeof msg.target === 'string' ? msg.target.slice(0, 64) : undefined,
            points: Array.isArray(msg.points) ? msg.points.slice(0, 2) : undefined,
          },
          now,
        );
        break;
    }
    if (err) this.send(ws, { t: 'error', message: err });
    this.flushEvents();
    this.broadcastSnapshots(now);
    await this.save(!this.isLive());
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    const att = ws.deserializeAttachment() as Attachment | null;
    if (att?.playerId && this.socketsFor(att.playerId).filter((s) => s !== ws).length === 0) {
      this.match.disconnect(att.playerId, Date.now());
      this.broadcastSnapshots(Date.now());
      await this.save(true);
    }
    try {
      ws.close(code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code) ? code : 1000, reason);
    } catch {
      /* already closed */
    }
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws, 1011, 'error');
  }

  /* ---------- game loop ---------- */

  private startLoop() {
    if (this.loop) return;
    this.loop = setInterval(() => this.onTick(), TICK_MS);
  }

  private stopLoop() {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  private onTick() {
    const now = Date.now();
    this.match.tick(now);
    this.flushEvents();
    this.tickCount++;
    if (this.tickCount % SNAP_EVERY_TICKS === 0) this.broadcastSnapshots(now);
    if (this.match.phase === 'ended') {
      if (this.match.results && this.resultsSentForRound !== this.match.results.round) {
        this.resultsSentForRound = this.match.results.round;
        for (const ws of this.ctx.getWebSockets()) this.send(ws, { t: 'results', r: this.match.results });
      }
      this.broadcastSnapshots(now);
      this.stopLoop();
      void this.save(true);
      return;
    }
    if (now - this.lastSave > SAVE_EVERY_MS) void this.save(true);
  }

  /** Route each engine event only to the players allowed to receive it. */
  private flushEvents() {
    const events = this.match.drainEvents();
    if (!events.length) return;
    const sockets = this.ctx.getWebSockets();
    for (const e of events) {
      for (const ws of sockets) {
        const pid = (ws.deserializeAttachment() as Attachment | null)?.playerId;
        if (!pid) continue;
        if (this.shouldReceive(e, pid)) this.send(ws, { t: 'ev', e: this.redact(e, pid) });
      }
    }
  }

  /**
   * Hunters and spectators learn THAT a vault was cracked or a Runner rebooted, not WHO did it: the doer is
   * standing at a known objective right now, so their name would point the Hunters at them.
   */
  private redact(e: GameEvent, pid: string): GameEvent {
    if ((e.type === 'heistCracked' || e.type === 'rebooted') && this.match.players.get(pid)?.role !== 'runner') return { ...e, byId: '' };
    return e;
  }

  private shouldReceive(e: GameEvent, pid: string): boolean {
    const role = this.match.players.get(pid)?.role;
    switch (e.type) {
      case 'publicTreasure':
        return role === e.forRole;
      case 'locationMoved':
        return e.playerId === pid;
      case 'heartbeat':
      case 'error':
      case 'powerup':
        return e.playerId === pid;
      case 'collected':
        // runners' pickups reveal their position, so only the collector hears it
        return e.playerId === pid;
      case 'barricadeHit':
        // only the victim and the owner: telling others would reveal where the victim is
        return e.playerId === pid || e.ownerId === pid;
      case 'flared':
        return e.runnerId === pid || e.byId === pid || role === 'hunter';
      case 'baited':
      case 'tracked':
        return e.runnerId === pid || role === 'hunter';
      case 'jammed':
        return e.byId === pid || role === 'hunter';
      case 'heistCancelled':
        return e.playerId === pid;
      // heistAlert carries an objective position on purpose: a crack or reboot alerts everyone.
      // heistCracked, bagPicked, eliminated, rebooted, heistEnd carry no position: everyone.
      default:
        return true;
    }
  }

  private broadcastSnapshots(now: number) {
    for (const ws of this.ctx.getWebSockets()) {
      const pid = (ws.deserializeAttachment() as Attachment | null)?.playerId;
      if (!pid) continue;
      this.send(ws, { t: 'snap', s: this.match.viewFor(pid, now) });
    }
  }

  /**
   * Look up public walkable paths around the host while the room is in the lobby, so treasure
   * and Vaults spawn only where people can legally and safely walk. Refetches if the host moves.
   */
  private maybeFetchPaths(now: number) {
    const host = this.match.hostId ? this.match.players.get(this.match.hostId) : undefined;
    const pos = host?.pos;
    if (!pos || this.pathsFetching) return;
    const c = this.match.pathsCenter;
    const fresh = c && distance(c, pos) <= 100 && this.match.pathsStatus === 'ready';
    if (fresh) return;
    if (now - this.pathsTriedAt < 20_000) return; // don't hammer the map servers
    this.pathsFetching = true;
    this.pathsTriedAt = now;
    this.match.pathsStatus = 'loading';
    this.broadcastSnapshots(now);
    const center = { ...pos };
    fetchPathPoints(center)
      .then(async (pts) => {
        this.match.setPaths(center, pts);
        await this.ctx.storage.put('paths', { center, pts });
      })
      .catch((e) => {
        console.warn('path lookup failed', String(e));
        this.match.pathsStatus = 'failed';
      })
      .finally(() => {
        this.pathsFetching = false;
        this.broadcastSnapshots(Date.now());
      });
  }

  private async save(force = false) {
    const now = Date.now();
    if (!force && now - this.lastSave < SAVE_EVERY_MS) return;
    this.lastSave = now;
    await this.ctx.storage.put('match', this.match.toJSON());
  }
}

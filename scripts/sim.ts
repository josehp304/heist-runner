/**
 * Plays a full match against a running server with simulated phones.
 *   npm run sim -- [server=http://localhost:8787] [runners=4] [timeScale=0.25]
 * Checks fog-of-war rules on every snapshot and prints the results table.
 */
import { distance, moveToward, offset, type LatLng } from '../shared/src/geo';
import type { ServerMsg, Snapshot, Results } from '../shared/src/types';

const SERVER = process.argv[2] ?? 'http://localhost:8787';
const RUNNERS = Number(process.argv[3] ?? 4);
const TIME_SCALE = Number(process.argv[4] ?? 0.25);
const SPEED = 6; // m/s, under the 7 m/s vehicle limit
const HOME: LatLng = { lat: 12.9716, lng: 77.5946 };

const violations: string[] = [];
const counts: Record<string, number> = {};
const wsUrl = SERVER.replace(/^http/, 'ws');

class Bot {
  ws!: WebSocket;
  snap: Snapshot | null = null;
  results: Results | null = null;
  pos: LatLng;
  errors: string[] = [];
  lastPingTarget: LatLng | null = null;
  prevScores = new Map<string, number>();
  prevPingAt = 0;
  constructor(public name: string, public id: string, start: LatLng) {
    this.pos = start;
  }
  connect(code: string) {
    return new Promise<void>((resolve, reject) => {
      this.ws = new WebSocket(`${wsUrl}/ws/${code}`);
      this.ws.onopen = () => {
        this.send({ t: 'join', name: this.name, color: '', deviceId: this.id });
        resolve();
      };
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (m) => this.onMsg(JSON.parse(String(m.data)) as ServerMsg);
    });
  }
  send(msg: unknown) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }
  onMsg(msg: ServerMsg) {
    if (msg.t === 'snap') {
      this.snap = msg.s;
      this.checkFog(msg.s);
    } else if (msg.t === 'results') this.results = msg.r;
    else if (msg.t === 'error') this.errors.push(msg.message);
    else if (msg.t === 'ev') {
      counts[msg.e.type] = (counts[msg.e.type] ?? 0) + 1;
      if (msg.e.type === 'ping' && this.snap?.me?.role === 'hunter') this.lastPingTarget = null;
    }
  }
  checkFog(s: Snapshot) {
    if (!s.me) return;
    // a barricade penalty must not show in someone else's public score before the next ping
    const pingAt = s.ping?.at ?? this.prevPingAt;
    const pinged = pingAt !== this.prevPingAt;
    for (const p of s.players) {
      const prev = this.prevScores.get(p.id);
      if (p.id !== s.me.id && prev != null && prev - p.score >= 1000 && !pinged && s.phase === 'playing')
        violations.push(`${this.name} saw ${p.name}'s score drop by a barricade penalty between pings`);
      this.prevScores.set(p.id, p.score);
    }
    this.prevPingAt = pingAt;
    if (s.me.role === 'runner') {
      const revealed = s.feed.some((f) => /camping/.test(f.text)) || s.me.spyglassUntil > s.now;
      if (s.huntersExact.length && !revealed) violations.push(`${this.name} (runner) saw exact hunter position`);
      if (s.outsideRunners.length) violations.push(`${this.name} (runner) got outsideRunners`);
      if (s.exposedRunners.length) violations.push(`${this.name} (runner) got exposedRunners`);
      if (s.baits.length) violations.push(`${this.name} (runner) got the Hunter's bait list`);
      if (s.hunterCrate) violations.push(`${this.name} (runner) saw the Hunter crate`);
      if (s.treasures.some((t) => Object.keys(t).sort().join() !== 'id,kind,pos,value')) violations.push(`${this.name} (runner) got extra treasure fields`);
    } else {
      if (s.publicTreasure && s.publicTreasure.pos && s.now < s.publicTreasure.revealAt) violations.push(`${this.name} (hunter) saw public treasure early`);
      if (s.runnersLive.length) violations.push(`${this.name} (hunter) got runnersLive`);
      if (s.me.jammedUntil > s.now && s.nearbyRunners.some((r) => r.distance !== -1)) violations.push(`${this.name} (hunter) saw distances while jammed`);
    }
  }
  /** Use whatever power-up the bot holds, with a sensible target. */
  usePowerUp(s: Snapshot) {
    const pu = s.me!.powerUp!;
    counts[`use:${pu}`] = (counts[`use:${pu}`] ?? 0) + 1;
    const c = s.zone?.center ?? this.pos;
    if (pu === 'barricade') this.send({ t: 'powerup', points: [offset(this.pos, -7, 15), offset(this.pos, 7, 15)] });
    else if (pu === 'flare') this.send({ t: 'powerup', target: s.runnersLive[0]?.id });
    else if (pu === 'bait') {
      const coin = s.treasures.filter((t) => t.kind !== 'mystery').sort((a, b) => distance(a.pos, c) - distance(b.pos, c))[0];
      if (coin) this.send({ t: 'powerup', points: [coin.pos] });
    }
    else if (pu === 'lockdown') this.send({ t: 'powerup', target: s.vaults.find((v) => v.open)?.id });
    else if (pu === 'tracker') {
      const near = s.nearbyRunners.find((r) => r.distance >= 0 && r.distance <= 40);
      if (near) this.send({ t: 'powerup', target: near.id });
    } else this.send({ t: 'powerup' });
  }
  step(dt: number) {
    const s = this.snap;
    if (!s || !s.me) return;
    let goal: LatLng | null = null;
    if (s.phase === 'headstart') {
      if (s.me.role === 'runner') goal = offset(HOME, (Math.random() - 0.5) * 300, (Math.random() - 0.5) * 300);
      else goal = HOME; // hunter stays put
    } else if (s.phase === 'playing') {
      if (s.me.role === 'runner') {
        const vault = s.vaults.filter((v) => v.open).sort((a, b) => distance(a.pos, this.pos) - distance(b.pos, this.pos))[0];
        if (s.me.carried >= 60 && vault && s.me.vaultBlockedUntil < s.now) goal = vault.pos;
        else {
          const items = [...s.treasures.map((t) => t.pos), ...(s.publicTreasure?.pos ? [s.publicTreasure.pos] : [])];
          goal = items.sort((a, b) => distance(a, this.pos) - distance(b, this.pos))[0] ?? s.zone?.center ?? null;
        }
        if (s.zone && goal && distance(goal, s.zone.center) > s.zone.radius) goal = s.zone.center;
      } else {
        const near = s.nearbyRunners[0];
        if (near && near.distance <= 20) this.send({ t: 'tag', target: near.id });
        if (s.me.scanReadyAt < s.now) this.send({ t: 'ability', ability: 'scan' });
        const targets = [...s.exposedRunners.map((r) => r.pos), ...s.outsideRunners.map((r) => r.pos), ...(s.ping?.positions.map((p) => p.pos) ?? [])];
        if (targets.length) this.lastPingTarget = targets.sort((a, b) => distance(a, this.pos) - distance(b, this.pos))[0];
        goal = (!s.me.powerUp && s.hunterCrate?.pos) || this.lastPingTarget || s.zone?.center || null;
      }
      if (s.me.powerUp) this.usePowerUp(s);
    }
    if (goal && s.me.role === 'runner' && s.phase === 'headstart' && distance(goal, this.pos) < 5) return;
    if (goal) this.pos = moveToward(this.pos, goal, SPEED * dt);
    this.send({ t: 'pos', lat: this.pos.lat, lng: this.pos.lng, acc: 6, ts: Date.now() });
  }
}

async function main() {
  const res = await fetch(`${SERVER}/api/new`);
  const { code } = (await res.json()) as { code: string };
  console.log(`room ${code}`);
  const bots: Bot[] = [];
  for (let i = 0; i <= RUNNERS; i++) bots.push(new Bot(`Bot${i}`, `sim-${code}-${i}`, offset(HOME, i * 3, 0)));
  for (const b of bots) await b.connect(code);
  const host = bots[0];
  await sleep(300);
  for (const b of bots) b.send({ t: 'pos', lat: b.pos.lat, lng: b.pos.lng, acc: 6, ts: Date.now() });
  host.send({ t: 'settings', settings: { size: 'small', mode: 'quick', timeScale: TIME_SCALE } });
  await sleep(500);
  host.send({ t: 'start' });

  const started = Date.now();
  const limit = (45 + 600) * 1000 * TIME_SCALE + 15000;
  let lastStep = Date.now();
  while (Date.now() - started < limit) {
    await sleep(500);
    const now = Date.now();
    const dt = (now - lastStep) / 1000;
    lastStep = now;
    for (const b of bots) b.step(dt);
    if (bots.every((b) => b.results)) break;
    if ((now - started) % 10000 < 500) {
      const s = host.snap;
      console.log(`t=${Math.round((now - started) / 1000)}s phase=${s?.phase} zone=${Math.round(s?.zone?.radius ?? 0)}m treasures=${s?.treasures.length} events=${JSON.stringify(counts)}`);
    }
  }

  const r = bots[0].results;
  if (!r) violations.push('No results received');
  else {
    const same = bots.every((b) => JSON.stringify(b.results?.rows.map((x) => [x.id, x.score])) === JSON.stringify(r.rows.map((x) => [x.id, x.score])));
    if (!same) violations.push('Players received different results');
    console.table(r.rows.map((x) => ({ name: x.name, role: x.role, score: x.score, dist: x.distanceM, tags: x.role === 'hunter' ? x.tagsMade : x.tagsTaken, awards: x.awards.join(', ') })));
  }
  const errs = bots.flatMap((b) => b.errors.map((e) => `${b.name}: ${e}`));
  const uniqueErrs = [...new Set(errs.map((e) => e.replace(/\d+ m away/, 'N m away')))];
  console.log('events', counts);
  console.log('server messages (expected rejections included):', uniqueErrs.slice(0, 12));
  console.log(violations.length ? `FAIL\n${[...new Set(violations)].join('\n')}` : 'PASS: fog of war held on every snapshot');
  for (const b of bots) b.ws.close();
  process.exit(violations.length ? 1 : 0);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

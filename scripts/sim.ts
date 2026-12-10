/**
 * Plays a full match against a running server with simulated phones.
 *   npm run sim -- [server=http://localhost:8787] [runners=4] [timeScale=0.25] [game=classic|heist] [hunters=1]
 * Checks fog-of-war rules on every snapshot and prints the results table.
 * With `heist`, `runners + 1` bots join and the server makes `hunters` of them Hunters (fixed teams).
 */
import { distance, moveToward, offset, type LatLng } from '../shared/src/geo';
import type { ServerMsg, Snapshot, Results } from '../shared/src/types';

const SERVER = process.argv[2] ?? 'http://localhost:8787';
const RUNNERS = Number(process.argv[3] ?? 4);
const TIME_SCALE = Number(process.argv[4] ?? 0.25);
const HEIST = process.argv[5] === 'heist';
const HUNTERS = Math.max(1, Math.floor(Number(process.argv[6] ?? 1)) || 1);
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
  /** heist: where crack / reboot alerts were (a Hunter may only see objectives at these) */
  crackAlerts: LatLng[] = [];
  rebootAlerts: LatLng[] = [];
  /** heist (Hunter): the latest alert to run to */
  alertTarget: LatLng | null = null;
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
      if (msg.e.type === 'heistAlert') {
        (msg.e.kind === 'crack' ? this.crackAlerts : this.rebootAlerts).push(msg.e.pos);
        this.alertTarget = msg.e.pos;
      }
      if (msg.e.type === 'heistCancelled' && this.snap?.me && msg.e.playerId !== this.snap.me.id)
        violations.push(`${this.name} got someone else's heistCancelled`);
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
    if (HEIST) this.checkHeistFog(s);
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
  /** Heist objectives: Hunters never see the bank, and see a vault or the reboot point only after its alert. */
  checkHeistFog(s: Snapshot) {
    if (s.phase !== 'playing' && s.phase !== 'ended') return;
    const h = s.heist;
    if (!h) {
      if (s.phase === 'playing') violations.push(`${this.name} got no heist view during a heist`);
      return;
    }
    if (s.me!.role === 'hunter') {
      if (h.bank) violations.push(`${this.name} (hunter) saw the bank`);
      for (const v of h.vaults)
        if (!this.crackAlerts.some((a) => distance(a, v.pos) <= 1)) violations.push(`${this.name} (hunter) saw a vault before its crack alert`);
      if (h.reboot && !this.rebootAlerts.some((a) => distance(a, h.reboot!.pos) <= 1))
        violations.push(`${this.name} (hunter) saw the reboot point before a reboot alert`);
    } else if (s.phase === 'playing') {
      if (!h.bank) violations.push(`${this.name} (runner) is missing the bank`);
      if (!h.reboot) violations.push(`${this.name} (runner) is missing the reboot point`);
    }
  }
  /** Heist bot brain: the goal for this step (null = stand still). */
  heistGoal(s: Snapshot): LatLng | null {
    const h = s.heist!;
    const me = s.me!;
    const nearest = (ps: LatLng[]) => [...ps].sort((a, b) => distance(a, this.pos) - distance(b, this.pos))[0] ?? null;
    if (me.role === 'runner') {
      const mine = h.runners.find((r) => r.id === me.id);
      if (!mine || mine.status === 'eliminated') return null; // out: wait for a reboot
      if (h.myAction) return null; // hold still until the crack or reboot finishes
      if (mine.carrying) return h.bank;
      const loose = nearest(h.bags.filter((b) => !b.carrierId).map((b) => b.pos));
      if (loose) return loose;
      // the first active non-carrier reboots a teammate who is out and was not rebooted yet
      const needsReboot = h.runners.some((r) => r.status === 'eliminated' && !r.rebooted);
      const rebooter = h.runners.find((r) => r.status === 'active' && !r.carrying);
      if (needsReboot && rebooter?.id === me.id && h.reboot && h.reboot.endsAt == null) {
        if (distance(this.pos, h.reboot.pos) <= 15) {
          this.send({ t: 'heist', action: 'reboot' });
          counts['send:reboot'] = (counts['send:reboot'] ?? 0) + 1;
          return null;
        }
        return h.reboot.pos;
      }
      const vault = h.vaults.filter((v) => v.state === 'ready').sort((a, b) => distance(a.pos, this.pos) - distance(b.pos, this.pos))[0];
      if (vault) {
        if (distance(this.pos, vault.pos) <= 15) {
          this.send({ t: 'heist', action: 'crack' });
          counts['send:crack'] = (counts['send:crack'] ?? 0) + 1;
          return null;
        }
        return vault.pos;
      }
      return s.zone?.center ?? null;
    }
    // Hunter: tag in range; else chase a bag carrier, then the latest alert, then the latest ping
    const near = s.nearbyRunners[0];
    if (near && near.distance >= 0 && near.distance <= 20) this.send({ t: 'tag', target: near.id });
    if (me.scanReadyAt < s.now) this.send({ t: 'ability', ability: 'scan' });
    const carrier = nearest(h.bags.filter((b) => b.carrierId).map((b) => b.pos));
    if (carrier) return carrier;
    if (this.alertTarget && distance(this.alertTarget, this.pos) < 5) this.alertTarget = null;
    if (this.alertTarget) return this.alertTarget;
    const ping = nearest(s.ping?.positions.map((p) => p.pos) ?? []);
    if (ping) this.lastPingTarget = ping;
    return this.lastPingTarget ?? s.zone?.center ?? null;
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
    } else if (s.phase === 'playing' && HEIST && s.heist) {
      goal = this.heistGoal(s);
      const out = s.heist.runners.find((r) => r.id === s.me!.id)?.status === 'eliminated';
      if (s.me.powerUp && !out && !s.heist.myAction) this.usePowerUp(s);
      if (s.zone && goal && distance(goal, s.zone.center) > s.zone.radius) goal = s.zone.center;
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
  host.send({ t: 'settings', settings: { size: 'small', mode: 'quick', timeScale: TIME_SCALE, ...(HEIST ? { game: 'heist', hunters: HUNTERS } : {}) } });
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
      const extra =
        HEIST && s?.heist
          ? `vaults=${s.heist.vaults.map((v) => v.state).join('/')} bags=${s.heist.bags.length} out=${s.heist.runners.filter((x) => x.status === 'eliminated').length}`
          : `treasures=${s?.treasures.length}`;
      console.log(`t=${Math.round((now - started) / 1000)}s phase=${s?.phase} zone=${Math.round(s?.zone?.radius ?? 0)}m ${extra} events=${JSON.stringify(counts)}`);
    }
  }

  const r = bots[0].results;
  if (!r) violations.push('No results received');
  else {
    const same = bots.every((b) => JSON.stringify(b.results?.rows.map((x) => [x.id, x.score])) === JSON.stringify(r.rows.map((x) => [x.id, x.score])));
    if (!same) violations.push('Players received different results');
    console.table(
      r.rows.map((x) => ({
        name: x.name,
        role: x.role,
        score: x.score,
        dist: x.distanceM,
        tags: x.role === 'hunter' ? x.tagsMade : x.tagsTaken,
        ...(HEIST ? { cracks: x.cracks, banked: x.bagsBanked, reboots: x.reboots } : {}),
        awards: x.awards.join(', '),
      })),
    );
    if (HEIST) {
      if (!r.heist) violations.push('Heist results are missing results.heist');
      else console.log(`heist: ${r.heist.winner} win (${r.heist.reason}); vaults cracked ${r.heist.vaultsCracked}, bags banked ${r.heist.bagsBanked}, reboots ${r.heist.reboots}`);
      const want = Math.min(HUNTERS, RUNNERS);
      const got = r.rows.filter((x) => x.role === 'hunter').length;
      if (got !== want) violations.push(`expected ${want} hunter(s), got ${got}`);
    } else if (r.heist) violations.push('Classic results carry results.heist');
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

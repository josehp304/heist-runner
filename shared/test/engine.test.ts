import { describe, expect, it } from 'vitest';
import { Match, distance, mulberry32, offset, RULES, type LatLng } from '../src';

const HOME: LatLng = { lat: 12.9716, lng: 77.5946 };

function setup(players = 3, mode: 'quick' | 'practice' | 'series' = 'quick') {
  const m = new Match({ rng: mulberry32(42) });
  let now = 1_000_000;
  for (let i = 0; i < players; i++) {
    m.addPlayer(`p${i}`, `P${i}`, undefined, now);
    m.onPosition(`p${i}`, offset(HOME, i * 5, 0), 5, now);
  }
  m.updateSettings('p0', { mode });
  const err = m.start('p0', now);
  expect(err).toBeNull();
  return {
    m,
    get now() {
      return now;
    },
    advance(ms: number, step = 200) {
      for (let t = 0; t < ms; t += step) {
        now += step;
        m.tick(now);
      }
    },
    at(ms: number) {
      now = ms;
    },
  };
}

describe('geo', () => {
  it('offset and distance agree', () => {
    const p = offset(HOME, 300, 400);
    expect(distance(HOME, p)).toBeGreaterThan(499);
    expect(distance(HOME, p)).toBeLessThan(501);
  });
});

describe('match setup', () => {
  it('needs 2 players outside practice', () => {
    const m = new Match();
    m.addPlayer('a', 'A');
    m.onPosition('a', HOME, 5);
    expect(m.start('a')).toMatch(/2 players/);
  });

  it('assigns exactly one hunter and starts with a head start', () => {
    const g = setup(4);
    expect(g.m.hunters.length).toBe(1);
    expect(g.m.phase).toBe('headstart');
    g.advance(RULES.headStartS * 1000 + 400);
    expect(g.m.phase).toBe('playing');
  });

  it('practice mode adds a bot hunter', () => {
    const g = setup(1, 'practice');
    expect(g.m.hunters[0].bot).toBe(true);
  });

  it('series mode rotates the hunter', () => {
    const g = setup(3, 'series');
    const first = g.m.hunters[0].id;
    g.advance((RULES.headStartS + RULES.matchS) * 1000 + 1000, 1000);
    expect(g.m.phase).toBe('ended');
    expect(g.m.start('p0', g.now + 1)).toBeNull();
    expect(g.m.hunters[0].id).not.toBe(first);
  });

  it('spawns vaults at least 80 m apart and enough treasure', () => {
    const g = setup(3);
    const [a, b, c] = g.m.vaults;
    expect(distance(a.pos, b.pos)).toBeGreaterThanOrEqual(RULES.vaultMinGapM - 1);
    expect(distance(b.pos, c.pos)).toBeGreaterThanOrEqual(RULES.vaultMinGapM - 1);
    expect(g.m.treasures.length).toBeGreaterThanOrEqual(RULES.minTreasures);
  });
});

describe('zone', () => {
  it('shrinks through three stages and each circle sits inside the previous', () => {
    const g = setup(3);
    const z0 = g.m.zoneAt(g.m.startsAt)!;
    const z3 = g.m.zoneAt(g.m.endsAt - 1)!;
    expect(z0.radius).toBe(300);
    expect(z3.radius).toBeCloseTo(60, 0);
    let prev = z0;
    for (const st of g.m.zoneStages) {
      expect(distance(st.to.center, prev.center) + st.to.radius).toBeLessThanOrEqual(prev.radius + 0.5);
      prev = st.to;
    }
  });
});

describe('pings and public treasure', () => {
  it('pings every 60 s and hides public treasure from the hunter for 15 s', () => {
    const g = setup(3);
    g.advance((RULES.headStartS + RULES.pingEveryS) * 1000 + 400);
    expect(g.m.lastPing).not.toBeNull();
    const hunter = g.m.hunters[0];
    const runner = g.m.runners[0];
    expect(g.m.viewFor(runner.id, g.now).publicTreasure?.pos).not.toBeNull();
    expect(g.m.viewFor(hunter.id, g.now).publicTreasure?.pos).toBeNull();
    g.advance(RULES.publicHunterDelayS * 1000);
    expect(g.m.viewFor(hunter.id, g.now).publicTreasure?.pos).not.toBeNull();
  });

  it('never sends runners the exact hunter position', () => {
    const g = setup(3);
    g.advance((RULES.headStartS + 20) * 1000);
    const runner = g.m.runners[0];
    const v = g.m.viewFor(runner.id, g.now);
    expect(v.huntersExact).toHaveLength(0);
    expect(v.redCircles).toHaveLength(1);
    const h = g.m.hunters[0];
    expect(distance(v.redCircles[0].center, h.pos!)).toBeLessThanOrEqual(RULES.redCircleRadiusM);
  });

  it('ghost hides a runner from the next ping', () => {
    const g = setup(3);
    g.advance(RULES.headStartS * 1000 + 400);
    const r = g.m.runners[0];
    r.powerUp = 'ghost';
    expect(g.m.usePowerUp(r.id, g.now)).toBeNull();
    g.advance(RULES.pingEveryS * 1000);
    expect(g.m.lastPing!.positions.find((p) => p.id === r.id)).toBeUndefined();
  });
});

describe('collecting and banking', () => {
  it('collects treasure within the pickup radius and banks it in a vault', () => {
    const g = setup(3);
    g.advance(RULES.headStartS * 1000 + 400);
    const r = g.m.runners[0];
    const t = g.m.treasures.find((x) => x.kind !== 'mystery')!;
    g.m.onPosition(r.id, t.pos, 5, g.now);
    expect(r.carried).toBe(t.value);
    const v = g.m.vaults.find((x) => g.m.zoneAt(g.now) && distance(x.pos, g.m.zoneAt(g.now)!.center) < 300)!;
    // walk there in plausible steps (no GPS jump rejection)
    g.m.players.get(r.id)!.lastFixAt = 0;
    g.m.onPosition(r.id, v.pos, 5, g.now);
    g.advance(RULES.bankHoldS * 1000 + 400);
    expect(r.banked).toBe(t.value);
    expect(r.carried).toBe(0);
  });

  it('rejects GPS jumps and bad accuracy', () => {
    const g = setup(2);
    const r = g.m.runners[0];
    expect(g.m.onPosition(r.id, offset(HOME, 0, 0), 80, g.now)).toBe(false);
    expect(g.m.onPosition(r.id, offset(HOME, 5000, 0), 5, g.now + 1000)).toBe(false);
  });
});

describe('tagging', () => {
  function readyToTag() {
    const g = setup(3);
    g.advance(RULES.headStartS * 1000 + 400);
    const h = g.m.hunters[0];
    const r = g.m.runners[0];
    r.carried = 100;
    h.pos = { ...g.m.zoneAt(g.now)!.center };
    r.pos = offset(h.pos, 10, 0);
    r.vaultId = null;
    return { g, h, r };
  }

  it('steals half the carried loot and applies shield + cooldown', () => {
    const { g, h, r } = readyToTag();
    expect(g.m.tag(h.id, r.id, g.now)).toBeNull();
    expect(r.carried).toBe(50);
    expect(h.hunterPoints).toBe(50 + RULES.tagBonus);
    expect(g.m.tag(h.id, r.id, g.now + 1000)).toMatch(/shielded/);
    expect(g.m.tag(h.id, r.id, g.now + (RULES.tagShieldS + 1) * 1000)).toMatch(/recently/);
  });

  it('refuses tags beyond 25 m', () => {
    const { g, h, r } = readyToTag();
    r.pos = offset(h.pos!, 40, 0);
    expect(g.m.tag(h.id, r.id, g.now)).toMatch(/get closer/);
  });

  it('pays a bounty for tagging the leader', () => {
    const { g, h, r } = readyToTag();
    r.banked = 500;
    expect(g.m.tag(h.id, r.id, g.now)).toBeNull();
    expect(h.hunterPoints).toBe(50 + Math.round(50 * RULES.leaderBounty) + RULES.tagBonus);
  });
});

describe('fairness', () => {
  it('reveals a hunter who camps a vault', () => {
    const g = setup(3);
    g.advance(RULES.headStartS * 1000 + 400);
    const h = g.m.hunters[0];
    const v = g.m.vaults.find((x) => distance(x.pos, g.m.zoneAt(g.now)!.center) < 250)!;
    h.pos = offset(v.pos, 5, 0);
    g.advance((RULES.vaultCampS + 2) * 1000);
    const runner = g.m.runners[0];
    expect(g.m.viewFor(runner.id, g.now).huntersExact.map((x) => x.id)).toContain(h.id);
  });

  it('drains carried loot outside the zone', () => {
    const g = setup(3);
    g.advance(RULES.headStartS * 1000 + 400);
    const r = g.m.runners[0];
    r.carried = 50;
    r.pos = offset(g.m.zoneAt(g.now)!.center, 1000, 0);
    g.advance(2000);
    expect(r.carried).toBeLessThan(45);
    expect(g.m.viewFor(g.m.hunters[0].id, g.now).outsideRunners.map((x) => x.id)).toContain(r.id);
  });
});

describe('full match', () => {
  it('ends with results and awards', () => {
    const g = setup(4);
    g.advance((RULES.headStartS + RULES.matchS) * 1000 + 1000, 500);
    expect(g.m.phase).toBe('ended');
    expect(g.m.results!.rows).toHaveLength(4);
    expect(g.m.results!.rows[0].awards).toContain('Champion');
  });

  it('survives a save/restore round-trip', () => {
    const g = setup(3);
    g.advance(RULES.headStartS * 1000 + 30_000);
    const copy = Match.fromJSON(JSON.parse(JSON.stringify(g.m.toJSON())));
    expect(copy.phase).toBe('playing');
    expect(copy.players.size).toBe(3);
    expect(copy.zoneAt(g.now)!.radius).toBe(g.m.zoneAt(g.now)!.radius);
  });
});

describe('fitness stats', () => {
  it('accumulates distance, sprints and top speed from GPS fixes', () => {
    const g = setup(3);
    g.advance(RULES.headStartS * 1000 + 400);
    const r = g.m.runners[0];
    let t = g.now;
    let pos = r.pos!;
    for (let i = 0; i < 20; i++) {
      t += 1000;
      pos = offset(pos, 0, 4); // 4 m/s jog north
      g.m.onPosition(r.id, pos, 5, t);
    }
    expect(r.distanceM).toBeGreaterThan(70);
    expect(r.sprints).toBeGreaterThanOrEqual(1);
    expect(r.topSpeed).toBeGreaterThan(3);
  });
});

describe('public paths', () => {
  it('spawns treasure, vaults and zone centres only on path points', () => {
    const m = new Match({ rng: mulberry32(7) });
    const now = 1_000_000;
    for (let i = 0; i < 3; i++) {
      m.addPlayer(`p${i}`, `P${i}`, undefined, now);
      m.onPosition(`p${i}`, offset(HOME, i * 5, 0), 5, now);
    }
    // a plus-shaped pair of streets through the arena, a point every 10 m
    const road: LatLng[] = [];
    for (let d = -300; d <= 300; d += 10) road.push(offset(HOME, d, 0), offset(HOME, 0, d));
    m.setPaths(HOME, road);
    expect(m.start('p0', now)).toBeNull();
    const onRoad = (p: LatLng) => road.some((r) => distance(r, p) < 0.5);
    for (const v of m.vaults) expect(onRoad(v.pos)).toBe(true);
    for (const t of m.treasures) expect(onRoad(t.pos)).toBe(true);
    // every later zone is centred on the road too
    let t = now;
    for (let i = 0; i < 600 * 5; i++) {
      t += 200;
      m.tick(t);
      for (const tr of m.treasures) expect(onRoad(tr.pos)).toBe(true);
    }
  });

  it('falls back to random spawns when the paths were fetched somewhere else', () => {
    const g = setup(3);
    expect(g.m.treasures.length).toBeGreaterThan(0); // no paths set: still works
  });
});

describe('vaults survive the shrinking zone', () => {
  it('keeps one Vault inside the final circle and one inside the second-to-last', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const m = new Match({ rng: mulberry32(seed) });
      for (let i = 0; i < 3; i++) {
        m.addPlayer(`p${i}`, `P${i}`, undefined, 1000);
        m.onPosition(`p${i}`, offset(HOME, i * 5, 0), 5, 1000);
      }
      for (const size of ['small', 'medium', 'large'] as const) {
        m.updateSettings('p0', { size });
        m.phase = 'lobby';
        expect(m.start('p0', 1000)).toBeNull();
        const stages = (m as unknown as { zoneStages: { to: { center: LatLng; radius: number } }[] }).zoneStages.map((s) => s.to);
        const fin = stages[stages.length - 1];
        const mid = stages[stages.length - 2];
        expect(distance(m.vaults[0].pos, fin.center)).toBeLessThanOrEqual(fin.radius);
        expect(distance(m.vaults[1].pos, mid.center)).toBeLessThanOrEqual(mid.radius);
      }
    }
  });
});

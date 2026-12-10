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
    expect(g.m.usePowerUp(r.id, {}, g.now)).toBeNull();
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

describe('power-ups (round 2)', () => {
  function live(players = 3) {
    const g = setup(players);
    g.advance(RULES.headStartS * 1000 + 400);
    const h = g.m.hunters[0];
    const [r, r2] = g.m.runners;
    return { g, h, r, r2 };
  }
  /** Walk a human player in 3 m steps, one fix per second (well under every speed limit). */
  function walk(g: ReturnType<typeof setup>, id: string, from: LatLng, to: LatLng, acc = 5) {
    const d = distance(from, to);
    const steps = Math.max(1, Math.ceil(d / 3));
    for (let i = 0; i <= steps; i++) {
      g.advance(1000, 1000);
      g.m.onPosition(id, { lat: from.lat + ((to.lat - from.lat) * i) / steps, lng: from.lng + ((to.lng - from.lng) * i) / steps }, acc, g.now);
    }
  }

  describe('barricade', () => {
    function placed() {
      const t = live();
      const c = offset(HOME, 0, 60); // line runs east-west through c
      t.r.powerUp = 'barricade';
      expect(t.g.m.usePowerUp(t.r.id, { points: [offset(c, -40, 0), offset(c, 40, 0)] }, t.g.now)).toBeNull();
      return { ...t, c, b: t.g.m.barricades[0] };
    }

    it('trims a long line to 15 m and stretches a short one to 10 m', () => {
      const { b, g, r2 } = placed();
      expect(distance(b.a, b.b)).toBeCloseTo(RULES.barricadeMaxM, 0);
      r2.powerUp = 'barricade';
      expect(g.m.usePowerUp(r2.id, { points: [offset(HOME, 0, -60), offset(HOME, 2, -60)] }, g.now)).toBeNull();
      expect(distance(g.m.barricades[1].a, g.m.barricades[1].b)).toBeCloseTo(RULES.barricadeMinM, 0);
    });

    it('allows one active barricade per player and only inside the zone', () => {
      const { g, r } = placed();
      r.powerUp = 'barricade';
      expect(g.m.usePowerUp(r.id, { points: [offset(HOME, 0, -60), offset(HOME, 10, -60)] }, g.now)).toMatch(/already/);
      expect(r.powerUp).toBe('barricade'); // kept for later
      g.advance(RULES.barricadeS * 1000 + 400);
      expect(g.m.usePowerUp(r.id, { points: [offset(HOME, 0, 5000), offset(HOME, 10, 5000)] }, g.now)).toMatch(/inside the zone/);
      expect(g.m.usePowerUp(r.id, { points: [offset(HOME, 0, -60), offset(HOME, 10, -60)] }, g.now)).toBeNull();
    });

    it('costs a runner 1000 points (going negative) for crossing, but not its owner', () => {
      const { g, r, r2, b, c } = placed();
      const mid = offset(b.a, (distance(b.a, b.b) / 2) * 1, 0);
      walk(g, r2.id, offset(mid, 0, -25), offset(mid, 0, 25));
      expect(r2.banked).toBe(-RULES.barricadePenalty);
      walk(g, r2.id, offset(mid, 0, 25), offset(mid, 0, -25));
      expect(r2.banked).toBe(-RULES.barricadePenalty); // once per barricade
      walk(g, r.id, offset(c, 0, -25), offset(c, 0, 25));
      expect(r.banked).toBe(0);
    });

    it('keeps the penalty out of the public score until the next ping', () => {
      const { g, h, r2, b } = placed();
      const mid = offset(b.a, distance(b.a, b.b) / 2, 0);
      walk(g, r2.id, offset(mid, 0, -25), offset(mid, 0, 25));
      expect(r2.banked).toBe(-RULES.barricadePenalty);
      expect(g.m.viewFor(r2.id, g.now).me!.banked).toBe(-RULES.barricadePenalty); // the victim sees it
      expect(g.m.viewFor(h.id, g.now).players.find((p) => p.id === r2.id)!.score).toBe(0); // others do not yet
      g.advance(RULES.pingEveryS * 1000);
      expect(g.m.viewFor(h.id, g.now).players.find((p) => p.id === r2.id)!.score).toBe(-RULES.barricadePenalty);
    });

    it('costs the Hunter 1000 points too', () => {
      const { g, h, b } = placed();
      const mid = offset(b.a, distance(b.a, b.b) / 2, 0);
      walk(g, h.id, offset(mid, 0, 25), offset(mid, 0, -25));
      expect(h.hunterPoints).toBe(-RULES.barricadePenalty);
    });

    it('ignores walking around the end, single GPS spikes and poor accuracy', () => {
      const { g, r2, b } = placed();
      // around the east end
      const east = offset(b.b, 20, 0);
      walk(g, r2.id, offset(east, 0, -25), offset(east, 0, 25));
      expect(r2.banked).toBe(0);
      // a single fix jumps across and straight back
      const mid = offset(b.a, distance(b.a, b.b) / 2, 0);
      walk(g, r2.id, offset(east, 0, 25), offset(mid, 0, 12));
      g.advance(1000, 1000);
      g.m.onPosition(r2.id, offset(mid, 0, -12), 5, g.now);
      g.advance(1000, 1000);
      g.m.onPosition(r2.id, offset(mid, 0, 12), 5, g.now);
      expect(r2.banked).toBe(0);
      // a real crossing with bad accuracy does not count
      walk(g, r2.id, offset(mid, 0, 12), offset(mid, 0, -25), 30);
      expect(r2.banked).toBe(0);
    });

    it('is visible to everyone and survives a save/restore', () => {
      const { g, h, r2 } = placed();
      expect(g.m.viewFor(h.id, g.now).barricades).toHaveLength(1);
      expect(g.m.viewFor(r2.id, g.now).barricades).toHaveLength(1);
      expect(g.m.viewFor('tv-x', g.now).barricades).toHaveLength(1);
      const copy = Match.fromJSON(JSON.parse(JSON.stringify(g.m.toJSON())));
      expect(copy.barricades).toHaveLength(1);
      g.advance(RULES.barricadeS * 1000 + 400);
      expect(g.m.viewFor(h.id, g.now).barricades).toHaveLength(0);
    });
  });

  it('shows every Runner to every other Runner live, but not to the Hunter or the TV', () => {
    const { g, h, r, r2 } = live();
    const v = g.m.viewFor(r.id, g.now);
    expect(v.runnersLive.map((x) => x.id)).toEqual([r2.id]);
    expect(g.m.viewFor(h.id, g.now).runnersLive).toHaveLength(0);
    expect(g.m.viewFor('tv-x', g.now).runnersLive).toHaveLength(0);
  });

  it('flare shows a rival Runner live to the Hunter only, for 12 s', () => {
    const { g, h, r, r2 } = live();
    r.powerUp = 'flare';
    expect(g.m.usePowerUp(r.id, { target: r.id }, g.now)).toMatch(/another Runner/);
    expect(g.m.usePowerUp(r.id, { target: r2.id }, g.now)).toBeNull();
    expect(g.m.viewFor(h.id, g.now).exposedRunners).toEqual([{ id: r2.id, pos: r2.pos, why: 'flare' }]);
    expect(g.m.viewFor(r.id, g.now).exposedRunners).toHaveLength(0);
    expect(g.m.drainEvents().some((e) => e.type === 'flared' && e.runnerId === r2.id && e.byId === r.id)).toBe(true);
    g.advance(RULES.flareS * 1000 + 400);
    expect(g.m.viewFor(h.id, g.now).exposedRunners).toHaveLength(0);
  });

  it('adrenaline doubles pickups made while sprinting', () => {
    const { g, r } = live();
    r.powerUp = 'adrenaline';
    expect(g.m.usePowerUp(r.id, {}, g.now)).toBeNull();
    const t = g.m.treasures.find((x) => x.kind !== 'mystery')!;
    const start = offset(t.pos, -40, 0);
    g.m.onPosition(r.id, start, 5, g.now);
    // 5 m/s toward the coin
    for (let i = 1; i <= 8; i++) {
      g.advance(1000, 1000);
      g.m.onPosition(r.id, offset(start, i * 5, 0), 5, g.now);
    }
    expect(r.carried).toBeGreaterThanOrEqual(t.value * 2);
  });

  it('spyglass shows the Hunter to that Runner only, for 8 s', () => {
    const { g, h, r, r2 } = live();
    r.powerUp = 'spyglass';
    expect(g.m.usePowerUp(r.id, {}, g.now)).toBeNull();
    expect(g.m.viewFor(r.id, g.now).huntersExact.map((x) => x.id)).toEqual([h.id]);
    expect(g.m.viewFor(r2.id, g.now).huntersExact).toHaveLength(0);
    g.advance(RULES.spyglassS * 1000 + 400);
    expect(g.m.viewFor(r.id, g.now).huntersExact).toHaveLength(0);
  });

  it('jammer blocks Scan and hides tag-list distances for 20 s', () => {
    const { g, h, r } = live();
    h.pos = { ...g.m.zoneAt(g.now)!.center };
    r.pos = offset(h.pos, 10, 0);
    r.powerUp = 'jammer';
    expect(g.m.usePowerUp(r.id, {}, g.now)).toBeNull();
    expect(g.m.useAbility(h.id, 'scan', g.now)).toMatch(/jammed/);
    const near = g.m.viewFor(h.id, g.now).nearbyRunners;
    expect(near.length).toBeGreaterThan(0);
    expect(near.every((x) => x.distance === -1)).toBe(true);
    g.advance(RULES.jammerS * 1000 + 400);
    expect(g.m.useAbility(h.id, 'scan', g.now)).toBeNull();
  });

  it('quick bank banks in 1 s', () => {
    const { g, r } = live();
    r.powerUp = 'quickbank';
    expect(g.m.usePowerUp(r.id, {}, g.now)).toBeNull();
    const v = g.m.vaults.find((x) => g.m.viewFor(r.id, g.now).vaults.find((y) => y.id === x.id)?.open)!;
    r.carried = 40;
    r.pos = { ...v.pos };
    g.advance(RULES.quickBankHoldS * 1000 + 400);
    expect(r.banked).toBe(40);
    expect(r.quickBank).toBe(false);
  });

  describe('Hunter crate', () => {
    it('spawns for the Hunter only and gives a Hunter power-up', () => {
      const { g, h, r } = live();
      g.advance(RULES.hunterCrateFirstS * 1000);
      const crate = g.m.viewFor(h.id, g.now).hunterCrate;
      expect(crate).not.toBeNull();
      expect(g.m.viewFor(r.id, g.now).hunterCrate).toBeNull();
      walk(g, h.id, offset(crate!.pos, -20, 0), crate!.pos);
      expect(['bait', 'lockdown', 'tracker']).toContain(h.powerUp);
      expect(g.m.hunterCrate).toBeNull();
    });

    it('bait rigs a real coin without changing anything a Runner receives, and exposes the grabber', () => {
      const { g, h, r } = live();
      const before = g.m.viewFor(r.id, g.now).treasures;
      const coin = g.m.treasures.find((t) => t.kind !== 'mystery')!;
      h.powerUp = 'bait';
      expect(g.m.usePowerUp(h.id, { points: [offset(HOME, 9000, 0)] }, g.now)).toMatch(/closer/);
      expect(g.m.usePowerUp(h.id, { points: [offset(coin.pos, 10, 0)] }, g.now)).toBeNull();
      // Runners get exactly the same treasure list as before (ids, kinds, values, positions, count)
      expect(g.m.viewFor(r.id, g.now).treasures).toEqual(before);
      g.advance(1000);
      expect(g.m.viewFor(r.id, g.now).treasures.length).toBe(before.length);
      const hv = g.m.viewFor(h.id, g.now);
      expect(hv.baits.map((b) => b.id)).toEqual([coin.id]);
      expect(hv.treasures.some((t) => t.id === coin.id)).toBe(false);
      g.m.drainEvents();
      walk(g, r.id, offset(coin.pos, -20, 0), coin.pos);
      expect(g.m.drainEvents().some((e) => e.type === 'baited' && e.runnerId === r.id)).toBe(true);
      expect(g.m.baits).toHaveLength(0);
      expect(g.m.viewFor(h.id, g.now).exposedRunners.map((x) => [x.id, x.why])).toEqual([[r.id, 'bait']]);
      expect(g.m.viewFor(r.id, g.now).me!.exposedUntil).toBeGreaterThan(g.now);
    });

    it('a rigged coin turns back into a real coin when the bait expires', () => {
      const { g, h, r } = live();
      const coin = g.m.treasures.find((t) => t.kind !== 'mystery')!;
      h.powerUp = 'bait';
      expect(g.m.usePowerUp(h.id, { points: [coin.pos] }, g.now)).toBeNull();
      g.advance(RULES.baitLifeS * 1000 + 400);
      expect(g.m.baits).toHaveLength(0);
      expect(g.m.treasures.some((t) => t.id === coin.id) || !g.m.zoneAt(g.now)).toBe(true);
      expect(g.m.viewFor(r.id, g.now).treasures.filter((t) => t.id === coin.id)).toHaveLength(1);
    });

    it('lockdown closes a Vault but never the last open one', () => {
      const { g, h } = live();
      const [v1, v2, v3] = g.m.vaults;
      h.powerUp = 'lockdown';
      expect(g.m.usePowerUp(h.id, { target: v1.id }, g.now)).toBeNull();
      expect(g.m.viewFor(h.id, g.now).vaults.find((v) => v.id === v1.id)).toMatchObject({ open: false, locked: true });
      h.powerUp = 'lockdown';
      expect(g.m.usePowerUp(h.id, { target: v2.id }, g.now)).toBeNull();
      h.powerUp = 'lockdown';
      expect(g.m.usePowerUp(h.id, { target: v3.id }, g.now)).toMatch(/last open/);
      g.advance(RULES.lockdownS * 1000 + 400);
      expect(g.m.viewFor(h.id, g.now).vaults.find((v) => v.id === v1.id)?.open).toBe(true);
    });

    it('tracker beats Ghost for the next two pings', () => {
      const { g, h, r } = live();
      h.pos = { ...g.m.zoneAt(g.now)!.center };
      r.pos = offset(h.pos, 60, 0);
      h.powerUp = 'tracker';
      expect(g.m.usePowerUp(h.id, { target: r.id }, g.now)).toMatch(/within/);
      r.pos = offset(h.pos, 30, 0);
      expect(g.m.usePowerUp(h.id, { target: r.id }, g.now)).toBeNull();
      r.powerUp = 'ghost';
      expect(g.m.usePowerUp(r.id, {}, g.now)).toBeNull();
      for (let i = 0; i < 2; i++) {
        g.advance(RULES.pingEveryS * 1000);
        expect(g.m.lastPing!.positions.map((p) => p.id)).toContain(r.id);
      }
      g.advance(RULES.pingEveryS * 1000);
      expect(g.m.lastPing!.positions.map((p) => p.id)).not.toContain(r.id); // Ghost finally applies
    });

    it('refuses a Hunter power-up for a Runner and vice versa', () => {
      const { g, h, r } = live();
      r.powerUp = 'bait';
      expect(g.m.usePowerUp(r.id, { points: [HOME] }, g.now)).toMatch(/not for your role/);
      h.powerUp = 'shield';
      expect(g.m.usePowerUp(h.id, {}, g.now)).toMatch(/not for your role/);
    });
  });
});

describe('heist mode', () => {
  /** n players, `hunters` Hunters, the hunt already running. */
  function heist(n = 4, hunters = 1) {
    const m = new Match({ rng: mulberry32(7) });
    let now = 1_000_000;
    for (let i = 0; i < n; i++) {
      m.addPlayer(`p${i}`, `P${i}`, undefined, now);
      m.onPosition(`p${i}`, offset(HOME, i * 5, 0), 5, now);
    }
    m.updateSettings('p0', { game: 'heist', hunters });
    expect(m.start('p0', now)).toBeNull();
    const g = {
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
    };
    g.advance(RULES.headStartS * 1000 + 400);
    return { g, H: m.heist!, hunters: m.hunters, runners: m.runners };
  }
  const at = (g: { m: Match; now: number }, id: string, pos: LatLng) => {
    const p = g.m.players.get(id)!;
    p.pos = { ...pos };
    p.acc = 5;
  };

  it('lets the host pick the number of Hunters, always leaving a Runner', () => {
    expect(heist(5, 2).hunters).toHaveLength(2);
    expect(heist(3, 5).hunters).toHaveLength(2); // clamped to players - 1
    const { g } = heist(4, 1);
    expect(g.m.treasures).toHaveLength(0);
    expect(g.m.vaults).toHaveLength(0);
  });

  it('gives every Runner a team power-up and no treasure ever spawns', () => {
    const { g, runners } = heist();
    for (const r of runners) expect(['shield', 'ghost', 'decoy', 'barricade', 'jammer', 'spyglass']).toContain(r.powerUp);
    g.advance(RULES.mysteryEveryS * 1000 + 1000);
    expect(g.m.treasures).toHaveLength(0);
    // a Runner moving around must not trigger Classic pickups (which would refill treasure)
    const r = runners[0];
    for (let i = 1; i <= 5; i++) {
      g.advance(1000, 1000);
      g.m.onPosition(r.id, offset(r.pos!, 3, 0), 5, g.now);
    }
    expect(g.m.treasures).toHaveLength(0);
    expect(g.m.viewFor(r.id, g.now).treasures).toHaveLength(0);
    expect(g.m.publicTreasure).toBeNull();
    expect(g.m.hunterCrate).toBeNull();
  });

  it('places the bank and reboot point in the final circle and vaults that close one by one', () => {
    for (const size of ['small', 'medium', 'large'] as const) {
      const m = new Match({ rng: mulberry32(11) });
      m.addPlayer('a', 'A', undefined, 0);
      m.addPlayer('b', 'B', undefined, 0);
      m.onPosition('a', HOME, 5, 0);
      m.onPosition('b', HOME, 5, 0);
      m.updateSettings('a', { game: 'heist', size });
      expect(m.start('a', 0)).toBeNull();
      const stages = m.zoneStages.map((s) => s.to);
      const final = stages[stages.length - 1];
      expect(distance(m.heist!.bank, final.center)).toBeLessThanOrEqual(final.radius);
      expect(distance(m.heist!.reboot.pos, final.center)).toBeLessThanOrEqual(final.radius);
      const circles = [m.baseZone!, ...stages];
      m.heist!.vaults.forEach((v, i) => {
        expect(distance(v.pos, circles[i].center)).toBeLessThanOrEqual(circles[i].radius);
        expect(distance(v.pos, circles[i + 1].center)).toBeGreaterThan(circles[i + 1].radius);
      });
    }
  });

  it('hides objectives from Hunters and the TV until an alert, and never shows them the bank', () => {
    const { g, hunters, runners } = heist();
    const rv = g.m.viewFor(runners[0].id, g.now).heist!;
    expect(rv.vaults).toHaveLength(3);
    expect(rv.bank).not.toBeNull();
    expect(rv.reboot).not.toBeNull();
    for (const who of [hunters[0].id, 'tv-x']) {
      const hv = g.m.viewFor(who, g.now).heist!;
      expect(hv.vaults).toHaveLength(0);
      expect(hv.bank).toBeNull();
      expect(hv.reboot).toBeNull();
    }
  });

  it('cracks a vault in 10 s (alerting the Hunters), and cancels if the cracker walks off', () => {
    const { g, hunters, runners } = heist();
    const H = g.m.heist!;
    const v = H.vaults[0];
    const r = runners[0];
    expect(g.m.heistAction(r.id, 'crack', g.now)).toMatch(/Stand inside/);
    at(g, r.id, v.pos);
    g.m.drainEvents();
    expect(g.m.heistAction(r.id, 'crack', g.now)).toBeNull();
    expect(g.m.drainEvents().some((e) => e.type === 'heistAlert' && e.kind === 'crack')).toBe(true);
    expect(g.m.viewFor(hunters[0].id, g.now).heist!.vaults.map((x) => x.id)).toEqual([v.id]);
    // walk away after 5 s: cancelled
    g.advance(5000);
    at(g, r.id, offset(v.pos, 60, 0));
    g.advance(400);
    expect(v.crackerId).toBeNull();
    expect(v.cracked).toBe(false);
    // stay the full time: cracked, one bag appears at the vault
    at(g, r.id, v.pos);
    expect(g.m.heistAction(r.id, 'crack', g.now)).toBeNull();
    g.advance(RULES.heist.crackS * 1000 + 400);
    expect(v.cracked).toBe(true);
    expect(H.bags).toHaveLength(1);
  });

  it('a carrier is visible to Hunters live and wins on reaching the bank', () => {
    const { g, hunters, runners } = heist();
    const H = g.m.heist!;
    const v = H.vaults[0];
    const r = runners[0];
    at(g, r.id, v.pos);
    g.m.heistAction(r.id, 'crack', g.now);
    g.advance(RULES.heist.crackS * 1000 + 600);
    expect(H.bags[0].carrierId).toBe(r.id);
    at(g, r.id, offset(v.pos, 30, 0));
    g.advance(400);
    const hv = g.m.viewFor(hunters[0].id, g.now).heist!;
    expect(distance(hv.bags[0].pos, r.pos!)).toBeLessThan(1);
    at(g, r.id, H.bank);
    g.advance(400);
    expect(g.m.phase).toBe('ended');
    expect(g.m.results!.heist).toMatchObject({ winner: 'runners', reason: 'banked', vaultsCracked: 1, bagsBanked: 1 });
    const row = g.m.results!.rows.find((x) => x.id === r.id)!;
    expect(row.score).toBe(RULES.heist.score.win + RULES.heist.score.crack + RULES.heist.score.bank);
  });

  it('a tag eliminates the carrier and drops the bag for a teammate', () => {
    const { g, hunters, runners } = heist();
    const H = g.m.heist!;
    const [r, r2] = runners;
    const h = hunters[0];
    const v = H.vaults[0];
    at(g, r.id, v.pos);
    g.m.heistAction(r.id, 'crack', g.now);
    g.advance(RULES.heist.crackS * 1000 + 600);
    const zc = g.m.zoneAt(g.now)!.center;
    at(g, r.id, zc);
    at(g, h.id, offset(zc, 5, 0));
    g.advance(400);
    expect(g.m.tag(h.id, r.id, g.now)).toBeNull();
    expect(r.status).toBe('eliminated');
    expect(r.role).toBe('runner'); // never switches team
    expect(H.bags[0].carrierId).toBeNull();
    expect(g.m.tag(h.id, r.id, g.now)).toMatch(/already out/);
    expect(g.m.heistAction(r.id, 'crack', g.now)).toMatch(/out/);
    // eliminated Runners never show up in pings or the Hunter's tag list
    expect(g.m.viewFor(h.id, g.now).nearbyRunners.map((x) => x.id)).not.toContain(r.id);
    at(g, r2.id, H.bags[0].pos);
    g.advance(400);
    expect(H.bags[0].carrierId).toBe(r2.id);
  });

  it('reboots one Runner per 10 s hold, each Runner only once', () => {
    const { g, hunters, runners } = heist(4, 1);
    const H = g.m.heist!;
    const [r, r2, r3] = runners;
    const h = hunters[0];
    const zc = g.m.zoneAt(g.now)!.center;
    for (const x of [r, r2]) {
      at(g, x.id, zc);
      at(g, h.id, offset(zc, 3, 0));
      expect(g.m.tag(h.id, x.id, g.now)).toBeNull();
      g.advance(400);
    }
    at(g, r3.id, offset(H.reboot.pos, 40, 0));
    expect(g.m.heistAction(r3.id, 'reboot', g.now)).toMatch(/Stand inside/);
    at(g, r3.id, H.reboot.pos);
    g.m.drainEvents();
    expect(g.m.heistAction(r3.id, 'reboot', g.now)).toBeNull();
    expect(g.m.drainEvents().some((e) => e.type === 'heistAlert' && e.kind === 'reboot')).toBe(true);
    expect(g.m.viewFor(h.id, g.now).heist!.reboot?.pos).toEqual(H.reboot.pos);
    g.advance(RULES.heist.rebootS * 1000 + 400);
    expect(r.status).toBe('active'); // the one out longest comes back first
    expect(r2.status).toBe('eliminated');
    expect(r.shieldUntil).toBeGreaterThan(g.now);
    // catch r again: r cannot come back a second time, so the next reboot brings r2
    r.shieldUntil = 0;
    at(g, r.id, zc);
    at(g, h.id, offset(zc, 3, 0));
    expect(g.m.tag(h.id, r.id, g.now)).toBeNull();
    expect(g.m.heistAction(r3.id, 'reboot', g.now)).toBeNull();
    g.advance(RULES.heist.rebootS * 1000 + 400);
    expect(r2.status).toBe('active');
    expect(r.status).toBe('eliminated');
    expect(g.m.heistAction(r3.id, 'reboot', g.now)).toMatch(/Nobody can be rebooted/);
  });

  it('Hunters win the moment every Runner is out, or when time runs out', () => {
    const { g, hunters, runners } = heist(3, 1);
    const h = hunters[0];
    const zc = g.m.zoneAt(g.now)!.center;
    for (const r of runners) {
      at(g, r.id, zc);
      at(g, h.id, offset(zc, 3, 0));
      expect(g.m.tag(h.id, r.id, g.now)).toBeNull();
    }
    expect(g.m.phase).toBe('ended');
    expect(g.m.results!.heist).toMatchObject({ winner: 'hunters', reason: 'eliminated' });
    expect(g.m.results!.rows.find((x) => x.id === h.id)!.score).toBe(RULES.heist.score.win + 2 * RULES.heist.score.catch);

    const t = heist(3, 1);
    t.g.advance(RULES.zoneStages[0].startS * 1000 - 5000); // well before any vault closes
    expect(t.g.m.phase).toBe('playing');
    t.g.advance((RULES.matchS - RULES.zoneStages[0].startS) * 1000 + 6000, 1000);
    expect(t.g.m.phase).toBe('ended');
    expect(['time', 'noVaults']).toContain(t.g.m.results!.heist!.reason);
    expect(t.g.m.results!.heist!.winner).toBe('hunters');
  });

  it('ends early for the Hunters once no vault can be cracked and no bag is in play', () => {
    const { g } = heist(3, 1);
    const last = RULES.zoneStages[RULES.zoneStages.length - 1];
    g.advance((last.endS + 1) * 1000, 1000);
    expect(g.m.phase).toBe('ended');
    expect(g.m.results!.heist).toMatchObject({ winner: 'hunters', reason: 'noVaults' });
  });

  it('barricades freeze Hunters instead of costing points, and never hurt Runners', () => {
    const { g, hunters, runners } = heist();
    const [r, r2] = runners;
    const h = hunters[0];
    const c = offset(HOME, 0, 60);
    r.powerUp = 'barricade';
    expect(g.m.usePowerUp(r.id, { points: [offset(c, -7, 0), offset(c, 7, 0)] }, g.now)).toBeNull();
    const step = (id: string, from: LatLng, to: LatLng) => {
      for (let i = 0; i <= 10; i++) {
        g.advance(1000, 1000);
        g.m.onPosition(id, { lat: from.lat + ((to.lat - from.lat) * i) / 10, lng: from.lng + ((to.lng - from.lng) * i) / 10 }, 5, g.now);
      }
    };
    step(r2.id, offset(c, 0, -25), offset(c, 0, 25));
    expect(r2.banked).toBe(0);
    expect(r2.frozenUntil).toBe(0);
    step(h.id, offset(c, 0, 25), offset(c, 0, -25));
    expect(h.hunterPoints).toBe(0);
    expect(h.frozenUntil).toBeGreaterThan(g.now);
  });

  it('never tells a Hunter the distance to a far-away Runner (no position oracle)', () => {
    const { g, hunters, runners } = heist();
    const h = hunters[0];
    const r = runners[0];
    const zc = g.m.zoneAt(g.now)!.center;
    at(g, h.id, zc);
    at(g, r.id, offset(zc, 137, 0));
    const err = g.m.tag(h.id, r.id, g.now)!;
    expect(err).toMatch(/too far/);
    expect(err).not.toMatch(/[0-9]+ m/);
    at(g, r.id, offset(zc, 40, 0));
    expect(g.m.tag(h.id, r.id, g.now)).toMatch(/40 m away/); // inside the tag list's range anyway
  });

  it('a restore does not swap out a Hunter who never disconnected', () => {
    const { g, hunters } = heist();
    const h = hunters[0];
    const copy = Match.fromJSON(JSON.parse(JSON.stringify(g.m.toJSON())));
    for (const p of copy.players.values()) if (p.id !== h.id) p.connected = true; // Runners reconnect first
    copy.tick(Date.now() + 1000);
    expect(copy.players.get(h.id)!.role).toBe('hunter');
  });

  it('ends for the Hunters if no active Runner is left by any route', () => {
    const { g, runners } = heist(3, 1);
    for (const r of runners) r.status = 'eliminated';
    g.advance(400);
    expect(g.m.phase).toBe('ended');
    expect(g.m.results!.heist!.reason).toBe('eliminated');
  });

  it('survives a save/restore round-trip mid-heist', () => {
    const { g, runners } = heist();
    const v = g.m.heist!.vaults[0];
    at(g, runners[0].id, v.pos);
    g.m.heistAction(runners[0].id, 'crack', g.now);
    const copy = Match.fromJSON(JSON.parse(JSON.stringify(g.m.toJSON())));
    expect(copy.heist!.vaults[0].crackerId).toBe(runners[0].id);
    expect(copy.settings.game).toBe('heist');
  });
});

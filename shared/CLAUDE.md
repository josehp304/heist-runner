# shared/: game engine, rules, types (pure TypeScript)

Everything here runs both on the server (Cloudflare Worker) and in Vitest. **No I/O, no DOM, no Node APIs,
no network.** No build step: the app imports it through the `@shared` alias, the server by relative path.

## Files

| File | Contents |
|---|---|
| `src/config.ts` | `RULES`: every tunable number (seconds at real speed, metres), Heist ones under `RULES.heist`. `TreasureKind`, `PowerUp`, `POWER_UPS` (Runner), `HEIST_POWER_UPS` (a Runner's starting power-up in Heist), `HUNTER_POWER_UPS`, `POWER_UP_INPUT` (which power-ups need a target or map points), `kcalFromMeters` |
| `src/types.ts` | Shared types: `Settings`, `Snapshot` (what a phone receives), `MeView`, `GameEvent`, `Results`, and the wire protocol `ClientMsg` / `ServerMsg` |
| `src/engine.ts` | `class Match`: the whole game (lobby, start, zone, treasure, Vaults, pings, tags, power-ups, bot Hunter, results, fog-of-war `viewFor`, `toJSON`/`fromJSON`). Heist: `spawnHeist`, `heistAction`, `tickHeist`, `eliminate`, `heistView` (security-critical like `viewFor`) |
| `src/geo.ts` | `distance` (haversine, m), `offset(p, dx, dy)` (metres east/north), `bearing`, `randomPointInCircle`, `moveToward`, `lerpPoint`, `toLocal`, `distanceToSegment`, `sideOfLine`, `segmentsCross`, `mulberry32` (seeded RNG) |
| `src/paths.ts` | Public-path rules: `isWalkableWay(props)` (OpenMapTiles transportation attributes), `pointsAlongLines` (sample every 12 m, ~8 m dedupe, cap 2500), `PATH_SEARCH_RADIUS_M` (480) |
| `src/index.ts` | Re-exports everything |
| `test/engine.test.ts` | 57 Vitest tests: geo; setup (player count, one Hunter, practice bot, series rotation, Vault spacing); zone stages; pings + public-treasure delay; runners never get the Hunter's exact position; Ghost; pickup + banking; GPS jump/accuracy rejection; tags (steal, shield, cooldown, range, leader bounty); camping reveal; outside-zone drain; full match results/awards; save/restore round-trip; fitness stats; public-path spawning and fallback; Vaults inside the final and second-to-last circles; power-ups round 2 (barricade shape/limit/penalty/jitter/visibility, live Runners, Flare, Adrenaline, Spyglass, Jammer, Quick Bank, Hunter crate, Bait, Lockdown, Tracker, role checks); Heist mode (15 in `describe('heist mode')`: no tag-distance oracle, no Hunter swap after a restore, end when no active Runner by any route, Hunter count clamp, team power-ups and no treasure, objective placement and vaults closing one by one, objective fog for Hunters/TV, crack + cancel, carrier visible and banking wins, elimination drops the bag, reboot once each, Hunters win on all-out or time, `noVaults` early end, barricade freeze, save/restore mid-heist) |

## Engine conventions (`engine.ts`)

- Methods that depend on time take `now` (default `Date.now()` only at the API edge). Tests drive time
  with `m.tick(now)` in 200 ms steps (see the `setup()` helper at the top of the test file).
- Rule times always go through `this.s(RULES.xS)`, which applies `settings.timeScale`. Never compare to
  raw seconds.
- Randomness: `this.rng` only (never `Math.random` in logic), so a seeded test is deterministic.
- Inputs return `string | null` (an error message for the player, or success). Side effects for
  clients go through `this.emit(event)` (drained by the server) and `this.log(now, kind, text)` (the feed).
- **`viewFor(id, now)` is security-critical.** It decides what each role can see. Do not add a field to
  `Snapshot` that exposes the Hunter's position, a public treasure before `revealAt`, or other
  players' bag contents to Runners. In Heist, `heistView` must never give Hunters or the TV the bank, a vault
  before its crack started, or the reboot point before a reboot started. Its role table is in `docs/architecture.md`.
- Persistence: `toJSON` lists fields explicitly. If you add state that must survive a Durable Object
  restart, add it there. `paths` / `pathsCenter` / `pathsStatus` are deliberately left out (the server
  stores them under a separate key because they are large).
- Spawning goes through `pickPath()` first (public paths) and falls back to random points. Keep both.

## Changing a rule

1. Change the value in `RULES` (or add a new key with a comment).
2. Use it via `RULES.key` / `this.s(RULES.keyS)`.
3. Update `docs/game-rules.md` and, if players see it, the How-to-play sheet (`app/src/components/Rules.tsx`)
   and the onboarding/lobby copy.
4. `npm test` (from the repo root), then `npm run sim` against a local server.

## Tests

```bash
npm test                       # from the repo root (runs vitest in shared/)
npx vitest run --root shared   # same, directly
```

Add a test for every new rule or bug fix. Use `setup(players, mode)` and `g.advance(ms)`.

# Architecture

## Overview

```
 phone (React PWA, app/)                     Cloudflare (server/)
 ┌──────────────────────────┐   HTTPS   ┌──────────────────────────────────────────────┐
 │ GPS → LocationSource     │ ────────> │ Worker (server/src/index.ts default export)   │
 │ (smoothing, demo moves)  │           │  /api/health  /api/new  /api/room/CODE        │
 │                          │  WSS      │  /ws/CODE ──> GameRoom Durable Object (1/room)│
 │ GameSocket ──────────────┼─────────> │   Match engine (shared/src/engine.ts)         │
 │  ⇠ snap (2.5/s), ev,     │           │   5 Hz tick, per-role view, event routing     │
 │    results, sync         │           │   storage: 'match' JSON every 5 s, 'paths'    │
 │ Map (MapLibre+OpenFreeMap)│           │   path lookup → OpenFreeMap vector tiles      │
 └──────────────────────────┘           │ Static assets: app/dist (same origin)         │
                                         └──────────────────────────────────────────────┘
```

One Worker serves both the built app (Workers static assets, `server/wrangler.jsonc` →
`assets.directory: ../app/dist`, SPA fallback) and the API. `run_worker_first` sends only `/api/*` and
`/ws/*` to the Worker code. In production the app talks to `location.origin`. In dev (`import.meta.env.DEV`)
it talks to `http://<host>:8787`. `VITE_SERVER_URL` overrides both.

## The engine (`shared/src/engine.ts`, class `Match`)

- Pure TypeScript, no I/O. Every method that depends on time takes `now`. Randomness comes from
  `opts.rng` (tests pass `mulberry32(seed)`).
- State: `players` (Map), `phase`, `settings`, `treasures`, `vaults`, `publicTreasure`, `barricades`,
  `baits`, `hunterCrate`, `heist` (Heist mode only: vaults, bank, reboot point, bags, winner; `null` in Classic), `origin`,
  `baseZone`, `zoneStages` (precomputed at start), timers (`headstartEndsAt`, `endsAt`, `nextPingAt`…),
  `lastPing`, `feed`, `results`.
- Inputs: `addPlayer`, `disconnect`, `setReady`, `updateSettings`, `start`, `onPosition`, `tag`,
  `useAbility`, `usePowerUp`, `heistAction` (crack / reboot), `setPaths`. Each returns an error string or `null`, and/or emits events.
- `tick(now)`: called every 200 ms by the server. Advances phases, zone warnings and shrinks, pings,
  public treasure, mystery boxes, Hunter crates, barricade/bait expiry, Frenzy, the bot Hunter, outside-zone drain, Vault banking and camping,
  heartbeat, red-circle refresh, Hunter replacement, and the final whistle (`finish` → `results`).
  In a heist, `tickHeist` runs first each tick: crack and reboot holds, bag pickup / carry / bank, and the
  early `noVaults` end. `spawnHeist` places the objectives at start; `eliminate` handles a heist tag.
- Events: `emit()` queues `GameEvent`s; the server calls `drainEvents()` after every input/tick.
- `viewFor(playerId, now)`: **the fog-of-war filter.** Builds a `Snapshot` with only what that
  player's role may see (table below).
- Persistence: `toJSON()` / `Match.fromJSON()`. Path points are **not** in `toJSON` (they are large);
  the server stores them under a separate key.
- `this.s(sec)` converts a rule time to ms, scaled by `settings.timeScale`.

### What each role receives (`viewFor`)

| Field | Runner | Hunter | TV spectator |
|---|---|---|---|
| `me` | own state | own state | null |
| `zone`, `nextZone`, `vaults` | yes (during match) | yes | yes |
| `treasures` | yes (`playing` only), including coins rigged with Bait, unchanged | treasure minus rigged coins | like a Runner |
| `publicTreasure.pos` | immediately | only after `revealAt` (+15 s) | immediately |
| `redCircles` | every Hunter's | other Hunters' + own | every Hunter's |
| `huntersExact` | only during a camping reveal or their own Spyglass | own position + other Hunters | only during a camping reveal |
| `ping` (positions) | yes, for 10 s + 2 s | yes | yes |
| `outsideRunners` | no | yes | no |
| `runnersLive` (every other Runner, live) | yes | no | no |
| `exposedRunners` (Flare / Bait) | no | yes | no |
| `baits`, `hunterCrate` | no | yes | no |
| `barricades` | yes | yes | yes |
| `vaults[].locked` (Lockdown) | yes | yes | yes |
| `nearbyRunners` (tag list, ≤ 50 m) | no | yes (names only, distance −1, while jammed) | no |
| `players` | name, colour, role, banked score (barricade penalties appear from the next ping) | same | same |
| `heist` (Heist only; `null` in Classic) | built by `heistView` | built by `heistView` | like a Hunter |
| `heist.vaults` | all, with state | only vaults where a crack started (after its `heistAlert`) | like a Hunter |
| `heist.bank` | yes | **never** (`null`) | never |
| `heist.reboot` | yes | only after a reboot started there | like a Hunter |
| `heist.bags` (a carried bag at its carrier's live position) | yes | yes (carriers are meant to be exposed) | yes |
| `heist.runners` (status, rebooted, carrying) | yes | yes | yes |
| `heist.myAction` (own crack/reboot hold) | own | null | null |

Spectators (`/?tv=CODE`) join with `spectate: true`. They get a synthetic id `tv-xxxxxxxx`
that is not a player, so `viewFor` gives them the non-Hunter view. Every message they send after
joining is ignored.

### Event routing (`GameRoom.shouldReceive`)

| Event | Sent to |
|---|---|
| `publicTreasure` | players whose role matches `forRole` (Runners first, Hunter 15 s later) |
| `heartbeat`, `error`, `powerup` | only the player concerned |
| `collected` | only the collector (otherwise it would leak the Runner's position) |
| `barricadeHit` | the victim and the barricade's owner (others would learn where the victim is) |
| `flared` | the target, the flarer, Hunters |
| `baited`, `tracked` | that Runner, Hunters |
| `jammed` | the Runner who used it, Hunters |
| `heistCancelled` | only the player whose crack/reboot hold was cancelled |
| `heistAlert` | everyone. **It deliberately carries the vault's or reboot point's position**: starting a crack or reboot is meant to alert and reveal that objective to the Hunters |
| `heistCracked`, `bagPicked`, `eliminated`, `rebooted`, `heistEnd` | everyone (no positions in them) |
| everything else (`ping`, `tagged`, `banked`, `zoneNext`, `zoneShrink`, `frenzy`, `reveal`, `phase`, `barricade`, `lockdown`) | everyone |

## The server (`server/src/index.ts`)

- **Worker routes:** `GET /api/health`, `GET /api/new` (creates a room: random 4-letter code without I/O,
  `POST /init` to the room's Durable Object, retries on collision), `GET /api/room/CODE` (exists, phase,
  player count), `GET /ws/CODE` (WebSocket upgrade, forwarded to the Durable Object).
- **GameRoom Durable Object** (`idFromName(code)`), using the WebSocket Hibernation API
  (`ctx.acceptWebSocket`, `serializeAttachment` stores `{ playerId, lastPosAt }` per socket).
- **Join:** `deviceId` (sanitised, ≤ 40 chars) is the player id. One socket per player: older tabs are
  closed with code 4000. New devices are refused while a match is live. Room limit 12.
- **Positions:** rate-limited to one per 400 ms per socket. In the lobby every fix triggers a snapshot
  broadcast (the host's position becomes the arena centre). The host's fixes in the lobby also trigger the
  path lookup (below).
- **Loop:** `setInterval` 200 ms while `headstart`/`playing`; snapshots every 2nd tick (2.5/s); stops when
  the match ends (results are broadcast once per round). After hibernation the constructor restores state
  from storage and restarts the loop if a match is live.
- **Storage keys:** `created`, `code`, `match` (engine JSON, saved every 5 s while live and on every lobby
  action), `paths` (`{ center, pts }`).
- **Clock sync:** clients send `sync` every 10 s; `GameSocket.serverNow()` corrects countdowns.

## Public-path spawning

1. When the host's position arrives in `lobby`/`ended`, `GameRoom.maybeFetchPaths` runs if there is no
   ready lookup within 100 m of the host (max one try per 20 s). Status goes to `loading` and is
   broadcast in `Snapshot.pathsStatus`.
2. `server/src/paths.ts` reads OpenFreeMap's TileJSON (`https://tiles.openfreemap.org/planet`, cached 1 h)
   for the current versioned tile URL, downloads the z14 vector tiles covering a 480 m radius (1–4 tiles),
   and decodes the OpenMapTiles `transportation` layer with `@mapbox/vector-tile` + `pbf`.
3. `shared/src/paths.ts` `isWalkableWay(props)` keeps classes path/pedestrian/track/service/minor/tertiary and
   drops `access` no/private, `foot` no, `service` driveway/parking_aisle, `brunnel` tunnel, `indoor`.
   `pointsAlongLines` samples a point every 12 m, dedupes on an ~8 m grid, and caps at 2500.
4. `Match.setPaths(center, pts)` stores them (`pathsStatus` = `ready`, or `failed` if empty). The server
   persists them under `paths`.
5. At `start`, `arenaPaths()` filters to points inside the arena, but only if the lookup centre is within
   120 m of the arena origin and at least 12 points remain. `pickPath(center, maxR, minR)` picks a random
   one in an annulus. Used by `spawnVaults`, `spawnPoint` (treasure, gold edge bias, mystery, public) and the
   zone-stage centres. Each falls back to `randomPointInCircle`.

Typical lookup time is 0.2–0.6 s. Public Overpass servers were tried first and rejected (see `decisions.md`).

## The app (`app/`)

See `app/CLAUDE.md` for the file map. Data flow inside the app:

```
App.tsx ─ view: onboarding | home | room(code, practice) | TV (?tv=CODE)
  Room.tsx  owns GameSocket + LocationSource, keeps the latest Snapshot, turns events into
            toasts/sound/haptics, applies XP when results arrive, renders by phase:
    lobby/ended(no results) → Lobby.tsx
    headstart/playing       → Game.tsx (GameMap + HUD + Hunter tools)
    ended + results         → Results.tsx
```

- `LocationSource` (`lib/location.ts`): `gps` mode uses `watchPosition` (high accuracy), drops fixes
  worse than 60 m, and blends new fixes by relative accuracy (snapping on jumps > 40 m). `practice`
  ("Demo movement") mode moves a virtual player with the arrow keys/WASD or tap-to-walk. Demo movement is
  on by default for Practice and on non-touch devices.
- `GameSocket` (`lib/net.ts`): reconnects with backoff, re-sends `join` on reconnect, stops on close codes
  4000/4004, and keeps a server clock offset.
- In dev builds, `window.__trSend(msg)` sends any client message (used by tests to set `timeScale`).

## Wire protocol (`shared/src/types.ts`)

Client → server (`ClientMsg`): `join {name,color,deviceId,spectate?}`, `pos {lat,lng,acc,ts}`,
`ready {ready}`, `settings {settings: Partial<Settings>}`, `start`, `tag {target}`,
`ability {ability: scan|silent}`, `powerup {target?, points?}` (a player or Vault id, or 1–2 map points),
`heist {action: crack|reboot}` (start a hold at the vault or reboot point the Runner stands in),
`reportLocation {kind,targetId}` (moves a nearby inaccessible Vault, Bank, Reboot point or power-up location once),
`rematch`, `sync {clientTs}`.
`settings` also carries `game: classic|heist` and `hunters` (Heist Hunter count).

Server → client (`ServerMsg`): `welcome {you,code}`, `snap {s: Snapshot}`, `ev {e: GameEvent}`,
`results {r: Results}` (in a heist, `r.heist` = winner, reason, vaultsCracked, bagsBanked, reboots, and rows
carry `cracks`, `bagsBanked`, `reboots`), `sync {clientTs,serverTs}`, `error {message}`.

Messages over 4096 bytes or invalid JSON are dropped. A change to these types must be made in the
engine, server and app together.

# server/: Cloudflare Worker + GameRoom Durable Object

The server wraps the engine (`shared/src/engine.ts`) and does networking, timing and persistence. It owns no
game rules: if you are writing game logic here, it belongs in the engine.

## Files

| File | Contents |
|---|---|
| `src/index.ts` | Worker `fetch` (routes `/api/health`, `/api/new`, `/api/room/CODE`, `/ws/CODE`) and `class GameRoom extends DurableObject` (WebSocket handling, 200 ms tick loop, snapshot broadcast, event routing, saving, path lookup trigger) |
| `src/paths.ts` | `fetchPathPoints(center)`: downloads OpenFreeMap z14 vector tiles around the host, decodes the `transportation` layer, keeps walkable public ways (`isWalkableWay` from `shared/src/paths.ts`) and returns spawn points |
| `wrangler.jsonc` | Worker name `treasure-rush`, Durable Object binding `ROOMS` → `GameRoom` (SQLite-backed, migration `v1`), static assets from `../app/dist` with SPA fallback, `run_worker_first: ["/api/*", "/ws/*"]` |

## How a room works

- Room code = 4 letters (no I/O) → `env.ROOMS.idFromName(code)`. `/api/new` claims a code via `POST /init`
  (409 if taken, then retry).
- Sockets use the **Hibernation API**: `ctx.acceptWebSocket`, with per-socket `{ playerId, lastPosAt }` in
  `serializeAttachment`. After hibernation, the constructor reloads `match` (and `paths`) from storage,
  marks surviving sockets' players connected, and restarts the loop if a match is live.
- `webSocketMessage`: drops messages over 4096 bytes or invalid JSON; handles `sync`, spectator `join`, player
  `join` (one socket per deviceId; refuses new devices mid-match; max 12), then intents.
  `pos` is rate-limited to one per 400 ms.
- After every input: `flushEvents()` (role-filtered by `shouldReceive`), `broadcastSnapshots()`
  (`viewFor` per socket), `save()`.
- Loop: `startLoop()` on start; `onTick()` → `match.tick`, events, snapshots every 2nd tick, save every 5 s;
  on `ended` it broadcasts `results` once per round and stops.
- Storage keys: `created`, `code`, `match`, `paths`.

## Path lookup (`maybeFetchPaths`)

Triggered by the **host's** `pos` messages while not live. It skips the lookup if a ready result exists within
100 m of the host, and tries at most once per 20 s. It sets `pathsStatus` to `loading`, broadcasts, then on
success calls `match.setPaths` and stores the result; on failure it sets `failed` (the engine then spawns
randomly and the lobby warns). Typical time is 0.2–0.6 s. Don't switch back to Overpass (see `docs/decisions.md`).

## Security invariants

- Never send `match` internals directly; always `viewFor(pid)`.
- `shouldReceive`: `collected`, `heartbeat`, `error` and `powerup` go only to their player; `publicTreasure`
  only to the role in `forRole`; `barricadeHit` only to the victim and the barricade's owner; `flared` to the
  target, the flarer and Hunters; `baited` and `tracked` to that Runner and Hunters; `jammed` to the user and
  Hunters; `heistCancelled` only to its player. `heistAlert` goes to everyone and deliberately carries the
  objective's position (a crack or reboot is meant to alert the Hunters); the other Heist events carry no
  position. A new event type that reveals positions needs a rule here.
- `heist` messages (`{t:'heist', action:'crack'|'reboot'}`) go straight to `match.heistAction`; anything but
  `reboot` is treated as `crack`.
- `reportLocation` is checked by the engine for target visibility, player proximity and one report per
  objective. `locationMoved` confirms success only to the reporting player; snapshots keep Heist fog rules.
- `powerup` messages carry an optional `target` (sliced to 64 chars) and `points` (first 2 kept); the engine
  validates them.
- Spectator ids start with `tv-` and every message from them after `join` is ignored.

## Run, check, deploy

```bash
npm run dev -w server            # wrangler dev on :8787 (or `npm run dev` at the root for server + app)
npx wrangler deploy --dry-run --outdir /tmp/tr-dry   # bundle check (no tsconfig here, so no tsc)
npm run deploy                   # from the repo root: builds app/dist first. Only when the user says "deploy"
```

Deploy prerequisites: `npx wrangler login` once. Don't set `XDG_CONFIG_HOME` (the login lives in
`%APPDATA%\xdg.config\.wrangler` on the dev machine). `app/dist` must exist even for `wrangler dev`
(the `predev` script creates it).

After deploying: `curl https://treasure-rush.tr-server.workers.dev/api/health`, then
`npm run sim -- https://treasure-rush.tr-server.workers.dev 4 0.2` (and the same with `heist 1` appended).

Durable Object class changes that rename or delete `GameRoom` need a new `migrations` entry in
`wrangler.jsonc`.

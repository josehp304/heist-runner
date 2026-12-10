# Treasure Rush

A real-world GPS chase game for phones. Runners grab treasure around a park and bank it at Vaults. One player is the **Hunter**: they see Runners only on the location ping every 60 seconds, and they tag Runners in real life to steal their loot. The zone shrinks three times, and the last minute is a double-points Frenzy.

Built for a fitness hackathon: every match ends with distance, sprints, top speed and estimated calories, plus XP, a daily streak and daily quests that bring players back.

**Play it:** https://treasure-rush.tr-server.workers.dev (open on two or more phones outdoors; one creates a room, the others join with the code or QR).

## Run it locally

```bash
npm install
npm run dev          # game server on :8787 + app on :5173
```

Open http://localhost:5173. On a laptop, **Demo movement** is on by default: move with the arrow keys or WASD, or click the map to walk there.

- **Practice** (Home screen): a solo match against a bot Hunter.
- **Multiplayer on one machine:** open more browser windows (or private windows). Each one is a separate player because the identity is stored per browser profile.
- **Phones:** browsers only allow GPS over HTTPS, so test phones against the deployed URL (below) or through an HTTPS tunnel.

## Deploy (free, one command)

One Cloudflare Worker serves both the app and the game server.

```bash
npx wrangler login   # once
npm run deploy       # builds the app, deploys to https://treasure-rush.<you>.workers.dev
```

## Tests and tools

```bash
npm test                                        # 22 engine tests: zone, pings, fog of war, tags, scoring, path spawning
npm run sim -- http://127.0.0.1:8787 4 0.25     # 4 bot runners + bot hunter play a full match over WebSockets
npm run shots                                   # 3 headless phones play a match and save screenshots/ (needs Edge)
```

`sim` compresses a 10-minute match to about 2.5 minutes (`timeScale 0.25`). It checks the fog-of-war rules on every snapshot and checks that every player gets the same results.

## How it works

```
phone (React PWA) ──WebSocket──> Worker ──> GameRoom Durable Object (one per room)
   GPS → smoothed position          routes        authoritative match engine, 5 Hz tick
   map, HUD, sound, haptics         /ws/CODE      per-role snapshot filter (fog of war)
                                                  state saved to SQLite every 5 s
```

- `shared/src/engine.ts` contains every rule from the rule book. The same code runs on the server and in the tests.
- `shared/src/config.ts` holds every number from the rule book (ping interval, red-circle size, tag range…) in one place, so tuning means changing one file.
- The server never sends a Runner the Hunter's exact position. The Hunter's phone only gets a public treasure's location after 15 s (`Match.viewFor`).
- Treasure, Vaults and each shrinking circle's centre are placed only on public walkable ways (footpaths, park paths, quiet streets). When the host's location arrives in the lobby, the server reads those ways from the same OpenFreeMap tiles the map draws (`server/src/paths.ts`). Private and no-access ways, driveways, tunnels and fast roads are excluded. If the lookup fails, spawns fall back to random points and the lobby says so.
- Phones only report positions. Pickups, tags, banking and scoring are all decided on the server.

```
shared/   game engine, rules config, types, tests
server/   Cloudflare Worker + GameRoom Durable Object
app/      React + Vite phone app (MapLibre + OpenFreeMap, Motion, Web Audio)
scripts/  sim.ts (bot match), shots.ts (screenshot run)
```

Stack: React 19, Vite 8, MapLibre GL with OpenFreeMap tiles (no API key), Motion, Cloudflare Workers + Durable Objects. Every sound is generated in code with Web Audio, so there are no audio files.

## Documentation

| File | For |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Start here (agents and developers): layout, commands, invariants, environment notes |
| [`docs/game-rules.md`](docs/game-rules.md) | Every rule as implemented, with its config key |
| [`docs/architecture.md`](docs/architecture.md) | Engine, server, app, wire protocol, fog of war, public-path spawning |
| [`docs/decisions.md`](docs/decisions.md) | Why things are built this way, history, known issues, backlog |
| `shared/` `server/` `app/` `scripts/` → `CLAUDE.md` | Folder guides |
| [`docs/history/`](docs/history/) | Dated build reports |

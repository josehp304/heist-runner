# Heist Runner: agent guide

Read this first. It is the entry point for any agent working on this repo. The folder guides
(`shared/CLAUDE.md`, `server/CLAUDE.md`, `app/CLAUDE.md`, `scripts/CLAUDE.md`) and `docs/` have the detail.

## What this is

A real-world GPS chase game for phones, built for a fitness hackathon. **Runners** walk around a park
collecting treasure and bank it at **Vaults**. One player is the **Hunter**: they see Runners only on a
location **ping** every 60 s and tag them in real life to steal their loot. The zone shrinks three times,
and the last minute is a double-points **Frenzy**. A second game, **Heist**, is a team mode: Runners crack
a vault and carry the bag to a hidden bank, Hunters eliminate them (`docs/game-rules.md`, "Heist mode"). Every match ends with workout stats (distance, sprints,
top speed, kcal), XP, a daily streak and daily quests.

- **Live:** https://treasure-rush.tr-server.workers.dev (one Cloudflare Worker serves the app and the game server)
- **Full rules as implemented:** `docs/game-rules.md`
- **How the pieces fit:** `docs/architecture.md`
- **Why things are the way they are, known issues, open questions:** `docs/decisions.md`

## Layout (npm workspaces)

```
shared/   Pure TypeScript game engine, rules config, types, geo helpers, Vitest tests. No I/O.
server/   Cloudflare Worker + GameRoom Durable Object (one per room). Wraps the engine and talks WebSocket.
app/      React 19 + Vite 8 phone web app (PWA). MapLibre + OpenFreeMap map, Motion, Web Audio.
scripts/  sim.ts (bot match over WebSockets), shots.ts (3 headless phones play a match, save screenshots).
video/    Promo video (Remotion, standalone npm project) built from real UI captures. See video/CLAUDE.md.
docs/     Rules, architecture, decisions, history.
screenshots/  Output of scripts/shots.ts. Committed so people can see the UI.
media/    Teaser videos (compressed MP4s) + the README's GIF preview and poster. Re-export from video/out/ after a re-render.
```

The app imports shared code through the `@shared` alias (`app/vite.config.ts`). The server imports it
by relative path (`../../shared/src/...`). `shared` has no build step.

## Commands (run from the repo root)

| Command | What it does |
|---|---|
| `npm install` | Install all workspaces |
| `npm run dev` | Game server on :8787 (wrangler dev) + app on :5173 (vite) |
| `npm test` | Engine tests (Vitest, `shared/test/engine.test.ts`); 57 tests, all must pass |
| `npm run sim -- http://127.0.0.1:8787 4 0.25` | Bot match: N bot runners + bot hunter, timeScale 0.25. Prints results, asserts fog of war |
| `npm run sim -- http://127.0.0.1:8787 4 0.2 heist 1` | Same in Heist mode (5 bots, 1 Hunter): cracks, bags, reboots, heist fog checks, prints the winner |
| `npm run shots` | Headless Edge plays a full match with 3 phones + TV view, writes `screenshots/*.png` (needs `npm run dev`) |
| `npx tsx scripts/heist-shots.ts` | Scripted Heist (3 phones + TV), writes `screenshots/heist-*.png` (needs `npm run dev`) |
| `cd app && npx tsc -p tsconfig.app.json --noEmit` | App type check (the server has no tsconfig; use `npx wrangler deploy --dry-run --outdir <tmp>` in `server/` to check it bundles) |
| `npm run deploy` | Build the app, then `wrangler deploy` (needs `npx wrangler login` once) |

## Rules that must not break

1. **The server is authoritative.** Phones only send positions and intents (tag, ability, power-up).
   Pickups, banking, tags, scores and timers are all decided in `shared/src/engine.ts` on the server.
2. **Fog of war is enforced on the server.** `Match.viewFor(playerId)` builds a per-role snapshot, and
   `GameRoom.shouldReceive` filters events. A Runner must never receive the Hunter's exact position
   (except during a camping reveal or that Runner's own Spyglass). In Heist, Hunters (and the TV) must not get the
   bank, a vault before its crack alert, or the reboot point before a reboot alert. The Hunter must not get a public treasure's position before
   `revealAt`, and must not get other Runners' `collected` events (they would leak positions). Runners see each
   other live (`runnersLive`); the Hunter and the TV view must not. Runners must not be able to tell the
   Hunter's Bait from real gold.
   `scripts/sim.ts` checks this on every snapshot; run it after touching `viewFor` or event routing.
3. **Every tunable number lives in `shared/src/config.ts` (`RULES`).** Never hard-code a rule value
   elsewhere. Times there are seconds at real speed; the engine scales them with `settings.timeScale`
   via `this.s(sec)`, so tests and demos can run a whole match in seconds.
4. **Treasure, Vaults and zone centres spawn only on public walkable paths** when path data is available
   (`setPaths` / `pickPath` in the engine, `server/src/paths.ts`). The user asked for this after field
   testing: loot on private property is unreachable. Keep it that way and keep the random fallback.
5. **The engine stays pure.** No `Date.now()` defaults inside logic that tests need to control (methods
   take `now`), no network, and randomness comes from `this.rng` (seeded `mulberry32` in tests).
6. **Safety copy stays:** play in parks and open spaces, never on roads; tags are a light touch.

## How to verify a change

- Engine or rules: `npm test`, then `npm run sim` against a local server.
- Server: `npm run dev`, `npm run sim`, and the dry-run bundle above.
- App/UI: app type check, then `npm run shots` and **look at the PNGs** (Read them). The map only
  renders in headless Edge with the SwiftShader flags already in `scripts/shots.ts`.
- After deploying: hit `/api/health`, then run `npm run sim -- https://treasure-rush.tr-server.workers.dev 4 0.2`.

## Environment notes (original dev machine: Windows 11, Git Bash + PowerShell, Node 24)

- **The C: drive is almost full.** npm cache, temp files and wrangler logs are redirected to D: by
  `/d/my_code/.cache/env.sh` (outside the repo). Source it before npm/npx commands on that machine:
  `source /d/my_code/.cache/env.sh`.
- **Do not set `XDG_CONFIG_HOME` when deploying.** The wrangler OAuth login lives in
  `%APPDATA%\xdg.config\.wrangler`; overriding it makes wrangler demand `CLOUDFLARE_API_TOKEN`.
- `scripts/shots.ts` hard-codes the Edge path `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`.
- A brand-new `workers.dev` subdomain takes a few minutes to get its TLS certificate (handshake errors until then).
- Phones only allow GPS over HTTPS: test real phones against the deployed URL, not the LAN dev server.

## Working agreements with the user

- Deploying is outward-facing: deploy only when the user says "deploy" (each time).
- Commit with a clear message; there is no git remote, branch is `master`.
- Do not change game balance (rule values) without asking; propose the change and the reason.
- The user tests on an iPhone (Safari) outdoors. Field feedback beats bot results.

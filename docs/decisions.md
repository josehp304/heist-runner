# Decisions, history and open issues

Read this before re-litigating a design choice. Add to it when you make a non-obvious decision.

## Key decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| **Web app (PWA), not native** | Hackathon: nothing to install, works on iPhone and Android from a QR code, one codebase | React Native/Expo (store installs, slower iteration) |
| **Cloudflare Workers + one Durable Object per room** | Free tier, global, WebSockets with hibernation, one authoritative process per room with built-in storage; one `wrangler deploy` | Node server on a VPS (hosting, TLS), Firebase/Supabase realtime (fog of war needs a trusted server) |
| **Server-authoritative engine shared with tests** | Fair play (no client can grant itself points), and the whole game can be tested and simulated without phones | Client-side logic with sync |
| **Fog of war filtered on the server** (`viewFor`) | A Runner's phone must never hold the Hunter's position, or the game can be cheated with dev tools | Filtering in the UI |
| **All rule numbers in `RULES`** + `timeScale` | Tuning in one file; tests/demos run a 10-minute match in seconds | Constants spread through code |
| **Same Worker serves the app and the API** | One URL, one deploy, no CORS in production | Separate Pages project |
| **MapLibre + OpenFreeMap tiles** | Free, no API key, good dark style | Google Maps/Mapbox (keys, billing) |
| **All sound synthesised with Web Audio** (`app/src/lib/fx.ts`) | No audio assets to make or load; tiny bundle | Sound files |
| **Haptics:** Vibration API on Android, the hidden `<input type="checkbox" switch>` tick on iOS 18+ | iOS Safari has no Vibration API | None available on iOS |
| **Profile, XP, streak and quests in localStorage** | No accounts needed for a hackathon | Server accounts |
| **Identity = random `deviceId` per browser profile** | Rejoin after reconnects/reloads without login; several browser windows = several players for testing | Accounts |
| **Spawns only on public walkable paths** (added 2026-12-10 after field testing) | The user found treasure and Vaults on private property they could not enter | Random points in the circle (the original behaviour, now only a fallback) |
| **Paths read from OpenFreeMap vector tiles**, not Overpass | Public Overpass servers were unreliable in testing (connect timeouts, HTTP 504, HTTP 200 with an HTML error page, 21 s for one answer). Tiles: 0.2–0.6 s from the same CDN the map already uses | Overpass API (tried first, removed), client-side extraction from rendered tiles (host's map may not have the area loaded) |
| **Power-ups round 2** (added 2026-12-10 at the user's request): Barricade, Flare, Adrenaline, Spyglass, Jammer, Quick Bank for Runners; Bait, Lockdown, Tracker for the Hunter via Hunter-only crates; Runners see each other live | More strategy and sabotage, and the Hunter gets reasons to run (crates). Barricade penalty 1000 and "scores can go negative" were the user's call | Physical blocking (impossible in a GPS game), hidden barricades (unfair at −1000) |
| **Barricade crossing uses hysteresis + intersection + 2-fix confirmation** | Phone GPS jitters 10–25 m; a naive "which side of the line" check would fine people standing still | Simple side flip test |
| **Bait rigs an existing coin instead of dropping a new one** | A review found that a new coin always gives itself away: the coin count goes one over the usual number, it is the only new id with no pickup, and it can sit where real gold never spawns. Rigging changes nothing a Runner receives; rigged coins still count towards the usual number | A new fake gold coin at the tapped spot (built first, then replaced) |
| **Barricade penalties reach the public score only at the next ping** | Scores are public; a −1000 drop at the moment of crossing pins the victim (even the Hunter) to a known 15 m line | Immediate public score |
| **Lockdown lets the Hunter pick the Vault** | "Nearest Vault to the Hunter" would leak the Hunter's position | Nearest Vault |
| **Barricade hits are told only to the victim and the owner, never the feed** | The feed goes to everyone; a hit pins the victim to a known line | Public feed line |
| **Spyglass is a second exception to "Runners never get the Hunter's position"** | The user asked for all suggested power-ups; it is short (8 s), personal, and from a random box | No Spyglass |
| **Tertiary roads count as walkable** | Many quiet streets in India are tagged tertiary; sidewalks are often not mapped separately | Paths-only (too sparse in many neighbourhoods) |

## History

- **2026-12-10 (overnight build, 03:00–09:30 IST):** scaffold, engine with tests, server, phone app,
  simulator, screenshot runner, TV view, share card, streak screen, music, compass chips. Full log:
  `docs/history/2026-12-10-overnight-build.md`.
- **2026-12-10 ~09:55:** first deploy to `treasure-rush.tr-server.workers.dev`. A bot match against
  production passed.
- **2026-12-10 ~10:05:** field test on an iPhone. Feedback: loot spawned off-road on private property.
  Fixed the same morning with public-path spawning (commit "Spawn treasure, vaults and zone centres only on
  public walkable paths") and redeployed. Verified on production: 11/11 items on paths.

- **2026-12-10 ~10:40–11:15:** promo video (`video/`, Remotion) made from a real captured match. Capturing it
  exposed two bugs, both fixed: (1) all three Vaults could end up outside the shrunken zone, so nobody could bank
  late in the match (the "first Vault in the final circle" logic used rejection sampling and could silently fail).
  Vault 1 is now always placed inside the final circle and Vault 2 inside the second-to-last, with a test over 40
  seeds × 3 sizes. (2) The Hunter's bottom bar overflowed on a 390 px screen (Tag button cut off) after an
  earlier label fix; Points and Rank are now one stat ("Rank #N" as the label).

## Known issues and limits

- **Barricades are only 10–15 m long**, so at the default map zoom the line is a few pixels; the app draws a
  fixed-size striped bar turned to the line's direction on top of the true-scale line. A barricade owner learns
  roughly where a Hunter is when the Hunter crashes into it (accepted: it is the reward for a good trap).
- **The power-up odds and numbers are untested outdoors** (crate every 120 s, 60% power-up boxes, −1000).
- **Hunter balance is unproven.** In bot matches the Hunter finishes mid-table (5th of 7, about 450 points)
  because bots collect much faster than people. If real matches show the Hunter rarely wins, raise
  `tagBonus` (30 → 60) or `tagStealFraction`. **Ask the user before changing balance.**
- **Path data is only as good as OpenStreetMap.** A private path that is not tagged private (for example
  inside a government compound) can still get treasure.
- **The server has no tsconfig**, so it is not type-checked; wrangler bundles it with esbuild. Check it with
  `npx wrangler deploy --dry-run --outdir <tmp>` in `server/`.
- **The production JS bundle is ~1.5 MB (430 KB gzipped)**, mostly MapLibre. Not code-split yet.
- **Headless screenshots show 0 points and 0 m** because simulated key presses don't move players far. This
  is a test artifact; the engine's stats are covered by tests and the simulator.
- **Duplicated rule values in the UI:** the lobby size buttons hard-code "200 m / 300 m / 450 m"
  (`app/src/screens/Lobby.tsx`) and the How-to-play sheet (`app/src/components/Rules.tsx`) states rule
  numbers in text. Update them when `RULES` changes (or switch them to read `RULES`).
- **Reduce Motion is only partly respected:** the CSS rule in `app/src/styles.css` stops CSS animations,
  but Motion (`motion/react`) springs don't check `prefers-reduced-motion` yet.
- **XP/streak live on the device**: clearing site data resets them; no cross-device sync.
- **Early commits use the placeholder author** "Treasure Rush <dev@localhost>" (git had no identity
  configured at the time).
- **Leagues** (from the original pitch) were not built.

## Open questions / backlog ideas

- Tune pickup (12–25 m) and tag (25 m) distances from real outdoor GPS data.
- Server-side accounts so XP and streaks follow the player across devices.
- Code-split MapLibre to speed up first load.
- A spectator-friendly replay or heat map of the match for the TV view.
- Let the host pick the arena centre on the map instead of using their own position.

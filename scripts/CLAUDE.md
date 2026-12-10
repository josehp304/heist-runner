# scripts/: test and capture tools (run with tsx from the repo root)

## `sim.ts`: full bot match over real WebSockets

```bash
npm run sim -- [server=http://localhost:8787] [runners=4] [timeScale=0.25]
npm run sim -- https://treasure-rush.tr-server.workers.dev 4 0.2   # against production
```

Creates a room and connects `runners + 1` simulated phones (Bot0 is the host). It starts a `quick` match
on a small arena at the given `timeScale`; the server picks one bot as the Hunter. Bots walk at 6 m/s:
Runners head for treasure and bank at Vaults, and the Hunter chases the latest ping and tags in range.
The bots start in Bengaluru, and the host bot's position triggers the public-path lookup like a real host's. It prints progress every 10 s, then the results table
and event counts. It **asserts fog of war on every snapshot** (Runners never get the Hunter's exact position
outside a reveal; the Hunter never gets a public treasure early) and checks that every player receives the
same results. It exits non-zero on a violation. `timeScale 0.25` turns a 10-minute match into about 2.5 minutes.

Run it after any change to the engine, `viewFor`, event routing or the server.

## `shots.ts`: screenshot run in headless Edge

```bash
npm run dev      # in another terminal: server :8787 + app :5173
npm run shots    # optional arg: app URL (default http://localhost:5173)
```

Three phones (390×844, Asha/Ben/Chi with seeded profiles) and a TV view (1440×860) play a whole match at
`timeScale 0.3`: onboarding, home, lobby, how-to-play, role reveals, head start, HUDs, ping, tag sheet,
zone warning, streak, results, TV lobby/live/results. Output goes to `screenshots/NN-name.png`. It waits on
events (ping marker, zone warning text, podium), not fixed sleeps.

- Needs Microsoft Edge at `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` (`EDGE` constant).
- Launches with `--use-angle=swiftshader --enable-unsafe-swiftshader` so WebGL (the map) renders headless.
- Mutes sound (`tr-muted`) and uses the dev-only `window.__trSend` hook to set `timeScale`.
- Scores show 0 because simulated key presses barely move the players; that is expected.
- **Look at the PNGs after running it** (the Read tool shows images). Most UI bugs only show up there.

There is no committed script for the share card (`screenshots/17-share-card.png`). It was rendered by calling
`shareResultCard` from `app/src/lib/shareCard.ts` in a page with `navigator.canShare` stubbed out, then
capturing the download.

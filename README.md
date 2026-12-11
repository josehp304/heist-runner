# Heist Runner

**A real-world GPS chase game that turns any park into a workout.** Runners crack vaults and carry the loot
across the park, Hunters chase them down in real life, and every match ends with your distance, sprints, top
speed and calories. No app to install: it runs in the phone's browser.

[![Heist Runner teaser: watch the full video](media/heist-teaser-highlights.gif)](media/heist-runner-heist-teaser.mp4)

▶ **[Watch the Heist teaser (30 s, with sound)](media/heist-runner-heist-teaser.mp4)** ·
[Watch the original teaser](media/heist-runner-teaser.mp4)

**Play it:** https://treasure-rush.tr-server.workers.dev (the address keeps the game's earlier name so existing
links and QR codes keep working).

---

## Try it in two minutes

1. Open the link on **two or more phones** in a park or open space.
2. One player taps **Create a room**. The others scan the QR code or type the 4-letter code.
3. The host picks **Classic** (everyone for themselves) or **Heist** (team play) and taps **Start**.

**Alone?** Tap **Practice** on the home screen for a solo match against a bot Hunter.
**On a laptop?** **Demo movement** turns on automatically: move with the arrow keys or WASD, or click the map to walk.

## How it gets people moving

Heist Runner is built so that the fun parts are the parts that make you move.

- **You can only play by moving.** Treasure, Vaults and the bank are spread across the park, so walking and
  running is the only way to score. The play area also shrinks three times, which keeps everyone on the move to
  the very end.
- **It works like interval training without feeling like it.** Every 60 seconds a ping shows the Runners to the
  Hunter. Runners walk and jog between pings, then sprint when a Hunter closes in or a ping lands. In the last
  minute pings come every 30 seconds. Chasing and escaping gives you short, hard bursts with recovery in
  between.
- **Every match is a measured workout.** The results screen shows distance, number of sprints, top speed and
  estimated calories:
  - Distance only counts steps taken on foot.
  - A sprint counts from 3 m/s, about 11 km/h.
  - Calories are estimated at about 65 kcal per km.

  A standard match is 10 minutes plus a 45-second head start. At about 1 km per match, that's around 65 kcal.
- **Players have reasons to come back.** You earn XP and levels, and a daily streak gets one free missed day per
  week. Three daily quests are shared by everyone, for example "walk 1 km", "bank 300" or "tag 3 as Hunter".
  Results come as an image you can share.
- **It's social.** It works with 2 to 12 players. In Heist mode a team wins or loses together, so friends cover
  for each other and run as a crew. A TV or projector view lets a group or class watch live.
- **Everyone exercises, whatever their pace.**
  - Runners can walk and still play well: choosing your route and timing matters as much as speed.
  - Hunters run too. They chase alarms, bag carriers and their own crates.
  - Tags are a light touch.
- **You can't cheat by driving.** Moving faster than 7 m/s for 5 seconds marks you as in a vehicle: no pickups,
  no tags, and that distance doesn't count. GPS jumps are ignored. The server decides every pickup and tag.

## Game rules

The full rule book, with every number, is in [`docs/game-rules.md`](docs/game-rules.md).

### Classic: everyone for themselves (one Hunter, or two with 9+ players)

- **Collect:** walk over coins to grab them: bronze 10, silver 25, gold 50. A mystery box drops every 2 minutes,
  holding points or a power-up.
- **Bank:** loot in your bag is at risk until you stand in a Vault for 3 seconds to bank it.
- **The Hunter can't see you.** Runners only see a red circle somewhere around the Hunter, and a heartbeat warns
  you when they're within 35 m. The Hunter sees every Runner only on the **ping every 60 seconds**.
- **Tag:** the Hunter touches a Runner in real life, then taps Tag. The server checks they're within 25 m, and the
  Hunter steals half of that Runner's bag.
- **Shrinking zone:** the play area shrinks at 3:00, 6:00 and 8:30. Outside it you lose loot and the Hunter sees
  you live.
- **Frenzy:** the last minute is worth double, with pings every 30 seconds.
- **Winning:** your score is what you banked plus half of what's still in your bag.
- **Power-ups**, for example:
  - Shield, Ghost (hidden from a ping), Decoy (a fake ping position)
  - Barricades you draw on the map; crossing someone's barricade costs points
  - Spyglass (see the Hunter for 8 seconds), Jammer (blocks the Hunter's Scan)
  - Hunter power-ups from crates: Bait, Lockdown, Tracker

### Heist: Runners vs Hunters (team play)

- **Teams:** the host picks how many Hunters there are, and teams stay fixed for the round.
- **Crack a vault:** Runners can see the three vaults; Hunters can't. Stand inside one and hold for **10 seconds**
  to crack it. Starting a crack **sets off an alarm** and shows that vault to the Hunters.
- **Grab the bag:** a cracked vault drops a bag. Whoever carries it is **shown live to every Hunter**.
- **Bank one bag and your whole team wins.** The bank is hidden from the Hunters.
- **Tags put you out:** a tagged Runner is out, and their bag drops for a teammate to pick up and keep running.
- **Reboot:** a teammate holds the reboot point for 10 seconds to bring back one Runner. This also alerts the
  Hunters, and each Runner can be rebooted only once.
- **Hunters win** by catching every Runner, by running out the clock, or when no vault can still be cracked. Each
  shrink closes one vault.
- **Power-ups:** every Runner starts with one: Shield, Ghost, Decoy, Barricade (it freezes a Hunter who crosses
  it), Jammer or Spyglass.

### Safety

The game tells players to play in parks and open spaces, never on roads, and that a tag is a light touch.

- **Where things spawn:** treasure, vaults and the zone's centre only appear on **public walkable paths** read
  from OpenStreetMap. Private ways, driveways, tunnels and fast roads are left out.
- **Reporting unreachable spots:** if something still lands somewhere you can't reach, any player within 60 m can
  report it and the server moves it to another public path.

## Questions judges ask

**What problem does it solve?**
Plenty of people want to exercise, but runs and gym sessions feel like chores, so they skip them. Heist Runner
makes the workout a side effect of a game you want to win, played with friends, in places people already have:
local parks.

**Who is it for?**
Friend groups, families, students and PE classes, office teams and run clubs: anyone with a phone and a park. You
need no equipment, no sign-up and no app store.

**What's new about it?**
- **Hidden information outdoors.** You can't see the Hunter, and the Hunter only gets a ping every minute. That
  turns a park into a game of hide-and-seek and strategy, not just a race.
- **A team heist with real stakes:** alarms give away vaults, the bag carrier is exposed, a teammate can grab a
  dropped bag, and caught players can be rebooted.
- **Spawns only on public paths.** Real map data puts loot only where people can legally and safely walk.
- **Nothing to install.** It's a web app: one link or QR code and you're playing.

**How do you stop cheating?**
- The server runs the game: phones only send positions and intents, and the server decides every pickup, tag and
  score.
- The server enforces the hidden information (fog of war): a Runner's phone is never sent the Hunter's exact
  position, so it can't be read out of the app.
- Vehicle detection and a GPS jump filter block driving and spoofed jumps.

**What about privacy?**
- No accounts and no sign-up: just a display name and a random device id.
- Your location goes only to the game server while you're in a room, and it's kept with that room's match state.
- XP, streaks and quests are stored on your phone.

**Does it scale, and what does it cost?**
- Each room is a single Cloudflare Durable Object, and one Worker serves both the app and the game server.
- It runs on Cloudflare's free tier.
- The map tiles come from OpenFreeMap, which needs no API key.

**How was it tested?**
- 57 automated engine tests.
- Bot matches over real network connections that check the hidden-information rules on every update, in both
  modes.
- Headless screenshot runs of whole matches with three phones and a TV.
- Field tests outdoors on an iPhone. Field feedback led to the public-path spawning and to reporting unreachable
  spots.

**What's next?**
- Accounts, so XP and streaks follow you across devices.
- Leagues and seasons.
- Export to Apple Health and Google Fit.
- Tuning the game balance from real outdoor matches.
- Letting the host pick the arena on the map.

---

## Run it locally

```bash
npm install
npm run dev          # game server on :8787 + app on :5173
```

Open http://localhost:5173. Each browser window (or private window) is a separate player, so you can play a match
on one computer. Phones only allow GPS over HTTPS, so test phones against the deployed URL or through an HTTPS
tunnel.

## Deploy (free, one command)

One Cloudflare Worker serves both the app and the game server.

```bash
npx wrangler login   # once
npm run deploy       # builds the app and deploys the Worker
```

## Tests and tools

```bash
npm test                                             # 57 engine tests (zone, pings, fog of war, tags, Heist, power-ups…)
npm run sim -- http://127.0.0.1:8787 4 0.25          # 4 bot Runners + a bot Hunter play a full Classic match
npm run sim -- http://127.0.0.1:8787 4 0.2 heist 1   # the same in Heist mode, 1 Hunter
npm run shots                                        # 3 headless phones play a match and save screenshots/ (needs Edge)
npx tsx scripts/heist-shots.ts                       # scripted Heist match → screenshots/heist-*.png
```

`sim` compresses a 10-minute match into about 2.5 minutes. It checks the fog-of-war rules on every update and that
every player gets the same results.

## How it works

```
phone (React PWA) ──WebSocket──> Worker ──> GameRoom Durable Object (one per room)
   GPS → smoothed position          routes        authoritative match engine, 5 Hz tick
   map, HUD, sound, haptics         /ws/CODE      per-role snapshot filter (fog of war)
                                                  state saved every 5 s
```

- `shared/src/engine.ts` contains every rule. The same code runs on the server and in the tests.
- `shared/src/config.ts` holds every number from the rule book, so tuning means changing one file.
- Spawn points come from public walkable ways in the same OpenFreeMap tiles the map draws
  (`server/src/paths.ts`). If that lookup fails, spawning falls back to random points.

```
shared/   game engine, rules config, types, tests
server/   Cloudflare Worker + GameRoom Durable Object
app/      React + Vite phone app (MapLibre + OpenFreeMap, Motion, Web Audio)
scripts/  sim.ts (bot match), shots.ts / heist-shots.ts (screenshot runs)
video/    the teasers (Remotion, illustrated in code; soundtrack synthesised in code)
media/    teaser videos and the README preview
```

**Stack:** React 19, Vite 8, MapLibre GL with OpenFreeMap tiles (no API key), Motion, and Cloudflare Workers with
Durable Objects. Every in-game sound is generated in code with Web Audio. The teasers are drawn and animated in
code with Remotion, with the voice-over from ElevenLabs.

## Documentation

| File | For |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Start here (agents and developers): layout, commands, invariants, environment notes |
| [`docs/game-rules.md`](docs/game-rules.md) | Every rule as implemented, with its config key |
| [`docs/architecture.md`](docs/architecture.md) | Engine, server, app, wire protocol, fog of war, public-path spawning |
| [`docs/decisions.md`](docs/decisions.md) | Why things are built this way, history, known issues, backlog |
| `shared/` `server/` `app/` `scripts/` `video/` → `CLAUDE.md` | Folder guides |
| [`docs/history/`](docs/history/) | Dated build reports |

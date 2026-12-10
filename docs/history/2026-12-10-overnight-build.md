> Historical snapshot written at the end of the overnight build (10 Dec 2026, about 09:30 IST). Some items here were
> superseded later the same day (deployment, public-path spawning). For the current state see `CLAUDE.md` and `docs/`.

# Overnight build report — Treasure Rush

Work ran 3:02–6:30 AM IST, 10 Dec 2026. Everything is committed in git (`git log --oneline`).

## Status: playable end to end

A full match works from start to finish: create a room → others join by code or QR → Hunter reveal → 45 s head start → pings, public treasure, shrinking zone, tags, banking, Frenzy → results with XP, streak and quests → rematch.

| Check | Result |
| --- | --- |
| Engine tests | **20 / 20 pass** (`npm test`) |
| Bot match over WebSockets, 5 players | Pass: all phases, 3 zone shrinks, fog of war held on every snapshot, identical results for all players |
| Bot match over WebSockets, 7 players | Pass: 70 pings, 49 tag events, fog of war held; Hunter finished 5th of 7 with 7 tags |
| 3 headless phones in Edge, full match | Pass: screenshots in `screenshots/` |
| Production build served by the Worker (one origin) | Pass: app and API both on `:8787` |
| App type check | Pass |

## What was built

**Game server** (`server/`, `shared/`)
- Cloudflare Worker + one Durable Object per room. A 5 Hz authoritative tick, snapshots 2.5 times a second, state saved every 5 s, reconnects keep your slot.
- Every rule from the rule book: Hunter selection (random, or Series rotation where everyone hunts), head-start lock, 3-stage shrinking zone with a 30 s preview, pings every 60 s (30 s in Frenzy), leader crown, red circle with random offset refreshed every 15 s, heartbeat within 35 m, public treasure with the 15 s Hunter delay, tagging (25 m server check, 50% steal, leader bounty, 30 s shield, 90 s re-tag cooldown), Vault banking with stay limit and camping reveal, outside-zone drain and live reveal, Scan and Silent step for the Hunter, Ghost / Decoy / Magnet / Shield power-ups for Runners, speed and GPS-jump anti-cheat, disconnected Hunter replacement, results and awards.
- **Fog of war on the server:** each phone gets only what its role may see. The simulator checks this on every snapshot.
- A Practice mode with a bot Hunter, so one person can play.

**Phone app** (`app/`)
- Screens: onboarding (3 cards + name and colour), Home (level, streak, daily quests), Lobby (big code, QR, live player list, arena and mode settings, How to play sheet), in-game HUD, Results (podium, awards, workout card, XP fill, quests, rematch, share).
- Map: MapLibre + OpenFreeMap dark style. Glowing zone with darkened outside area, dashed next-zone circle, red Hunter circle, sonar ping markers with names and the leader crown, public-treasure light beam, Vault rings, bobbing treasure markers.
- Motion: spring transitions, 3D press buttons, role-reveal card flip, 3-2-1 start countdown, collect pops, bag bump, screen shake on tag, heartbeat vignette, Frenzy glow, confetti, rolling counters. All of it respects Reduce Motion.
- Sound: every effect is generated with Web Audio (collect chime that rises with combos, bank ka-ching, sonar ping, heartbeat, tag hit, zone alarm, Frenzy, countdown). No audio files.
- Haptics: Vibration API on Android; the hidden `switch` checkbox tick on iOS 18+.
- Screen Wake Lock during matches.
- **TV / projector view** (`/?tv=CODE`, linked from the lobby): a big QR code to join, then a live arena map, leaderboard and event banners, then the winner. It's read-only and gets the same safe view a Runner gets, so it never shows the Hunter's exact position.
- Results extras: a share image (1080×1350 card with rank, points and workout stats, sent through the phone's share menu) and a streak celebration screen.
- In-game extras: compass chips pointing to the nearest treasure (and to the nearest Vault while you're carrying loot), a Tag button that pulses when a Runner is in range, and light background music that speeds up in Frenzy.
- Demo movement: arrow keys / WASD or tap-to-walk, for indoor demos.

## To do when you're up (in order)

1. **Deploy (about 5 min):** run `! npx wrangler login`, then tell me to deploy. It's `npm run deploy` and gives you `https://treasure-rush.<you>.workers.dev`.
2. **Phone test (about 15 min):** open the URL on two phones, outdoors, in a real match with Demo movement off. Watch GPS accuracy, the pickup radius and whether the tag distance feels fair.
3. **Tune numbers** in `shared/src/config.ts` from what you see (the comments name each rule).

## Known issues and decisions for you

- **Hunter scores run low in bot matches.** Bots pick up treasure far faster than people do, so Runners hit about 900 against the Hunter's about 130. Watch it in the real test. If the Hunter rarely wins, raise `tagBonus` (30 → 60) or the steal fraction. That's a rule change, so I didn't make it without you.
- **Your C: drive is full** (0–5 MB free). Everything here uses D: (npm cache, temp and logs under `D:\my_code\.cache`). Other apps on C: may misbehave until you free space. I only deleted npm log files that this session had created.
- Git commits use the placeholder author "Treasure Rush <dev@localhost>" because git has no identity configured. You can amend them with your own name if you like.
- The production JS bundle is 1.5 MB (430 KB gzipped), mostly MapLibre. It's fine on 4G. It could be code-split later.
- Leagues were left out.
- The `window.__trSend` hook exists only in dev builds (used for fast-forward testing).

## Screenshots

`screenshots/01-onboarding.png` … `17-share-card.png`: onboarding, home, lobby, how-to-play, role reveals, Hunter head start, Runner and Hunter HUDs, ping view, tag sheet, zone shrink warning, streak screen, results, TV view (lobby, live, results), share card.

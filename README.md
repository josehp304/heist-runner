<div align="center">

# 🏃‍♀️💰 Heist Runner

**Turn any park into a heist, and a workout.**
Crack vaults, run the loot to the bank, and don't get caught by the Hunters. Real streets, real sprints, right in your phone's browser.

[**▶ Play now**](https://treasure-rush.tr-server.workers.dev) · [**Watch the teaser**](media/heist-runner-heist-teaser.mp4) · [**See it played for real**](media/field-test-night-heist.mp4)

[![Heist Runner teaser](media/heist-teaser-highlights.gif)](media/heist-runner-heist-teaser.mp4)

</div>

---

## 🌃 Played for real, not just in a demo

<table>
<tr>
<td width="320" align="center">
<a href="media/field-test-night-heist.mp4"><img src="media/field-test-highlights.gif" width="300" alt="Field test: a real night run with Heist Runner"></a>
</td>
<td>

**A real night run on real streets.** The live map on the phone, the camera on the road.

- 🔓 Crack a vault, then hold for 10 s while the Hunters get the alarm
- 💰 Grab the bag, and every Hunter can now see you
- 🏦 Sprint for the bank as the distance counts down

[▶ Watch the full clip (42 s)](media/field-test-night-heist.mp4)

</td>
</tr>
</table>

## 📱 What it looks like

<p align="center">
<img src="screenshots/heist-01-lobby.png" width="190" alt="Lobby: pick Heist and the number of Hunters">
<img src="screenshots/06-runner-hud.png" width="190" alt="Runner view: treasure, Vaults and the Hunter's red circle">
<img src="screenshots/heist-10-carrier.png" width="190" alt="Carrying the bag to the bank">
<img src="screenshots/heist-15-results-runner.png" width="190" alt="Team win and workout stats">
</p>

## 💪 Why it's a workout

| | |
|---|---|
| 🗺️ **Moving is how you play** | Loot is spread across the park and the zone shrinks three times. |
| ⏱️ **Natural intervals** | A ping every 60 s exposes you, so you walk, then sprint. That's HIIT without the boredom. |
| 📊 **Every match is measured** | Distance, sprints, top speed and calories, shown after each 10-minute match. |
| 🔥 **Players come back** | XP, levels, a daily streak and daily quests like "walk 1 km". |
| 👯 **Better with friends** | 2–12 players. In Heist mode your team wins or loses together. |
| 🚗 **Driving doesn't count** | Vehicle speeds are detected: no points and no distance. |

## 🎮 Two ways to play

| | 🦹 **Heist** (teams) | 🪙 **Classic** (everyone for themselves) |
|---|---|---|
| **Goal** | Crack a vault, carry the bag to the hidden bank | Grab coins, bank them at a Vault |
| **The catch** | Cracking sets off an alarm, and the bag carrier is shown live to the Hunters | The Hunter sees you only on the 60 s ping |
| **Get tagged** | You're out and the bag drops; a teammate can **reboot** you | The Hunter steals half your bag |
| **Win** | Runners: bank one bag. Hunters: catch everyone, or run out the clock | Highest score after the final whistle |

Every match also has a shrinking zone, power-ups (Shield, Ghost, Jammer, Barricades…) and a double-points final minute in Classic.
Full rules: [`docs/game-rules.md`](docs/game-rules.md).

**🦺 Safety built in:** loot only spawns on public walking paths, never on private land or busy roads. Tags are a light touch, and any spot you can't reach can be reported and moved.

## 🚀 Try it in 2 minutes

1. Open **[the game](https://treasure-rush.tr-server.workers.dev)** on 2+ phones outdoors.
2. **Create a room** and have friends scan the QR code.
3. Pick **Heist** or **Classic** and hit **Start**.

Alone? Tap **Practice** to play against a bot Hunter. On a laptop, move with the arrow keys.

---

<details>
<summary><b>🏆 Questions judges ask</b> (click to open)</summary>

<br>

| Question | Short answer |
|---|---|
| **What problem does it solve?** | Exercise feels like a chore. Here, the workout is a side effect of a game you want to win. |
| **Who is it for?** | Friends, families, schools, office teams, run clubs: anyone with a phone and a park. |
| **What's new?** | A Hunter you can't see, alarms that give away vaults, a bag carrier everyone can track, and loot placed only on real public paths. |
| **Can people cheat?** | The server decides every pickup and tag, never sends the Hunter's position to Runners, and ignores car speeds and GPS jumps. |
| **Privacy?** | No accounts. Location is used only during a match; XP stays on your phone. |
| **Cost and scale?** | Runs on Cloudflare's free tier, with one small server per room. The maps need no API key. |
| **How was it tested?** | 57 automated tests, bot matches that check the rules every update, and real outdoor play (see the clip above). |
| **What's next?** | Accounts and cross-device streaks, leagues, Apple Health / Google Fit export, and balance tuning from real matches. |

</details>

<details>
<summary><b>🛠️ For developers</b> (run, test, deploy, architecture)</summary>

<br>

```bash
npm install
npm run dev                                          # game server :8787 + app :5173
npm test                                             # 57 engine tests
npm run sim -- http://127.0.0.1:8787 4 0.2 heist 1   # bot match with fog-of-war checks (Classic: drop "heist 1")
npm run deploy                                       # one Cloudflare Worker serves app + game server
```

```
phone (React PWA) ──WebSocket──> Cloudflare Worker ──> GameRoom Durable Object (one per room)
                                                       authoritative engine, per-role fog of war
```

| Folder | What's inside |
|---|---|
| `shared/` | Game engine, rules config, tests |
| `server/` | Cloudflare Worker + Durable Object |
| `app/` | React 19 + Vite phone app (MapLibre + OpenFreeMap) |
| `video/` | The teasers, animated in code (Remotion) |
| `media/` | Videos and previews for this page |

**Stack:** React 19, Vite 8, MapLibre GL + OpenFreeMap, Motion, Web Audio (all sounds generated in code), Cloudflare Workers + Durable Objects.
**Docs:** [`CLAUDE.md`](CLAUDE.md) (start here) · [rules](docs/game-rules.md) · [architecture](docs/architecture.md) · [decisions](docs/decisions.md)

</details>

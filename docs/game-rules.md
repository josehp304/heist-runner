# Game rules (as implemented)

This is the rule book exactly as `shared/src/engine.ts` implements it. Numbers in `code` are keys
of `RULES` in `shared/src/config.ts`; change them there, never inline. All times are real-speed
seconds; the engine scales them by `settings.timeScale` (1 = real match).

If you change a rule, update this file in the same commit.

## Roles and modes

- **Runners** collect treasure and bank it. **The Hunter** chases and tags Runners.
- 2–12 players per room (12 is a server limit). With 9 or more players there are **2 Hunters**.
- Modes (`settings.mode`):
  - `quick` (default): a random Hunter each round.
  - `series`: the Hunter role rotates by join order, so everyone hunts once; `total` accumulates across rounds.
  - `practice`: every human is a Runner against a bot Hunter ("Shade Bot") that starts at 85% of the arena radius.
    Works with 1 player.
- Game (`settings.game`): **`classic`** (default; everything below up to "Heist mode") or **`heist`**, a team
  mode described in [Heist mode](#heist-mode). The modes above (`quick`/`series`/`practice`) apply to Classic only.
- The **host** is the first player to join (the room creator). Only the host changes settings, starts and
  starts a rematch. If the host leaves, the next human becomes host. In-game, the host is a normal player.
- Players can exit during a match. If that leaves no Hunters or no Runners in a Heist, the remaining team wins;
  a Heist result records the match as abandoned. In Classic, the match ends when only one human remains.
  If a Classic Hunter exits while at least two humans remain, a connected Runner takes over as Hunter.

If a Vault, Bank, Reboot point, mystery box or Hunter crate is inaccessible, a player within
`locationReportRangeM` 60 m can report it. The server moves it once to another public path when path data
is available, or to a different random point in its valid spawn area. It tries to move it at least
`locationReportMoveMinM` 20 m when the spawn area allows it.

## Arena

- The arena is centred on **the host's position when they press Start**.
- Radius by `settings.size`: `zoneRadii` small 200 m, **medium 300 m (default)**, large 450 m.
- **Spawns use public paths:** treasure, Vaults and each smaller zone's centre are placed on public walkable
  ways (footpaths, park paths, pedestrian streets, tracks, quiet streets) read from OpenStreetMap tiles.
  Excluded: private/no-access/no-foot ways, driveways, parking aisles, tunnels, indoor corridors, and fast
  roads (motorway/trunk/primary/secondary). The lobby shows the lookup status and Start waits for it.
  If the lookup failed, or the host moved more than 120 m since it ran, or fewer than 12 path points fall
  inside the arena, spawns fall back to random points.

## Timeline

| Phase | Length | What happens |
|---|---|---|
| `lobby` | until the host starts | Join by code/QR, pick settings. Needs a GPS fix (and the path lookup to finish) |
| `headstart` | `headStartS` 45 s | Runners scatter. The Hunter's screen is dark and they must stay within `hunterLockM` 30 m of the start, or they are frozen for `hunterEarlyFreezeS` 15 s once the hunt begins (frozen = cannot tag) |
| `playing` | `matchS` 600 s | The hunt. The last `frenzyS` 60 s are Frenzy |
| `ended` | until the host starts a rematch | Results, awards, XP |

## Shrinking zone

- 3 stages (`zoneStages`), times from the start of `playing`:
  0:00–3:00 full radius → 3:00–3:30 shrinks to 66.7% → 6:00–6:30 to 40% → 8:30–9:00 to 20%.
- Each new circle lies inside the previous one. Players get a warning and see the next circle (dashed)
  `zoneWarnS` 30 s before each shrink.
- **Outside the zone:** your bag drains `outsideDrainPerS` 5 points/s, and the Hunter sees you live on the map.
- Treasure that ends up outside the zone disappears and respawns inside. Vaults outside the zone close.
- The Hunter can only tag from inside the zone.

## Treasure

- On the map at all times: `max(minTreasures 8, treasuresPerRunner 3 × runners)` regular pieces.
- Kinds (`kinds`): **bronze 10** (60%), **silver 25** (27%), **gold 50** (13%). Gold spawns near the
  edge of the circle (65–90% of the radius).
- New treasure spawns where the zone is *going* (if a shrink is announced), at least `treasureMinGapM` 40 m
  from every player and 15 m from other treasure.
- **Pickup** is automatic: walk within your pickup radius = your GPS accuracy clamped to
  `pickupMinM` 12 m … `pickupMaxM` 25 m (Magnet doubles it). No pickups while flagged as in a vehicle.
- **Frenzy doubles** every pickup's value.
- **Mystery box** every `mysteryEveryS` 120 s (first one 60 s into the hunt): `mysteryPowerUpChance` 60%
  chance of a Runner power-up, otherwise 0–100 points (steps of 10). You hold at most one power-up.
- **Public treasure**: spawns with every ping, worth `publicValue` 100, lasts `publicLifeS` 45 s.
  Runners see it at once; the Hunter sees it `publicHunterDelayS` 15 s later.

## Bag and Vaults

- Collected treasure goes in your **bag** (`carried`). It is at risk until banked.
- `vaultCount` 3 Vaults. Vault 1 is always inside the final circle and Vault 2 inside the second-to-last
  circle, so banking stays possible to the end; the rest are anywhere inside 75% of the starting radius. They are
  kept `vaultMinGapM` 80 m apart when the circles allow it. Vault radius `vaultRadiusM` 20 m.
- Stand in an open Vault for `bankHoldS` 3 s to bank your whole bag (`banked`, safe forever).
- You may stay at most `vaultMaxStayS` 10 s; then you are locked out of Vaults for `vaultCooldownS` 30 s.
- Inside an open Vault (within the 10 s) you cannot be tagged.
- **Camping:** a Hunter who stays within `vaultCampM` 30 m of an open Vault for `vaultCampS` 20 s is
  revealed to everyone for `campRevealS` 10 s.

## What the Hunter can see

- Everyone sees a **red circle** of radius `redCircleRadiusM` 35 m that contains the Hunter, at a random
  offset. It moves every `redCircleRefreshS` 15 s, or immediately if the Hunter walks out of it.
- Runners within `heartbeatM` 35 m of a Hunter get a **heartbeat** (sound, haptics, red vignette).
- **Runners see each other live** for the whole match (positions of every other Runner). The Hunter and
  the TV view do not.
- **Pings** every `pingEveryS` 60 s (first at 1:00; every `pingEveryFrenzyS` 30 s in Frenzy): every
  Runner's position is shown to the Hunter for `pingVisibleS` 10 s (Runners already see each other live). The **leader** (the Runner with the most
  banked, if above 0) wears a crown.
- Runners who leave the zone are visible to the Hunter live.
- **Scan** (Hunter): an arrow to the nearest Runner for `scanShowS` 5 s; cooldown `scanCooldownS` 120 s.
- **Silent step** (Hunter, once per match): the red circle stops updating for `silentStepS` 30 s.
- The Hunter's tag list shows Runners within 50 m with their distance.

## Tagging

The Hunter touches a Runner in real life, then taps **Tag** and picks the Runner. The server checks:

- the hunt is on; the Hunter is not frozen, not flagged as in a vehicle, and is inside the zone;
- the Runner is not shielded, was not tagged in the last `retagCooldownS` 90 s, and is not safe in a Vault;
- server-side distance between the two ≤ `tagRangeM` 25 m.

On success: the Hunter steals `tagStealFraction` 50% of the Runner's bag (rounded down). Tagging the
leader adds a bounty of `leaderBounty` 25% of the stolen amount. The Hunter scores stolen + bounty +
`tagBonus` 30. The Runner gets a `tagShieldS` 30 s shield and is hidden from the next ping.

## Power-ups

Everyone holds at most one power-up. Using one that needs a target opens a picker; Barricade and Bait are
placed by tapping the map.

### Runners (from mystery boxes, each equally likely)

| Power-up | Effect |
|---|---|
| Ghost | You are left out of the next ping |
| Decoy | The next ping shows you `decoyMinM` 50–`decoyMaxM` 100 m from where you are |
| Magnet | Pickup radius doubled for `magnetS` 30 s |
| Shield | Cannot be tagged for `shieldS` 20 s |
| Barricade | Draw a line anywhere inside the zone (see below) |
| Flare | Pick another Runner: the Hunter sees them live for `flareS` 12 s. The target is told who did it |
| Adrenaline | For `adrenalineS` 30 s, anything you collect while moving at `sprintSpeed` 3 m/s or faster is worth double (stacks with Frenzy) |
| Spyglass | You see the Hunter's exact position for `spyglassS` 8 s (only you) |
| Jammer | Every Hunter's Scan is blocked and their tag list shows names without distances for `jammerS` 20 s |
| Quick Bank | Your next bank needs `quickBankHoldS` 1 s instead of 3 s |

### Barricade

- Tap two points. The line keeps the drawn direction and is `barricadeMinM` 10 to `barricadeMaxM` 15 m long
  (a longer line is trimmed from the first point, a shorter one stretched around its middle). Both points must
  be inside the zone. It lasts `barricadeS` 60 s. One active barricade per player.
- Everyone sees every barricade (yours in gold, others in orange) and gets a warning within
  `barricadeWarnM` 20 m of one that is not theirs.
- **Crossing someone else's barricade costs `barricadePenalty` 1000 points**, from banked points for a
  Runner and from tag points for the Hunter. Scores can go negative. Its owner is immune, and each barricade
  hits a player at most once. The victim sees the loss at once; the public leaderboard shows it only from the
  next ping (a sudden −1000 would tell everyone where the victim is).
- GPS jitter guard: a crossing counts only when you go from at least `barricadeSideM` 8 m on one side to at
  least 8 m on the other, the move passes through the line itself (walking around an end is free), the new
  side is confirmed by two fixes in a row, and the fixes are accurate to `barricadeMaxAccM` 20 m or better.
- Only the victim and the owner are told about a hit (telling others would reveal where the victim is).

### Hunter (from Hunter crates)

A **Hunter crate** appears `hunterCrateFirstS` 90 s into the hunt and again `hunterCrateEveryS` 120 s after
each pickup. Only Hunters see it (with a compass chip). Walking into it with an empty slot gives a random
Hunter power-up. No crates in Practice (the bot does not use power-ups).

| Power-up | Effect |
|---|---|
| Bait | Tap a coin on the map (within `baitPickM` 40 m of the tap) to rig it for `baitLifeS` 120 s. Nothing changes for Runners: same coin, same spot, same count. Whoever grabs it gets no points, is shown live to the Hunter for `baitRevealS` 10 s, and sees a full-screen "It was a trap!" alert. When the time runs out it is a real coin again |
| Lockdown | Pick a Vault: it closes for `lockdownS` 30 s. The last open Vault can never be closed. A Runner banking there is pushed out |
| Tracker | Pick a Runner within `trackerRangeM` 40 m: they appear at their true position in the next `trackerPings` 2 pings, even with Ghost, Decoy or the post-tag hide (those wait for a later ping). The Runner is told |

## Scoring and awards

- **Runner score** = banked + 50% of the bag at the final whistle (can be negative after a barricade
  penalty; XP from score never goes below 0).
- **Hunter score** = points from tags (stolen + bounty + 30 each).
- Ranking: score, then distance. Awards: **Champion** (1st), **Ghost** (Runner tagged the fewest times),
  **Apex Hunter** (best Hunter), **Marathoner** (most distance).
- The live leaderboard shows banked points only (the bag is hidden information).

## Heist mode

`settings.game = 'heist'`. A **Runner team** cracks a vault and carries the loot bag to the bank; a
**Hunter team** eliminates Runners. Keys below are under `RULES.heist`; everything not mentioned here
(arena, zone stages and timings, head start and Hunter lock, red circles, heartbeat, Scan, Silent step,
GPS and vehicle checks, workout stats) works as in Classic.

### Teams

- Needs at least 2 players. The host picks the number of Hunters (`settings.hunters`, accepted 1–11, at
  least `minHunters` 1). At start it is clamped to `players − 1`, so there is always at least one Runner.
  Who hunts is random.
- Teams are fixed for the round: Runners never become Hunters through tags. `settings.mode` is ignored
  (no Practice bot, no Series rotation).
- There is no treasure: no coins, mystery boxes, public treasure, Hunter crates or Classic Vaults.

### Objectives

- **`vaults` 3 vaults**, one per zone stage, so they close one by one: vault 1 lies inside the full arena but
  outside the first smaller circle (it closes at the first shrink, 3:00), vault 2 inside the first but outside
  the second (closes at 6:00), vault 3 inside the second but outside the final circle (closes at 8:30). A vault
  outside the zone is `closed` and cannot be cracked. Vaults are kept apart from each other and from the bank
  (up to `vaultMinGapM` 80 m).
- **One bank** (shared by the team) and **one reboot point**, both inside the final circle so they stay usable
  to the end. The reboot point is placed away from the bank when the circle allows it.
- All objectives spawn on public paths first, random points as the fallback.
- Every objective has radius `objectiveM` 20 m: you act there only while standing inside it.

### Crack, bag, bank

- **Crack:** an active Runner inside a ready vault taps **Crack** (`{t:'heist', action:'crack'}`) and holds for
  `crackS` 10 s, staying inside. Starting a crack **alerts everyone** (`heistAlert` with the vault's position)
  and reveals that vault to the Hunters. Walking out, being eliminated or the vault leaving the zone cancels it
  (`heistCancelled`, to the cracker only). One cracker per vault; a Runner holds one action at a time.
- When the crack finishes (`heistCracked`), a **bag** appears at the vault.
- **Bag:** an active Runner who walks over a loose bag picks it up automatically (pickup radius as for Classic
  treasure: GPS accuracy clamped to 12–25 m, not while flagged as in a vehicle; `bagPicked`). One bag per Runner.
  **The carrier is shown live to everyone**, Hunters included (the bag follows them on the map).
- **Bank:** the carrier reaching the bank (within 20 m) **wins the round for the Runners immediately**. One bag
  banked is enough.

### Elimination and reboot

- A Hunter tag on an active Runner (same checks as Classic: not frozen, not in a vehicle, Hunter inside the
  zone, within `tagRangeM` 25 m, Runner not shielded) **eliminates** them (`eliminated`). There is no steal, no
  re-tag cooldown and no Vault safety in a heist.
- A carrier's bag drops where they were caught (pulled inside 90% of the zone, snapped to a public path within
  `dropSnapM` 20 m when there is one) for a teammate to pick up.
- Eliminated Runners stay Runners but cannot crack, reboot, carry, pick up or use power-ups. They are left out
  of pings, the Hunter's tag list, Scan and the heartbeat.
- **Reboot:** an active Runner inside the reboot point taps **Reboot** (`{t:'heist', action:'reboot'}`) and holds
  `rebootS` 10 s. Starting a reboot alerts everyone (`heistAlert` with the reboot point's position) and reveals the
  reboot point to the Hunters. It brings back **one** eliminated Runner, the one who has been out longest, and
  each Runner can be rebooted **only once** per match. Leaving, being eliminated, or nobody left to reboot
  cancels the hold. A rebooted Runner is shielded for `rebootShieldS` 30 s.

### Winning

| Result | When | `reason` |
|---|---|---|
| Runners win | a carrier reaches the bank | `banked` |
| Hunters win | every Runner is eliminated (instant) | `eliminated` |
| Hunters win | time runs out | `time` |
| Hunters win early | no vault can be cracked any more (all cracked or closed) and no bag was ever made | `noVaults` |

A bag, once made, stays in play (carried or on the ground) until the end, so `noVaults` only happens when no
vault was cracked before the last one closed.

### Visibility

- **Runners** see every vault (with its state: ready, cracking, cracked, closed), the bank, the reboot point,
  every bag, and each teammate's status. They see each other live, as in Classic.
- **Hunters and the TV** see a vault only after a crack started there, the reboot point only after a reboot
  started there, and **never the bank**. They see every bag (a carried bag at its carrier's live position) and
  every Runner's status. Hunters see active Runners at each ping (every `pingEveryS` 60 s, 30 s in Frenzy).
- Runners still never get a Hunter's exact position, except a camping reveal (no Vaults in a heist, so in
  practice only their own Spyglass).

### Power-ups

- Each Runner starts with one random team power-up from `HEIST_POWER_UPS`: Shield, Ghost, Decoy, Barricade,
  Jammer or Spyglass (effects as in Classic). There are no more after that (no mystery boxes). Hunters get none
  (no crates).
- **Barricade in a heist only affects Hunters:** a Hunter who crosses one is **frozen for `barricadeFreezeS`
  15 s** (cannot tag) instead of losing points (`barricadeHit` with `penalty` 0 and `frozenS` 15). Runners pass
  through any barricade freely. Frenzy changes only the ping rate (there is nothing to double).

### Scores (`score`)

No points are carried or banked. Result points (for XP and the results table):

- Runner: `win` 200 if the Runners won + `crack` 50 per vault cracked + `bank` 150 per bag banked + `reboot` 75
  per teammate rebooted.
- Hunter: `win` 200 if the Hunters won + `catch` 75 per elimination.
- `results.heist` = `{ winner, reason, vaultsCracked, bagsBanked, reboots }`; result rows add `cracks`,
  `bagsBanked`, `reboots`.

### Disconnects

A Hunter gone longer than `disconnectGraceS` 60 s is replaced by a connected active Runner (as in Classic). The
new Hunter drops any bag and stops any hold; the absent player joins the Runners **as eliminated** (a teammate
can reboot them). If that leaves no active Runner, the Hunters win (`eliminated`).

## Fair play and GPS

- Fixes with accuracy worse than `maxAccuracyM` 50 m are ignored (the phone already drops > 60 m).
- A jump faster than `maxJumpSpeed` 12 m/s over more than 30 m is treated as a GPS glitch and ignored.
- Sustained speed above `vehicleSpeed` 7 m/s for `vehicleSustainS` 5 s flags you as in a vehicle for 5 s:
  no pickups, no tags, and the distance doesn't count.
- Workout stats: distance counts only on-foot steps under 50 m. A **sprint** starts at `sprintSpeed`
  3 m/s and ends below 2.1 m/s. Top speed is capped at 7 m/s. kcal ≈ km × 65 (`kcalFromMeters`).
- **Disconnects:** a Hunter gone for more than `disconnectGraceS` 60 s mid-match is replaced by the
  connected Runner with the lowest score. New devices cannot join a match in progress; a returning
  device (same `deviceId`) rejoins its slot.

## Progression (client-side, `app/src/lib/profile.ts`, stored in localStorage)

- **XP per match** = score/10 + min(distance, 5000 m)/50 + 10, plus 25 per daily quest completed.
  Level n needs 100·n XP to pass (100, 200, 300…).
- **Streak**: +1 on your first match of the day. Missing one day uses the weekly freeze (one per week);
  missing more resets it to 0.
- **Daily quests**: 3 a day, picked deterministically from the date so friends share them: walk 1 km, bank
  300, grab 2 public treasures, finish untagged, tag 3 as Hunter, play 3 matches.

## Safety

The app tells players to play in parks and open spaces, never on roads, and that a tag is a light touch.
Fast roads are excluded from spawning for the same reason. Keep this copy.

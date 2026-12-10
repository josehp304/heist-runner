# app/: the phone web app (React 19 + Vite 8, PWA)

Mobile-first web app. Players open it from a link or QR code; it must work in iOS Safari and Android Chrome.
It shows state from the server and sends intents. **It never decides game outcomes** (see the root `CLAUDE.md`).

## File map

| Path | What it is |
|---|---|
| `src/main.tsx` | React root |
| `src/App.tsx` | Top-level routing: `?tv=CODE` → `TV`; otherwise onboarding → home → room. Keeps the URL as `/?room=CODE` while in a room, unlocks audio on the first tap |
| `src/screens/Home.tsx` | `Onboarding` (3 cards, name and colour) and `Home` (level, streak, daily quests, Create / Join by code / Practice) |
| `src/screens/Room.tsx` | Owns the `GameSocket` and `LocationSource`, holds the latest `Snapshot`, turns events into toasts/sound/haptics, runs the heartbeat loop and match music, applies XP when results arrive, and picks the screen by phase |
| `src/screens/Lobby.tsx` | Room code, QR, player list, host settings (arena size, mode), How to play, TV link, Demo movement toggle, path-lookup status, Start / I'm ready |
| `src/screens/Game.tsx` | In-match HUD: top bar (time, banked/stolen, next ping), banners, map, feed, compass chips (nearest treasure / Vault), bottom dock (bag, rank, power-up; Hunter: Scan, Silent step, Tag), tag sheet, role reveal card, 3-2-1 countdown, heartbeat vignette, Frenzy glow, screen wake lock |
| `src/screens/Results.tsx` | Podium, awards, workout card, XP bar, quests, streak celebration overlay, share image, Rematch (host) / Leave |
| `src/screens/TV.tsx` | Projector view (`/?tv=CODE`): QR + code in the lobby, live map (fits the zone) + leaderboard + event banners, winner screen |
| `src/components/GameMap.tsx` | MapLibre map: flat light base map (`lib/mapTheme.ts`), zone ring + tinted outside, dashed next zone, red circles, ping markers, treasure/Vault/public-treasure markers, own position; `follow` and `fitZone` camera modes |
| `src/components/bits.tsx` | `Pip` (mascot SVG), `Avatar`, `Counter` (rolling number), `Confetti`, `fmtTime` |
| `src/components/Rules.tsx` | How-to-play bottom sheet. **Keep in sync with `docs/game-rules.md`** |
| `src/lib/net.ts` | `SERVER_URL`, `createRoom`, `roomExists`, `GameSocket` (reconnect with backoff, re-join, server clock offset via `sync`) |
| `src/lib/location.ts` | `LocationSource`: `gps` (watchPosition, drops > 60 m, accuracy-weighted smoothing) or `practice` (Demo movement: arrow keys/WASD or tap-to-walk). `DEFAULT_START` is a Bengaluru park used when there is no GPS |
| `src/lib/profile.ts` | localStorage profile (`tr-profile-v1`): deviceId, name, colour, XP/levels, streak with weekly freeze, daily quests, `applyMatch` |
| `src/lib/fx.ts` | Synthesised sounds (`sfx.*`), match music (`startMusic`/`stopMusic`), haptics (`haptic()`), mute state (`tr-muted`) |
| `src/lib/shareCard.ts` | Draws a 1080×1350 result card on a canvas; Web Share with the file, or a download |
| `src/styles.css` | All styling (one global stylesheet, no CSS framework) |
| `public/` | `favicon.svg`, `manifest.webmanifest` (standalone PWA, white theme) |
| `vite.config.ts` | React plugin, `@shared` alias → `../shared/src`, dev server on :5173 with `host: true` |

## Design language

- Playful and bright, like a casual mobile game: green and white, rounded **Nunito** (Google Fonts), chunky
  "3D" buttons (`.btn` with a darker bottom edge `--edge`), springy motion, a mascot (Pip the fox).
  Style inspiration only: no third-party assets, logos or wording.
- Tokens on `:root` in `styles.css` (use `var(--…)` in inline styles; never hard-code a colour in a screen):
  - `--green` #58CC02 (primary, Runner team, success, zone), `--green-edge` #46A302, `--green-soft` #D7FFB8, `--green-ink` #2B7A00
  - `--blue` #1CB0F6 (info, pings, pickup radius), `--red` #FF4B4B (Hunter, danger), `--yellow` #FFC800
    (treasure, gold, points, podium #1), `--purple` #CE82FF (mystery, alerts, power-ups, XP), `--orange` #FF9600
    (streak, barricades). Each has `-edge` (button depth) and most have `-soft` (chip/tint fill).
  - Neutrals: `--text` #4B4B4B, `--text-2` #777777 (secondary), `--text-3` #AFAFAF (eyebrows/disabled),
    `--line` #E5E5E5 / `--line-2` #D7D7D7 (borders), `--bg` #FFFFFF, `--bg-2` #F7F7F7 (subtle fills), `--track` (bar tracks).
  - Old names (`--gold`, `--mint`, `--crimson`, `--violet`, `--sky`, `--cream`, `--ink`) are aliases onto the new palette.
- Every screen is white (`--bg`), the lobby and the TV page included; the base map is light (`lib/mapTheme.ts`).
  The Hunter's head-start "eyes closed" screen is the one deliberate dark surface.
- House style: cards are white with `2px solid var(--line)` and a 4px bottom border, radius 16–20px, no drop
  shadow; panels over the map (`.glass`, HUD, dock, sheets) are white cards plus a soft `0 4px 12px rgba(0,0,0,0.08)`.
  Segmented controls (`.seg`) are white with a green selected state. Chips: soft fill + strong text, radius 999px.
  Headings `--text` weight 900, eyebrows `--text-3` uppercase. Toasts are solid colour with white text (yellow: dark text).
- The Hunter's UI uses red; Runners' uses green. Gold/yellow is for treasure and points only.
- The share card (`lib/shareCard.ts`) draws on a canvas, so it copies the palette as hex constants: white
  background, green accent band, dark text, white stat cards.
- Respect safe areas (`--safe-top`/`--safe-bottom`). Test at 390×844 (iPhone).
- Animation: Motion (`motion/react`) springs. `prefers-reduced-motion` currently only neutralises CSS
  animations/transitions (end of `styles.css`); Motion springs do not check it yet.

## Rules of thumb

- **Phase → screen** is decided in `Room.tsx`. Game state comes only from the `Snapshot`; don't recompute
  rules client-side (compass chips and countdowns are display helpers only).
- Use `sock.serverNow()` for countdowns, not `Date.now()`.
- Player-facing text: short, plain, friendly. Keep the safety line (parks, never roads, light-touch tags).
- iOS: audio needs a user gesture (`unlockAudio`); no Vibration API (`haptic()` handles the fallback); GPS
  needs HTTPS (test phones against the deployed URL).
- Dev-only test hooks (stripped from production builds): `window.__trSend(msg)` sends any client message (`Room.tsx`),
  `window.__trState()` returns `{ snap, results, fix }`, and `window.__trWalkTo(latLng)` walks the Demo-movement
  player. Used by `scripts/shots.ts` and `video/capture/*`.
- Demo movement is on by default in Practice and on devices without a touch screen.
- **Heist mode:** every Heist UI element appears only when `snap.heist`, `results.heist` or
  `settings.game === 'heist'` is set, so Classic renders exactly as before. Runners send
  `{t:'heist', action:'crack'|'reboot'}`; the server decides everything else.

## Commands

```bash
npm run dev -w app                         # vite on :5173 (needs the server on :8787: use `npm run dev` at the root)
npx tsc -p tsconfig.app.json --noEmit      # type check (run inside app/)
npm run build -w app                       # tsc -b && vite build → app/dist (served by the Worker)
npm run lint -w app                        # oxlint
npm run shots                              # from the root: full headless match → screenshots/*.png (look at them)
```

The production bundle is ~1.5 MB (430 KB gzipped), mostly MapLibre; the Vite chunk-size warning is expected.

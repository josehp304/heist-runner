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
| `src/components/GameMap.tsx` | MapLibre map: OpenFreeMap dark style (with a fallback), zone ring + darkened outside, dashed next zone, red circles, ping markers, treasure/Vault/public-treasure markers, own position; `follow` and `fitZone` camera modes |
| `src/components/bits.tsx` | `Pip` (mascot SVG), `Avatar`, `Counter` (rolling number), `Confetti`, `fmtTime` |
| `src/components/Rules.tsx` | How-to-play bottom sheet. **Keep in sync with `docs/game-rules.md`** |
| `src/lib/net.ts` | `SERVER_URL`, `createRoom`, `roomExists`, `GameSocket` (reconnect with backoff, re-join, server clock offset via `sync`) |
| `src/lib/location.ts` | `LocationSource`: `gps` (watchPosition, drops > 60 m, accuracy-weighted smoothing) or `practice` (Demo movement: arrow keys/WASD or tap-to-walk). `DEFAULT_START` is a Bengaluru park used when there is no GPS |
| `src/lib/profile.ts` | localStorage profile (`tr-profile-v1`): deviceId, name, colour, XP/levels, streak with weekly freeze, daily quests, `applyMatch` |
| `src/lib/fx.ts` | Synthesised sounds (`sfx.*`), match music (`startMusic`/`stopMusic`), haptics (`haptic()`), mute state (`tr-muted`) |
| `src/lib/shareCard.ts` | Draws a 1080×1350 result card on a canvas; Web Share with the file, or a download |
| `src/styles.css` | All styling (one global stylesheet, no CSS framework) |
| `public/` | `favicon.svg`, `manifest.webmanifest` (standalone PWA, dark theme) |
| `vite.config.ts` | React plugin, `@shared` alias → `../shared/src`, dev server on :5173 with `host: true` |

## Design language

- Playful and bright, like a casual mobile game: rounded **Nunito** (Google Fonts), chunky "3D" buttons
  (`.btn` with a coloured bottom edge `--edge`), springy motion, a mascot (Pip the fox).
- Tokens on `:root` in `styles.css`: `--gold` #FFB800 (primary/Runner), `--crimson` #F43F5E (Hunter/danger),
  `--mint` #10B981 (Vault/success), `--violet` #8B5CF6 (pings/mystery), `--sky` #38BDF8 (zone), `--ink`
  #0F172A (dark UI), `--cream` #FFF8EC (light screens). Each colour has an `-edge` shade for button depth.
- Light screens (`.screen.light`: home, results) and dark screens (`.screen.dark`, the game, `.glass` panels over the map).
- The Hunter's UI uses crimson; Runners' uses gold.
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

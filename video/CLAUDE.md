# video/: promo videos (Remotion)

Three compositions:

- **`Teaser`** (31 s, the main one): a Duolingo-style illustrated motion-graphics piece. Flat vector characters
  with jointed limbs, a camera that keeps moving, and every shot transforming into the next. The app's UI (HUD
  bar, coins, Vault, ping rings, red circle, TAG, results cards) is redrawn as vector art. Code: `src/teaser/`.
- **`Promo`** (71 s): the earlier product walkthrough built from real UI screenshots in phone frames. Code: `src/scenes/`.
- **`HeistTeaser`** (30.5 s): the same illustrated style and assets as `Teaser`, telling the Heist (team) mode
  story. Code: `src/heist/`.

## Teaser (`src/teaser/`)

| Path | What it is |
|---|---|
| `Teaser.tsx` | Shot order and length in frames (`SHOTS`); total length updates automatically |
| `lib.ts` | Palette `P`, keyframe helper `kf(frame, [frames], [values])`, `pop`/`glide` springs, `squash`, `run` cycle, `rnd` |
| `art/Character.tsx` | The character rig: `Character` (look + pose: limb angles, bob, lean, eyes, brows, mouth, squash) and `LOOKS` (runner Mia, ben, chi, hunter) |
| `art/Props.tsx` | Phone prop, coins, Vault icon/door, diamond, crown, heart, burst, sparkle, confetti, ping rings, HUD bar, labels |
| `art/ParkMap.tsx` | Top-down park map (spline paths, pond, trees, coins, Vaults; day/night) and `pathAt(u)` for walking along the path |
| `shots/stage.tsx` | `Stage` (full-frame SVG + horizontal motion blur for whip pans) and `Cam` (look-at, zoom, roll, shake) |
| `shots/Open.tsx` | 1 phone + Pip → dive into the screen · 2 park, collecting coins → push into a gold coin |
| `shots/Vault.tsx` | 3 coin becomes the Vault door, BANKED · 4 night map, red circle, heartbeat · 5 PING → whip pan |
| `shots/Chase.tsx` | 6 Hunter close-up → side-scrolling chase · 7 TAG, coins fly to the Hunter |
| `shots/Finale.tsx` | 8 zone irises shut → FRENZY · 9 podium + real workout numbers · 10 pull back into the phone, logo + URL |
| `Lab.tsx` | Art test bench (`Lab` composition): characters in poses. Not in the teaser |

**Sound:** `audio/make-audio.ts` synthesises both tracks in code (no samples or licences) into
`public/audio/music.wav` and `public/audio/sfx.wav`; `Teaser.tsx` plays them (music 0.5, effects 0.78; the mix
peaks around −1 dB). The music is 120 BPM, so every cut (all multiples of 0.5 s) lands on the beat; each
section of the score matches a shot (groove → night → chase with a stop on the TAG hit → silence as the iris
shuts → Frenzy fanfare → results bells → end chord). Sound effects are a frame-timed cue list (`CUES`). If you
change a shot's timing, move its cues and the matching music section, then run `npm run audio` and re-render.

How the shots connect: each shot's last frame is built to equal the next shot's first frame. Shot 1's phone
screen renders the same `ParkMap` at the scale/position Shot 2 opens with (`DIVE_SCALE`, `MAP_START`); Shot 2 ends
on a gold coin filling the frame, which Shot 3 shrinks into the door; Shot 9's scene is a pure function
(`ResultsScene f`) so Shot 10 can show its last frame inside the phone. Keep these pairs in sync when editing.
The workout numbers come from `public/ui/results.json` (the captured match).

Render: `npx remotion render src/index.ts Teaser out/heist-runner-teaser.mp4` (about 2 minutes).
Check a frame: `npx remotion still src/index.ts Teaser out/f.png --frame=500`.

## Heist teaser (`src/heist/`)

Reuses the Teaser's rig, props, map, stage/camera and Pip, so it looks like the same piece. Nine shots, each turning
into the next (lengths in `HeistTeaser.tsx`, every cut on the 120 BPM beat):
phone + HEIST slam → crew (masked Runners) vs Hunters → the plan map (vaults hidden from Hunters) → crack + ALARM →
grab the bag, SPOTTED → whip pan into a dusk chase: TAG, bag drops, a teammate scoops it → reboot pad → bank:
BANKED → RUNNERS WIN → reverse dive into the phone, logo + HEIST MODE + URL.

| Path | What it is |
|---|---|
| `HeistTeaser.tsx` | Shot order/lengths, music ducking, voice-over placement |
| `voiceover.ts` | VO lines (ElevenLabs "Elodie", eleven_v4; `public/audio/vo/heist-take1.mp3`, take2 spare) cut by word timestamps; `at` = seconds in the teaser |
| `props.tsx` | Palette `H` and Heist props: `MoneyBag`, `Siren`, `ProgressRing`, `RebootPad`, `Pin`, `EyeSlash`, `BankIcon`, `AlarmPhone` |
| `shots/Intro.tsx` | 1 phone (dusk sunburst, Pip, HEIST slam → green fill) · 2 crew vs Hunters (→ white) · 3 plan map (→ mint) |
| `shots/Crack.tsx` | 4 vault crack + alarm (→ gold) · 5 bag grab → SPOTTED → whip pan (smears into the sunset) |
| `shots/Relay.tsx` | 6 dusk chase: TAG, bag drop, Ben's pickup (→ white) · 7 reboot pad (→ white) |
| `shots/Bank.tsx` | 8 bank + RUNNERS WIN (`BankScene f` is pure, so 9 can show its last frame) · 9 end card |

Shared additions in `src/teaser/` (backwards compatible): `Look.mask` (bandit mask) with `LOOKS.miaHeist/benHeist/
chiHeist/hunter2`, and `HudBar tone="light"` (the app's current white HUD).

**Sound:** `audio/make-heist-audio.ts` (`npm run audio:heist`) → `public/audio/heist-music.wav` + `heist-sfx.wav`:
a caper groove with a two-tone siren for the alarm, a stop on the TAG hit and a fanfare on RUNNERS WIN; cues are by
global frame (shot starts 0, 90, 195, 300, 405, 495, 630, 705, 810). Move a cue when you move its beat.

Render: `npx remotion render src/index.ts HeistTeaser out/heist-runner-heist-teaser.mp4` (about 2 minutes).

## Promo (`src/scenes/`)

A ~71 s, 1920×1080, 30 fps SaaS-style promo built from **real UI captured from a real match**, with kinetic type,
phone/monitor frames and custom transitions. Both compositions share one standalone npm project (not a workspace):
run `npm install` inside `video/`.

## Files

| Path | What it is |
|---|---|
| `src/storyboard.ts` | **Edit this first.** Scene order, length in frames, on-screen copy, and the transition into each scene |
| `src/scenes/*.tsx` | One file per scene (layout and animation). Each gets its `spec` (copy) from the storyboard |
| `src/Promo.tsx` | Strings scenes together with `TransitionSeries`; maps scene ids → components |
| `src/transitions/index.tsx` | Custom transitions: `zoomThrough`, `sonarReveal` (ping-style circle), `cardPush`, `dissolve`; `smooth()` spring timing |
| `src/components/Devices.tsx` | `Phone` (frame around a capture, with screen zoom/focus), `Monitor` (TV view), `Card` (share card) |
| `src/components/Layout.tsx` | `PhoneAt` (positioned phone with glide-in, float, optional screen `swap`), `screenPoint` (scene px of a point on a phone screen), `TextBlock` |
| `src/components/Text.tsx` | `Headline` (word-by-word reveal; `**word**` = accent colour), `Eyebrow`, `Sub`, `Chip` |
| `src/components/Focus.tsx` | `Spot` (spotlight ring on a screen), `Callout` (label + leader line), `CountUp` |
| `src/components/Background.tsx` | Brand backdrop (drifting glows, dot grid) and `Sonar` rings |
| `src/theme.ts`, `src/anim.ts` | App palette + Nunito font; spring helpers (`useGlide` no-bounce, `usePop` lively) |
| `public/ui/*.png` | Real app captures (975×2110 phones, 1920×1080 TV). `manifest.json` lists them; `results.json` is the captured match's results (the Workout scene's numbers come from it) |
| `capture/capture.ts` | Plays a full match in headless Edge (3 phones + 2 WebSocket bot Runners + TV) and screenshots each feature when it happens |
| `capture/capture-tag.ts` | Short extra run for the Tag sheet and the Runner's tagged view |
| `capture/contact-sheet.ts`, `capture/frames-grid.ts` | Review helpers: thumbnail grids of the captures / of rendered stills (`out/f-<frame>.png`) |
| `remotion.config.ts` | Renders with the system Edge (`REMOTION_BROWSER` overrides), h264 CRF 16; React aliased so the app's `<Pip>` import shares one React |

The intro and outro use the app's real `Pip` mascot component (`app/src/components/bits.tsx`).

## Commands (inside `video/`)

```bash
npm install
npm run studio        # live preview/editor at http://localhost:3000
npm run render        # → out/heist-runner-teaser.mp4 (npm run render:promo for the promo)
npx remotion still src/index.ts Promo out/f-500.png --frame=500   # check one frame
npm run capture       # re-capture the UI (needs `npm run dev` running in the repo root)
```

To re-capture: run `npm run dev` in the repo root, then `npm run capture` (about 7 minutes) and
`npx tsx video/capture/capture-tag.ts` from the repo root. Review with `npx tsx video/capture/contact-sheet.ts`.
Capture names are stable, so scenes keep working after a re-capture, but check any spotlight/callout
coordinates (`screenPoint`, `Spot`, `focus`) against the new images. They are fractions (0–1) of the phone screen.

## Editing tips

- Copy and timing: `src/storyboard.ts`. The total length updates automatically.
- Swap a screen: change the `src`/`swap` in that scene (any file name in `public/ui/`).
- Keep phones in the same position across a `dissolve` cut (Collect → Bank) so the screen appears to morph.
- `sonarFrom` should start where the eye already is (usually the previous scene's phone).
- Captures depend on the dev-only hooks `window.__trState`, `__trWalkTo` and `__trSend` (`app/src/screens/Room.tsx`).
- No soundtrack yet: add `<Audio src={staticFile('music.mp3')} />` in `Promo.tsx` with a licensed track.

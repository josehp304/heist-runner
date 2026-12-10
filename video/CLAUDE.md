# video/: promo video (Remotion)

A ~71 s, 1920×1080, 30 fps SaaS-style promo for Treasure Rush. It's built from **real UI captured from a real
match** (no mock-ups), with kinetic type, phone/monitor frames and custom transitions. It's a standalone npm
project (not a workspace): run `npm install` inside `video/`.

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
npm run render        # → out/treasure-rush-promo.mp4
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

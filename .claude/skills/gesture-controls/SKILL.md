---
name: gesture-controls
description: Work on the gift's hand-gesture control — MediaPipe Gesture Recognizer setup, mapping gestures to chapters, the two-hand heart and two-open-hands detectors, hold-to-confirm timing, the hand cursor/rotation, camera permission errors, and tuning when gestures trigger too easily or not at all. Use for anything about the camera, hand tracking or gestures.
---

# Gesture controls

Code: `js/hands.js` (camera + recognition), mapping/acceptance in `js/director.js` (`acceptMs`, `onGesture`), cursor drawing in `js/main.js` (`drawUI`), hand-driven rotation in `js/world.js` (`update`, `cam.handYaw`).

## How it works
- **MediaPipe Tasks Vision `GestureRecognizer`** loaded at runtime from jsDelivr (`@mediapipe/tasks-vision@0.10.14`, `vision_bundle.mjs` + `/wasm`) with Google's `gesture_recognizer.task` model (float16). Runs in the browser on GPU (falls back to CPU). Video never leaves the device — keep it that way and keep the start-screen privacy note truthful.
- `runningMode: 'VIDEO'`, `numHands: 4`, recognition throttled to ~30 fps in `tick()`.
- **One conductor** (the whole family watches one screen): `conductor()` picks whose hands count. Each hand gets a centre and a size (`measure()`: its palm in camera pixels, the larger of wrist→middle knuckle and 1.25 × index→pinky knuckle). The biggest hand, nearest the camera, leads. After that the same person keeps control: the hand nearest where their hands were (`lead`, kept 0.9 s after they drop their hands) wins, unless someone else's hand is 1.35× bigger (they stepped right up). Their second hand: 0.65–1.5× the size, within 7 palm sizes, and not a second confident left or right hand. Only these one or two hands feed `classify()` and the cursor. The camera preview draws them gold and everyone else faint; `?debug` shows "(+n ignored)".
- Built-in categories → our names: `Open_Palm→open`, `Pointing_Up→point`, `Victory→victory`, `Thumb_Up→thumb`, `ILoveYou→love`, `Closed_Fist→fist`.
- Custom, kept apart so they can't be mistaken for each other:
  - **Finger straightness** (`straightness()`): for the index, middle and ring fingers, knuckle→tip distance ÷ the length along the finger, averaged (1 = dead straight). A heart bends the fingers; open hands don't. If both hands are ≥ `STRAIGHT` (0.9) it is never a heart, however the hands are tilted or how close the fingertips get.
  - `heart` (`isHeart()`): index tips < 0.75 palm apart, thumb tips < 0.85, the index knuckles > 0.6 apart (a hole: palms pressed flat together don't count), thumbs ≥ 0.35 palm below the index tips.
  - `two_open`: both hands open (`isOpen()`: labelled `Open_Palm` with straight fingers, or plainly straight fingers even if the recognizer hesitates) and either spread apart (index tips and wrists > 2.5 palms apart) or, when both are straight, just not touching (index tips and thumb tips > 0.6 palm apart, wrists > 1.6). So tilted or leaning-in open hands still count. Thumbs or fingertips touching = palms together / a triangle = nothing.
  - In between (hands close but not a clean heart) = nothing, since it's probably a heart forming. Open hands are ignored there, but a clear one-hand sign (thumbs up, peace) still counts.
  - `vote()`: the result is what ≥ 4 of the last 7 frames agree on, so a stray frame can't flip heart ↔ two_open or reset the hold.
- **Tests without a camera**: `Hands._test` exposes `conductor`, `classify`, `vote`, `reset`, `size(w, h)`. A Node script that feeds made-up landmarks (one person, a family, hearts half-formed, palms together, someone stepping in) covered 24 cases plus a sweep of 16 tilts/spacings of open hands (never a heart) when this was written. Rebuild one from those shapes if the logic changes; the real check is still a webcam with 2–3 people.
- **Hold to confirm**: a gesture must stay stable for `settings.holdMs` (600 ms; ×2 to replay a finished chapter; ×1.5 for the secret). Brief tracking dropouts (<260 ms) are tolerated; fast hand movement (`speed > 0.9`) resets the hold so waving to rotate the tree doesn't trigger things. A fired gesture is *latched* until the hand changes gesture.
- The gold ring around the hand cursor shows hold progress; emoji shows what's being recognised.
- Moving one hand left/right rotates the tree (`cam.handYaw`, ±~70°).

## Common tasks
- **Remap a gesture**: change `gesture` in `content.js` chapters (no code change). Adding a *new* gesture type means adding it to `MAP`/`classify()` in hands.js and `EMOJI`/`NAMES` in director.js.
- **Too sensitive / accidental triggers**: raise `settings.holdMs` (e.g. 800), or raise the score threshold `h.score > 0.55` in `classify()`.
- **Heart not detected**: loosen `isHeart()` (tips `0.75` → `0.95`, drop `0.35` → `0.2`), but keep it stricter than `two_open`'s 2.5-palm spread so the two never overlap. A heart made with very straight fingers (a diamond, not a curved heart) is blocked by the straightness rule; if that happens, raise `STRAIGHT` to 0.93. Two hands overlapping can make MediaPipe lose one hand — tell users to make the heart in front of the chest, not the face.
- **Both hands open read as a heart**: lower `STRAIGHT` (0.9 → 0.85) so less-straight open hands still block the heart. Check `?debug` to see what each hand is labelled.
- **Both hands open not detected**: the hands must be about shoulder-width apart; lower the 2.5-palm spread in `classify()` a little (not below ~1.8, or half-formed hearts start counting).
- **The wrong person is steering**: the conductor is whoever's hands look biggest. Ask the presenter to stand a step in front of everyone; or raise the 1.35× take-over margin in `conductor()`.
- **Presenting to the family**: one person stands ~1–1.5 m from the camera, everyone else a step or two behind. Whoever steps forward takes over.
- **Debug**: press `D` (or open `?debug`) for an overlay: fps, camera status, hands seen with raw categories and scores, current gesture, hold %. `C` hides the camera preview.

## Camera gotchas
- `getUserMedia` needs a **secure context**: `https://…` or `http://localhost`. Over LAN IP (http://192.168…) the camera is blocked → test phones only on the deployed https URL.
- Permission denied / no camera → `begin()` catches it, shows a toast and the gift continues with tap/→ controls. Never block the story on the camera.
- iOS Safari: `playsinline muted` on the `<video>` is required (present). First load downloads ~10 MB (wasm + model); the status label says "loading hand tracking…".
- The built-in preview browser pane has no webcam — gestures must be tested by Juric in a real browser (Chrome/Edge recommended) at http://localhost:5173.

## Testing without a camera
Every gesture has a fallback: keys `1–6` (chapters), `L` (secret), `→`/tap (next / skip pause), clicking the rail chips. Use these to test story logic; only the recognition itself needs a real camera.

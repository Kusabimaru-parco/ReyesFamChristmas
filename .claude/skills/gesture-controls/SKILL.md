---
name: gesture-controls
description: Work on the gift's hand-gesture control — MediaPipe Gesture Recognizer setup, mapping gestures to chapters, the two-hand heart and two-open-hands detectors, hold-to-confirm timing, the hand cursor/rotation, camera permission errors, and tuning when gestures trigger too easily or not at all. Use for anything about the camera, hand tracking or gestures.
---

# Gesture controls

Code: `js/hands.js` (camera + recognition), mapping/acceptance in `js/director.js` (`acceptMs`, `onGesture`), cursor drawing in `js/main.js` (`drawUI`), hand-driven rotation in `js/world.js` (`update`, `cam.handYaw`).

## How it works
- **MediaPipe Tasks Vision `GestureRecognizer`** loaded at runtime from jsDelivr (`@mediapipe/tasks-vision@0.10.14`, `vision_bundle.mjs` + `/wasm`) with Google's `gesture_recognizer.task` model (float16). Runs in the browser on GPU (falls back to CPU). Video never leaves the device — keep it that way and keep the start-screen privacy note truthful.
- `runningMode: 'VIDEO'`, `numHands: 2`, recognition throttled to ~30 fps in `tick()`.
- Built-in categories → our names: `Open_Palm→open`, `Pointing_Up→point`, `Victory→victory`, `Thumb_Up→thumb`, `ILoveYou→love`, `Closed_Fist→fist`.
- Custom: `two_open` (both hands `Open_Palm`), `heart` (`isHeart()`: both thumb tips close, both index tips close, index tips above thumbs — thresholds relative to palm size).
- **Hold to confirm**: a gesture must stay stable for `settings.holdMs` (600 ms; ×2 to replay a finished chapter; ×1.5 for the secret). Brief tracking dropouts (<260 ms) are tolerated; fast hand movement (`speed > 0.9`) resets the hold so waving to rotate the tree doesn't trigger things. A fired gesture is *latched* until the hand changes gesture.
- The gold ring around the hand cursor shows hold progress; emoji shows what's being recognised.
- Moving one hand left/right rotates the tree (`cam.handYaw`, ±~70°).

## Common tasks
- **Remap a gesture**: change `gesture` in `content.js` chapters (no code change). Adding a *new* gesture type means adding it to `MAP`/`classify()` in hands.js and `EMOJI`/`NAMES` in director.js.
- **Too sensitive / accidental triggers**: raise `settings.holdMs` (e.g. 800), or raise the score threshold `h.score > 0.55` in `classify()`.
- **Heart not detected**: loosen `isHeart()` multipliers (`palm * 0.9` → `1.1`, `palm * 0.3` → `0.15`). Two hands overlapping can make MediaPipe lose one hand — tell users to make the heart in front of the chest, not the face.
- **Debug**: press `D` (or open `?debug`) for an overlay: fps, camera status, hands seen with raw categories and scores, current gesture, hold %. `C` hides the camera preview.

## Camera gotchas
- `getUserMedia` needs a **secure context**: `https://…` or `http://localhost`. Over LAN IP (http://192.168…) the camera is blocked → test phones only on the deployed https URL.
- Permission denied / no camera → `begin()` catches it, shows a toast and the gift continues with tap/→ controls. Never block the story on the camera.
- iOS Safari: `playsinline muted` on the `<video>` is required (present). First load downloads ~10 MB (wasm + model); the status label says "loading hand tracking…".
- The built-in preview browser pane has no webcam — gestures must be tested by Juric in a real browser (Chrome/Edge recommended) at http://localhost:5173.

## Testing without a camera
Every gesture has a fallback: keys `1–6` (chapters), `L` (secret), `→`/tap (next / skip pause), clicking the rail chips. Use these to test story logic; only the recognition itself needs a real camera.

---
name: preview-and-test
description: Run, preview and test the Reyes Family Christmas gift — start the local server, open it in the browser pane, jump to any chapter with ?scene=, take full-resolution headless screenshots of every chapter (desktop and phone sizes), check console errors, fps and the no-camera path. Use after any change, before sharing, or when something "doesn't work".
---

# Preview & test

## Run it
- Server: `node tools/serve.js` → http://localhost:5173 (zero dependencies; serves only the project, never dot-folders). In the desktop app use `preview_start` with the `gift` config in `.claude/launch.json`.
- Juric can also double-click `index.html`, but some things need http (the photo mosaic; on some browsers the camera) — prefer the server.

## Jump around
- `?scene=tree|star|lights|snow|gifts|heart|secret` — skips the start screen, pre-applies earlier chapters, plays that chapter.
- `?build=<0…1>` — freezes the tree-building animation at that point, camera included (no fades, so headless shots come out clean). `?scene=tree` plays the whole Tree chapter, build included.
- `?wish=<seconds>` — freezes the falling star that opens the gifts chapter (the camera, the stars and the gifts that have landed, as they'd be then). Useful moments: `wish=2.2` the big star crossing, `wish=3.9` it gathering light over the tree, `wish=4.45` the burst, `wish=6.0` the seven stars falling, `wish=8.6` the last ones landing, `wish=10.5` all gifts in place. Headless shots: `node tools/shot.js "wish=4.45" 3500`. (Plain `?scene=gifts` plays it.)
- `?gift=<i>` — plays gift *i*'s reveal (0 = Maritess … 4 = Alaina, 5–6 = the dogs), earlier gifts shown already open. `?gift=2&at=6.7` freezes Charla's reveal 6.7 s after the box starts opening (camera, title, role and captions as they'd be then); `?gift=6&at=end` shows every gift opened and settled. Useful moments: `gift=0&at=5.3` the pen writing "Amen" (the A done), `gift=0&at=6.6` nearly done, `gift=0&at=11` the pen lying under the word with both caption lines, `gift=1&at=1.7` the fish rising, `gift=2&at=2.6` Charla's palette with its paint, `gift=2&at=4.1` the brush in the pink, `gift=2&at=5.6` painting the heart's outline, `gift=2&at=6.9` filling it in, `gift=2&at=8.0` the pink heart done, `gift=3&at=3` the plain closed book, `gift=3&at=6.5` the book open, `gift=4&at=3.5` the clapperboard open, `gift=4&at=4.05` the clap, `gift=5&at=3.6` Cashew's bone mid-toss, `gift=5&at=4.35` it lands, `gift=6&at=3.2` Cassie's ball just after its first bounce, `gift=6&at=5.2` the ball at rest on its box.
- `?debug` (or key `D`) — overlay with fps, filled cells, mode, camera status, hands/gesture/hold.
- Keys: `→`/Space/tap = next or skip the current pause · `1–6` chapters · `L` secret · `R` start over · `M` mute · `F` fullscreen · `H` help · `C` hide camera preview.

## Screenshots (the reliable way to *see* it)
`node tools/shot.js <scene|all> [waitMs] [WxH] [outDir]` — headless Chrome/Edge with virtual time, full resolution. Defaults wait long enough for each chapter's title + subtitle. Then Read the PNGs.
- `node tools/shot.js all` → `shots/*.png` for every chapter at 1280×720. Put throwaway shots in the scratchpad, not the repo (`shots/` is git-ignored if a repo is created).
- Build frames: `node tools/shot.js build=0.4 2500 1280x720 <outDir>` (quote queries that contain `&`). Several Chrome instances in parallel are fine (4–6); a shot that times out at 120 s is usually load — retry it alone. **Park the browser pane first** (navigate it to a static file such as `/content.js`): a preview animating in the pane slows headless Chrome so much that shots time out. A scene that keeps timing out may be too heavy (check `cells`).
- Chapter shots (`?scene=…`) are only rough for timing: headless frame pacing differs from real time, so the moment caught can be early, and the start panel can still be fading. Use `?build=` for the tree, and the pane for real timing.
- Caveats: CSS transitions (photo fade, subtitles, signature wipe) run on real time, so they may be caught mid-fade; headless Chrome can't go narrower than ~500 px — for phones use the browser pane's mobile emulation (`resize_window` preset `mobile`) instead, and reset to desktop after. If the pane is *hidden* (or the app window isn't in front), animation runs at ~1 fps, so story timers crawl and screenshots are stale. To test chapter *logic* there, step the frame clock by hand: `Timers.update(50); Tween.update(50)` in a loop with a few `await Promise.resolve()` between steps.

## Test checklist (before telling Juric it works)
1. `for f in content.js js/*.js tools/*.js; do node --check "$f"; done` — no syntax errors.
2. Load `/`, Begin → "continue without camera", walk all chapters with → ; console shows no errors (the 404 for `assets/family.jpg` is expected until the photo exists).
3. Screenshots of `tree`, `lights`, `gifts`, `heart` at 1280×720 and 1920×1080: titles legible, nothing overlaps the star, gift + name + role + subtitle all visible, finale photo/signature not covered. Also shoot the presents (`?gift=i&at=…`) at 1366×657, a small laptop window: there they are drawn with fewer points, so check none loses a face (the book's cover and the clapperboard's sticks once vanished at that size).
4. Phone (pane emulation at 375×812 and 375×667): the tree sits between the glyph title and the chapter rail (star and foot both clear), the gifts sit above the rail, each present (and Charla's sign) fits between the role pill and the rail (`?gift=i&at=…`), the role pill stays on screen, hint and subtitles fit, the finale photo fits.
5. Hand tracking: `Hands` loads on GPU in the pane (no webcam there). Real gesture testing must be done by Juric with a webcam in Chrome/Edge — give him the gesture list and the `D` overlay tip.
6. fps ≥ 50 in the debug overlay: in the pane, `resize_window` 1920×1080, then `?scene=gifts&debug` (the heaviest chapter: close-ups light 6–8.7k cells) and watch the overlay; last measured: 58 fps average over the whole chapter. Headless Chrome's fps is far lower and not representative. If it drops, see `glyph-scenes` performance notes.

Report honestly what was and wasn't verified (e.g. "gestures not tested — no webcam in the preview").

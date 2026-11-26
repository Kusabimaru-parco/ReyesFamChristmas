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
- `?debug` (or key `D`) — overlay with fps, filled cells, mode, camera status, hands/gesture/hold.
- Keys: `→`/Space/tap = next or skip the current pause · `1–6` chapters · `L` secret · `R` start over · `M` mute · `F` fullscreen · `H` help · `C` hide camera preview.

## Screenshots (the reliable way to *see* it)
`node tools/shot.js <scene|all> [waitMs] [WxH] [outDir]` — headless Chrome/Edge with virtual time, full resolution. Defaults wait long enough for each chapter's title + subtitle. Then Read the PNGs.
- `node tools/shot.js all` → `shots/*.png` for every chapter at 1280×720. Put throwaway shots in the scratchpad, not the repo (`shots/` is git-ignored if a repo is created).
- Caveats: CSS transitions (photo fade, subtitles, signature wipe) run on real time, so they may be caught mid-fade; headless Chrome can't go narrower than ~500 px — for phones use the browser pane's mobile emulation (`resize_window` preset `mobile`) instead, and reset to desktop after. If the pane is *hidden*, animation pauses and screenshots are stale.

## Test checklist (before telling Juric it works)
1. `for f in content.js js/*.js tools/*.js; do node --check "$f"; done` — no syntax errors.
2. Load `/`, Begin → "continue without camera", walk all chapters with → ; console shows no errors (the 404 for `assets/family.jpg` is expected until the photo exists).
3. Screenshots of `tree`, `lights`, `gifts`, `heart` at 1280×720 and 1920×1080: titles legible, nothing overlaps the star, gift + name + role + subtitle all visible, finale photo/signature not covered.
4. Phone (375×812 emulation): rail, hint and subtitles fit; finale photo fits.
5. Hand tracking: `Hands` loads on GPU in the pane (no webcam there). Real gesture testing must be done by Juric with a webcam in Chrome/Edge — give him the gesture list and the `D` overlay tip.
6. fps ≥ 50 in the debug overlay on his laptop; if not, see `glyph-scenes` performance notes.

Report honestly what was and wasn't verified (e.g. "gestures not tested — no webcam in the preview").

---
name: glyph-scenes
description: Change or add the gift's visuals and cinematic animation — the ASCII/glyph renderer, the 3D tree, star, lights, snow, gifts, heart, photo mosaic, glowing glyph titles, subtitles, camera moves, letterbox/film look, and per-chapter timelines. Use for any "make it look/move differently", new effect, new chapter, or performance (fps) work.
---

# Glyph scenes & cinematic animation

No build step, no framework: plain classic `<script>`s that share globals, loaded in order by `index.html`:
`content.js → js/util.js → glyphs.js → world.js → text.js → audio.js → hands.js → director.js → main.js`.

## Architecture
- **`js/glyphs.js` – `Glyphs.Renderer`**: screen = grid of character cells (`rd.cw × rd.ch` CSS px, ~8–13 px tall). Each frame systems call `rd.plot(x, y, depth, glyphIndex, r, g, b)`; nearest depth wins the cell. `render()` stamps white glyphs from an atlas, colours them via a tiny cols×rows image composited `source-in`, then adds a blurred bloom. `Glyphs.IDX['@']` → glyph index; only characters in `CHARS` can be drawn (add new ones there).
- **`js/world.js` – `World`**: 3D scene (y up, tree at origin, `TREE_H = 3.6`). Orbit camera `cam` (`yaw`, `pitch`, `dist`, `ty`, `cyF`, `f`); `project(x,y,z)` sets `PX, PY, PZ, PS`. Systems expose 0…1 knobs the Director tweens: `floor.reveal/alpha`, `seed.alpha`, `tree.progress/alpha/glow`, `star.on/alpha`, `lights.progress/alpha`, `snow.amount/accum/alpha`, `gifts` (`dropGift(i)`, `focusGift(i)`), `heart.begin()/burst()`, `mosaic.begin(rect,img)` + `.alpha`, `hearts.emit(n)`. Camera presets `HOME` and `GIFT_VIEW`.
- **`js/text.js`**: `Titles.show(text, {y, maxH, maxW, color})` — glyph-particle headline (Montserrat 900 sampled into cells, coverage-based glyphs, fly-in + shimmer + ember fade-out). `Say.*` — DOM text: `caption` (letter blur-in subtitles in the bottom letterbox), `role` (decoding pill), `family`, `photo`, `signature` (handwriting wipe), `fine`.
- **`js/director.js`**: story state machine. `SCRIPTS.<chapterId>(run, ch)` are async timelines using `run.wait(ms)` (skippable with →/tap, cancelled by R or a new chapter) and `run.step(Tween.to(...))`. `trigger(id)` handles busy state, leaving the finale, and auto-growing the tree first.
- **`js/util.js`**: `U` maths/easing, `Tween.to(obj, props, ms, ease)` (Promise), `Timers.after(ms, fn)` — **all story timing runs on the animation clock** (dt capped at 100 ms) so visuals and script never drift. Don't use `setTimeout` for story beats.
- **`css/style.css`**: letterbox bars (`body.cinema`, `--bar`), vignette, grain, text styles, rail/hint/camera PiP, phone layout under 700 px.

## Recipes
- **Tweak a look**: colours/densities are constants at the top of world.js (`GREENS`, `LIGHTS`, `DENSE`, tier shape in `TIERS`, `HOME` camera). Lighting = `shade()` × `fog()` × per-point `ao`.
- **New effect**: add a state object + `buildX()` (once, in `init`) + `drawX(rd)` (call it in `draw()`, order matters only for equal depths) + any per-frame motion in `update()`. Expose knobs; animate them from a chapter script with `Tween.to`.
- **New chapter**: add a `SCRIPTS.myid` in director.js, then a chapter entry in `content.js` with that `id` and a free `gesture`. Add to `jumpTo()` if it should be pre-applied when skipping ahead.
- **Timeline edits**: change `run.wait()` values in the chapter script; keep total beats readable (`readMs()` gives subtitles 3–9 s).
- **Screen-space overlays** (titles, heart, mosaic) plot with tiny depths (0.01–1) so they sit in front of the 3D scene.

## Performance budget
Target 60 fps on a mid laptop. Cost ≈ number of filled cells (`rd.count`, shown in the `D` debug overlay) + point counts (tree ~6k, floor ~3k, snow 700, gifts ~2k). If fps drops: lower tree point count in `buildTree()`, reduce bloom (`rd.bloomStrength` or remove the blur filter), or raise the minimum cell size in `Renderer.resize()`. Never allocate per-point objects inside draw loops.

## Verify visually
Always look at the result: `node tools/shot.js <scene> [ms] [WxH]` (headless Chrome, full-res PNG) and Read the image; check for text overlapping the star/tree, legibility of glyph titles, and that the bottom letterbox doesn't hide important content. See `preview-and-test`.

---
name: glyph-scenes
description: Change or add the gift's visuals and cinematic animation — the ASCII/glyph renderer, the 3D tree, star, lights, snow, gifts, heart, photo mosaic, glowing glyph titles, subtitles, camera moves, letterbox/film look, and per-chapter timelines. Use for any "make it look/move differently", new effect, new chapter, or performance (fps) work.
---

# Glyph scenes & cinematic animation

No build step, no framework: plain classic `<script>`s that share globals, loaded in order by `index.html`:
`content.js → js/util.js → glyphs.js → world.js → text.js → audio.js → hands.js → director.js → main.js`.

## Architecture
- **`js/glyphs.js` – `Glyphs.Renderer`**: screen = grid of character cells (`rd.cw × rd.ch` CSS px, ~8–13 px tall). Each frame systems call `rd.plot(x, y, depth, glyphIndex, r, g, b)`; nearest depth wins the cell. `render()` stamps white glyphs from an atlas, colours them via a tiny cols×rows image composited `source-in`, then adds a blurred bloom. `Glyphs.IDX['@']` → glyph index; only characters in `CHARS` can be drawn (add new ones there).
- **`js/world.js` – `World`**: 3D scene (y up, tree at origin, `TREE_H = 3.6`). Orbit camera `cam` (`yaw`, `pitch`, `dist`, `ty`, `cyF`, `f`); `project(x,y,z)` sets `PX, PY, PZ, PS`. Systems expose 0…1 knobs the Director tweens: `floor.reveal/alpha`, `seed.alpha`, `tree.progress/alpha/glow/cine`, `star.on/alpha`, `lights.progress/alpha`, `snow.amount/accum/alpha`, `gifts` (`dropGift(i)`, `focusGift(i)`), `heart.begin()/burst()`, `mosaic.begin(rect,img)` (staged build-up) + `mosaic.reveal()` (scan-line wipe; matches the CSS wipe on `#photo img`) + `.alpha`, `hearts.emit(n)`. Camera presets `HOME` and `GIFT_VIEW`.
- **`js/text.js`**: `Titles.show(text, {y, maxH, maxW, color})` — glyph-particle headline (Montserrat 900 sampled into cells, coverage-based glyphs, fly-in + shimmer + ember fade-out). `Say.*` — DOM text: `caption` (letter blur-in subtitles in the bottom letterbox), `role` (decoding pill), `family`, `photo`, `signature` (handwriting wipe), `fine`.
- **`js/director.js`**: story state machine. `SCRIPTS.<chapterId>(run, ch)` are async timelines using `run.wait(ms)` (skippable with →/tap, cancelled by R or a new chapter) and `run.step(Tween.to(...))`. `trigger(id)` handles busy state, leaving the finale, and auto-growing the tree first. `say(run, ch)` = glyph title, then the line as a subtitle. `growTree(run, quick)` plays the tree build (see below): the Tree chapter's full build is `BUILD_MS` (9 s) with the camera flight and sound cues; any other chapter played first gets a quick 1.8 s build with a still camera.
- **`js/util.js`**: `U` maths/easing, `Tween.to(obj, props, ms, ease)` (Promise), `Timers.after(ms, fn)` — **all story timing runs on the animation clock** (dt capped at 100 ms) so visuals and script never drift. Don't use `setTimeout` for story beats.
- **`css/style.css`**: letterbox bars (`body.cinema`, `--bar`), vignette, grain, text styles, rail/hint/camera PiP, phone layout under 700 px.

## Recipes
- **Tweak a look**: colours/densities are constants at the top of world.js (`GREENS`, `LIGHTS`, `NEEDLE`, `ORN_COLS`, `DENSE`, tier shape in `TIERS`, `HOME` camera, build timing in `B`). Lighting = `shade()` × `fog()` × per-point `ao`.
- **New effect**: add a state object + `buildX()` (once, in `init`) + `drawX(rd)` (call it in `draw()`, order matters only for equal depths) + any per-frame motion in `update()`. Expose knobs; animate them from a chapter script with `Tween.to`.
- **New chapter**: add a `SCRIPTS.myid` in director.js, then a chapter entry in `content.js` with that `id` and a free `gesture`. Add to `jumpTo()` if it should be pre-applied when skipping ahead.
- **Timeline edits**: change `run.wait()` values in the chapter script; keep total beats readable (`readMs()` gives subtitles 3–9 s).
- **Screen-space overlays** (titles, heart, mosaic) plot with tiny depths (0.01–1) so they sit in front of the 3D scene.

## The tree and its build (world.js)
- **Shape**: 7 tiers (`TIERS`, overlapping skirts). Each tier is a whorl of branches (6–14, rotated by ≈ the golden angle per tier); `fanPoint(T, th, half, u, v, L, droop)` places a needle on a branch: `v` 0 trunk → 1 tip, `u` −1 → 1 across. Branches are wide at the trunk and pointed at the tip, arched (sides lower) and drooping, so each tier's rim is a fringe. `radiusAt(y)` is the outline the light strands follow.
- **Look**: needles are drawn as strokes along their branch (`twig()` → `slant()`: `/` on the left, `\` on the right, `|` only near-vertical) wherever the branch doesn't point at the camera; otherwise the `NEEDLE` ramp `.,:;'^^*+*^` by brightness. Shading = `shade()` × `fog()` × `ao` (dark under the tier above and between branches; the top tier is lighter); tips blend to light "new growth" green. `cg` = an occasional code glyph.
- **Details**: `tree.orns` baubles (gold, red, silver, rose; a shared Fibonacci sphere `SPH`, `ROUND` ramp `.:coO0@`, specular glint `@`, a gold cap), `tree.beads` pearl garland swags on tiers 0–5 (`•·` alternating), bark on the trunk, and after the build a few twinkling `✦` tips (`drawTwinkles`).
- **The build** is a pure function of `tree.progress` 0 → 1 (schedule `B`, exported as `World.build`): seed pulls in → bark rises (0.02–0.08) → a stem of light shoots to the top (0.035–0.19, ring of light) → tier *t* unfolds from `B.tier(t)` = 0.13 + 0.055t: each branch grows as a glowing stroke (`drawGrowth`, `B.limb`), its needles appear behind it (`q.bk`) flickering as code for `B.decode` → ornaments pop on with a spark ring (0.6–0.84) → garlands strung round (`B.garland(t)`) → a shimmer wave runs up (0.86–1). `frontY(p)` gates the light bulbs so they never float where branches aren't yet.
- **Camera**: while `tree.cine` is 1 (the Tree chapter only), `update()` flies the camera along `CAM_PATH` (Catmull-Rom through `[progress, dist, ty, pitch, cyF]` keys, HOME at both ends: dive to the seed, look up the stem, rise with the tiers) and orbits faster. Change the keys, not the Director.
- **Phones**: on portrait screens ≤ 700 px wide, `resize()` shrinks `cam.f` and sets `cam.lift` so the finished tree fits between a two-line title (top 27 %) and the chapter rail (`0.89·H − 100`); `FIT_UP/FIT_DOWN` are the tree's measured reach above/below the view centre at HOME. Every camera view moves with it. If the rail, the title position or HOME change, re-measure and update those numbers.
- **Check frames**: `?build=0.4` freezes the build at 40 % with its camera (`Director.previewBuild`); `node tools/shot.js build=0.4 2500`. Contact sheets: shoot several, then `ffmpeg -i seq_%02d.png -vf "scale=640:-1,tile=3x2" sheet.png`. `?scene=tree` plays the whole chapter, build included.

## Performance budget
Target 60 fps on a mid laptop. Cost ≈ number of filled cells (`rd.count`, shown in the `D` debug overlay; the finished tree scene lights ~2,600–2,900 at 1280×720) + point counts (tree ~7k needles + ~1.3k bauble points + ~0.8k beads, floor ~3k, snow 700, gifts ~2k). A full-screen fill lights every cell and halves the fps. If fps drops: lower tree point count in `buildTree()`, reduce bloom (`rd.bloomStrength` or remove the blur filter), or raise the minimum cell size in `Renderer.resize()`. Never allocate per-point objects inside draw loops.

## Verify visually
Always look at the result: `node tools/shot.js <scene> [ms] [WxH]` (headless Chrome, full-res PNG) and Read the image; check for text overlapping the star/tree, legibility of glyph titles, and that the bottom letterbox doesn't hide important content. See `preview-and-test`.

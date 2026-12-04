---
name: family-photo
description: Add, replace, crop, resize or optimise the Reyes family picture used in the gift's finale (the photo that first appears as a glowing character mosaic and then fades into the real picture). Use when Juric provides a photo, wants a different one, or the finale photo looks wrong (too dark, cropped, slow to load, not showing).
---

# The family photo

The finale (`heart` chapter) builds the photo up in glyphs (they fly out of the heart burst, land as a coarse gold 4×4-block image, sharpen to 2×2 then full detail while colour bleeds in), then a glowing scan line wipes top→bottom and reveals the real image inside a thin gold frame (CSS clip-path on `#photo img`, kept in sync with `M_WIPE` in world.js), with "THANK YOU / Reyes Family" above and "— from Juric" below.

- File: `assets/family.jpg` (path set by `photo:` in `content.js`). Missing file → a placeholder with silhouettes is generated (`placeholderPhoto()` in `js/director.js`), and the console logs `No photo at … yet`.
- The frame takes the photo's own aspect ratio, fitted inside 86% width × ~44% height of the screen (`finaleLayout()` in `js/director.js`). Landscape group photos fit best; portrait photos work but appear smaller.

## Adding / replacing the photo
1. Copy the user's file into `assets/` (don't modify the original). If the name/extension differs, either rename to `family.jpg` or change `photo:` in `content.js`.
2. Optimise it (ffmpeg is installed via winget):
   ```bash
   ffmpeg -y -i "<source>" -vf "scale='min(2000,iw)':-2" -q:v 3 assets/family.jpg
   ```
   Aim for ≤ 2000 px wide and < 600 KB so it loads fast on phones. For PNG/HEIC sources convert to JPG the same way (HEIC may need the Windows Photos app → Save as JPG first).
3. Fix orientation if it shows sideways (phones store rotation in EXIF): ffmpeg's autorotate handles it on re-encode; verify visually.
4. Optional crop to tighten on the family: `-vf "crop=iw*0.9:ih*0.8:iw*0.05:ih*0.1,scale=…"`. Keep everyone's head fully inside — the frame crops nothing, but the mosaic reads best when faces are large.
5. Check: `http://localhost:5173/?scene=heart` (wait ~15 s) or `node tools/shot.js heart`. Read the screenshot.

## Making the mosaic look good
- Bright, evenly lit photos make the best glyph mosaic (dark areas become empty space). If the photo is dark, brighten a copy: `-vf "eq=brightness=0.06:contrast=1.08:saturation=1.1"`.
- The mosaic needs the page served over http(s). Opened by double-clicking `index.html` (file://), browsers block reading the image pixels, so the mosaic falls back to a golden shimmer — the real photo still appears. Not a bug.

## Privacy
This is a real family photo. Don't upload it anywhere except where Juric chooses to host the gift (see the `share-gift` skill), and remind him the photo becomes reachable by anyone with the link.

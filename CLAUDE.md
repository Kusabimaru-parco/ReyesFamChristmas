# Reyes Family Christmas gift

A web-page Christmas gift and thank-you from Juric to the Reyes family (his future wife Charla's family). The page is a 3D Christmas scene drawn in glowing text characters, with a cinematic story controlled by hand gestures over the webcam (MediaPipe). Tap and keyboard controls work as fallbacks. Deadline: Christmas, 25 Dec 2026.

## Ground rules
- **Juric writes the messages.** All words, names and colours are in `content.js`. Keep his wording unless he asks for edits, and never invent facts about family members.
- Plain static site: no build step and no npm dependencies. The JS files are classic scripts that share globals, loaded in order by `index.html`. Keep it that way so it can be hosted anywhere by dragging a folder.
- It's a gift, not a product. Every change should be checked visually (screenshots) and must keep working with no camera.
- The family photo and names are personal. Don't upload or publish anything without Juric's explicit OK.

## Project skills (`.claude/skills/`)
| Skill | Use for |
|---|---|
| `gift-content` | changing words, names, roles, colours, chapter order, gesture mapping, timing |
| `family-photo` | adding or optimising `assets/family.jpg` |
| `gesture-controls` | MediaPipe, gesture mapping and tuning, camera issues |
| `glyph-scenes` | visuals, renderer, the tree and how it builds, the gift reveals and their 3D presents, new effects or chapters, cinematic timelines, performance |
| `gift-music` | the code-generated music box and sound effects |
| `preview-and-test` | server, `?scene=` jumps, headless screenshots, the test checklist |
| `share-gift` | hosting over https, privacy, delivery-day checklist |

## Quick commands
- Preview: `node tools/serve.js` → http://localhost:5173 (`?scene=heart`, `?build=0.4` freezes the tree build at 40 %, `?wish=4.4` freezes the falling star that brings the gifts, `?gift=2` plays Charla's gift, `?gift=2&at=9.6` freezes it 9.6 s in, `?gift=6&at=end` all opened, `?debug`)
- Screenshots: `node tools/shot.js all` (or `<scene> [ms] [WxH] [outDir]`, or `build=0.4 3000` / `"gift=2&at=9.6" 3500` for a frozen frame)
- Syntax check: `for f in content.js js/*.js tools/*.js; do node --check "$f"; done`

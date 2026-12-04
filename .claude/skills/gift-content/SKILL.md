---
name: gift-content
description: Edit what the Reyes Family Christmas gift says and does — titles, subtitles, names, roles, per-person messages, the finale "Thank you" message, the secret message, gesture-to-chapter mapping, gift colours, chapter order and timing. Use whenever Juric wants to change any words, names, colours or the order/timing of the story.
---

# Editing the gift's content

**Everything the family reads lives in `content.js`** (a plain `window.GIFT = {…}` object). Engine files in `js/` should not need to change for content edits.

## Map of `content.js`

| Key | What it controls |
|---|---|
| `from`, `family`, `year` | Used in the brand line, page title and fallbacks |
| `photo` | Path of the family picture (see the `family-photo` skill) |
| `intro.title / line / kicker` | Start screen (glyph title + subtitle) |
| `chapters[]` | The story, in suggested order. Each: `id`, `gesture`, `label`, `hint`, `title`, `line` |
| `members[]` | One gift + name card each, in reveal order: `name`, `role`, `line`, `color`, `ribbon` |
| `pets[]` | The dogs' little gifts (Cashew, Cassie), same fields, revealed after the family; they sit side by side at the front of the tree |
| `finale` | Main message: `title` (glyph), `family` (serif), `signature` (handwriting), `line` (credits) |
| `secret` | Hidden 🤟 message: `enabled`, `gesture`, `title`, `line` |
| `settings` | `music`, `volume`, `holdMs`, `cardSeconds`, `autoRotate` |

### Rules that keep it working
- **Never change a chapter `id`** (`tree`, `star`, `lights`, `snow`, `gifts`, `heart`) — the id selects the visual effect in `js/director.js` (`SCRIPTS`). Reordering the array only changes the *suggested* order and the rail/keys 1–6.
- Valid `gesture` values: `open` ✋, `point` ☝️, `victory` ✌️, `thumb` 👍, `two_open` 🙌, `heart` 🫶, `love` 🤟, `fist` ✊. Each gesture should be used by only one chapter (first match wins). Don't give the secret the same gesture as a chapter.
- **Glyph titles** (`title` fields, member `name`s, `finale.title`, `secret.title`) are drawn out of characters, so keep them short and UPPERCASE-friendly: ideally ≤ 16 characters; long titles auto-wrap to two lines but get small. Only A–Z, 0–9 and spaces render cleanly; accents/emoji in glyph titles won't show.
- `line` texts are normal HTML text (subtitles) — any length, accents and emoji are fine. ~8–20 words reads best; reading time is calculated from word count (3–9 s).
- Member names are shown uppercased in glyphs; roles are shown in a small gold pill (use `·` to join phrases, e.g. `"Twin · my future wife"`).
- Colours are hex strings (`"#e8566c"`). The twins currently share the box colour with different ribbons on purpose.
- It's a JS file: keep the quotes, commas and braces. After editing, run `node --check content.js` to catch typos.

## Workflow
1. Make the edit in `content.js` (Edit tool, small targeted changes; keep Juric's own wording exactly unless asked to polish it).
2. `node --check content.js`.
3. Preview the affected chapter directly: `http://localhost:5173/?scene=<id>` (ids above, or `secret`). Use the `preview-and-test` skill for the server and screenshots.
4. For glyph titles, check legibility in a screenshot (`node tools/shot.js <scene>`) — if a title wraps into two small lines, suggest a shorter wording.

## Writing help
When asked to draft or polish messages: warm, personal, specific beats generic. Offer 2–3 options for each line, keep Filipino family warmth in mind (Juric may want a Tagalog phrase — e.g. "Maraming salamat po" — subtitles support it, glyph titles should stay ASCII). Never invent facts about family members; ask Juric for a memory or detail instead.

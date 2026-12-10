# 🎄 Merry Christmas, Reyes Family

A small interactive Christmas gift and thank-you from Juric. A Christmas tree made of glowing characters grows, lights up and snows as you make hand gestures at the camera. It ends with a heart that turns into the family photo and the message **"Thank you, Reyes Family. From Juric."**

## The story

| # | Gesture | What happens |
|---|---|---|
| 1 | ✋ open hand | the tree builds itself ("Merry Christmas"): the seed pulls in, a stem of light shoots up, the branches unfold tier by tier as the needles flicker in, ornaments pop on, pearl garlands are strung round and a shimmer runs up the tree, while the camera dives to the seed and rises with it |
| 2 | ☝️ point up | the star ignites |
| 3 | ✌️ peace sign | rainbow lights wrap the tree |
| 4 | 👍 thumbs up | snow falls |
| 5 | 🙌 both hands open | a falling star streaks across the sky, hovers over the tree and bursts into seven small stars, one in each gift's colour, that drift down and land under the tree as the gifts. Then for each family member their name card and Juric's message appear and the box bursts open: a 3D present rises out — a fountain pen for Maritess that writes "Amen", a fish for Ritchie's aquarium, a painter's palette for Charla whose brush paints a pink heart, a plain book for Chelsea that opens and turns its pages, a clapperboard for Tenten that snaps shut — and a line about the present appears under the message. Two little gifts for the dogs come last: a bone with a bow for Cashew and a bouncing tennis ball for Cassie |
| 6 | 🫶 heart with both hands | the tree becomes a heart, the heart becomes the family photo, then **THANK YOU · Reyes Family · from Juric** |
| ✨ | 🤟 "I love you" sign | a hidden message |

Hold each gesture for a moment. Move your hand left and right to turn the tree.
**Watching together?** Only the person nearest the camera steers (their hands show gold in the little camera preview; everyone else's are ignored). Stand about 1–1.5 m from the camera with the family a step behind; to hand over, just step forward. For "both hands open", hold them about shoulder-width apart; for the heart, touch your index fingertips and thumb tips together.

**No camera?** Tap the screen or press **→**. Keys 1–6 jump to a chapter, **R** starts over, **M** turns sound on/off, **F** goes full screen and **H** opens the help.

## Make it yours
1. **Words**: open `content.js` and edit any text between quotes. Save, then refresh the page.
2. **Photo**: put the family picture at `assets/family.jpg`.
3. **Preview**: run `node tools/serve.js` and open http://localhost:5173. Add `?scene=heart` (or `tree`, `star`, `lights`, `snow`, `gifts`, `secret`) to jump to a chapter, `?build=0.4` to freeze the tree build at 40 %, `?wish=4.4` to freeze the falling star 4.4 s in, or `?gift=2` to watch one gift open (`?gift=2&at=9.6` freezes it 9.6 s in).

## Files
```
index.html        the page
content.js        ✏️ all the words, names, colours and settings
css/style.css     cinematic frame: letterbox bars, grain, text styles
js/glyphs.js      draws everything as coloured characters
js/models.js      the 3D presents inside the gifts (pen, fish, palette, book, clapperboard, bone, ball; an art set spare) and the jack-in-the-box sign
js/world.js       3D tree (and how it builds), ornaments, star, lights, snow, gift boxes and reveals, heart, photo mosaic
js/text.js        glowing glyph titles + subtitle animations
js/director.js    the story: which gesture plays which chapter
js/hands.js       camera + MediaPipe hand-gesture recognition (runs on-device)
js/audio.js       music-box "Silent Night" + sound effects, all generated in code
tools/serve.js    local preview server
tools/shot.js     full-size screenshots of any chapter (headless Chrome)
```

Music: "Silent Night" (Gruber, 1818, public domain), synthesised live. Fonts: Google Fonts (Montserrat, Cinzel, Cormorant Garamond, Great Vibes, JetBrains Mono). Hand tracking: Google MediaPipe.

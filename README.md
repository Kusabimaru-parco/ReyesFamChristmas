# 🎄 Merry Christmas, Reyes Family

A small interactive Christmas gift and thank-you from Juric. A Christmas tree made of glowing characters grows, lights up and snows as you make hand gestures at the camera. It ends with a heart that turns into the family photo and the message **"Thank you, Reyes Family. From Juric."**

## The story

| # | Gesture | What happens |
|---|---|---|
| 1 | ✋ open hand | the tree builds itself ("Merry Christmas"): the seed pulls in, a stem of light shoots up, the branches unfold tier by tier as the needles flicker in, ornaments pop on, pearl garlands are strung round and a shimmer runs up the tree, while the camera dives to the seed and rises with it |
| 2 | ☝️ point up | the star ignites |
| 3 | ✌️ peace sign | rainbow lights wrap the tree |
| 4 | 👍 thumbs up | snow falls |
| 5 | 🙌 both hands open | a gift drops for each family member and their name card appears: Maritess, Ritchie, Charla, Chelsea, Alaina "Tenten", plus two little gifts for the dogs, Cashew and Cassie |
| 6 | 🫶 heart with both hands | the tree becomes a heart, the heart becomes the family photo, then **THANK YOU · Reyes Family · from Juric** |
| ✨ | 🤟 "I love you" sign | a hidden message |

Hold each gesture for a moment. Move your hand left and right to turn the tree.
**No camera?** Tap the screen or press **→**. Keys 1–6 jump to a chapter, **R** starts over, **M** turns sound on/off, **F** goes full screen and **H** opens the help.

## Make it yours
1. **Words**: open `content.js` and edit any text between quotes. Save, then refresh the page.
2. **Photo**: put the family picture at `assets/family.jpg`.
3. **Preview**: run `node tools/serve.js` and open http://localhost:5173. Add `?scene=heart` (or `tree`, `star`, `lights`, `snow`, `gifts`, `secret`) to jump to a chapter, or `?build=0.4` to freeze the tree build at 40 %.

## Files
```
index.html        the page
content.js        ✏️ all the words, names, colours and settings
css/style.css     cinematic frame: letterbox bars, grain, text styles
js/glyphs.js      draws everything as coloured characters
js/world.js       3D tree (and how it builds), ornaments, star, lights, snow, gifts, heart, photo mosaic
js/text.js        glowing glyph titles + subtitle animations
js/director.js    the story: which gesture plays which chapter
js/hands.js       camera + MediaPipe hand-gesture recognition (runs on-device)
js/audio.js       music-box "Silent Night" + sound effects, all generated in code
tools/serve.js    local preview server
tools/shot.js     full-size screenshots of any chapter (headless Chrome)
```

Music: "Silent Night" (Gruber, 1818, public domain), synthesised live. Fonts: Google Fonts (Montserrat, Cinzel, Cormorant Garamond, Great Vibes, JetBrains Mono). Hand tracking: Google MediaPipe.

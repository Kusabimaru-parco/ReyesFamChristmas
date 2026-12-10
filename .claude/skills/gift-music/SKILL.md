---
name: gift-music
description: Change the gift's sound — the code-generated music-box "Silent Night", its tempo/volume/instrument, switching to another public-domain carol, using an MP3 the user provides, and the sound effects (chimes, sparkles, whoosh, heartbeat). Use for any music or sound request.
---

# Music & sound

All sound is synthesised with the Web Audio API in `js/audio.js` — no audio files. It starts on the **Begin** click (browsers block audio before a user gesture). `M` / the ♪ button mutes. The context suspends when the tab is hidden.

## Pieces
- `MEL` — melody as `[midiNote, beats]` (C major, 3/4). Played +12 semitones as bells. `CHORDS` — one chord name per bar; `VOICING` — pad notes per chord. `BEAT` — seconds per quarter note (0.62 ≈ 97 bpm). `LOOP_BEATS` = song length + a rest.
- `bell()` — additive sine partials with fast attack / exponential decay (music-box timbre). `chord()` — soft detuned triangle pad through a low-pass + a quiet bass bell.
- Effects: `chime()` (gesture accepted), `sparkle()`, `arp()` (lights), `whoosh(dur)` (filtered noise), `thump()` (heartbeat), `drop()` (gift lands), `swell()` (finale), and for the falling star that brings the gifts: `meteor()` (its glittering tail, bells sliding down), `charge()` (a rising shimmer as it gathers light), `burst()` (thump + bright bell chord), `land(i)` (one climbing note per star as it lands). Called from chapter scripts in `js/director.js`.
- Settings in `content.js`: `settings.music` (on/off), `settings.volume` (0–1).

## Recipes
- **Slower / faster**: change `BEAT`. **Quieter music vs effects**: `music.gain.value` / `sfx.gain.value` in `init()`. **Less echo**: `wet.gain.value`.
- **Another carol**: only use **public-domain** melodies (e.g. Silent Night, Joy to the World, O Holy Night, Hark! The Herald, Deck the Halls, Jingle Bells, We Wish You a Merry Christmas, O Christmas Tree). Rewrite `MEL` (notes + beats), `CHORDS` (one per bar) and `LOOP_BEATS`; keep the time signature consistent with the 3-beat chord step in `EVENTS` (change `i * 3` for 4/4 songs). Never transcribe copyrighted modern songs.
- **User's own MP3** (e.g. a song that matters to the family): put it in `assets/`, and in `startMusic()` play it with an `<audio>`/`AudioBufferSource` routed into `music` instead of the scheduler. Only use audio Juric owns or has rights to; keep it short/compressed (< 5 MB). Remind him that a hosted copy is publicly reachable.
- **New effect**: write a small function like `chime()` using `bell()`/noise, export it, call it from a chapter script.

## Check
Sound can't be heard in screenshots — after edits run `node --check js/audio.js`, open the preview, click Begin, and ask Juric to listen. Make sure nothing plays before Begin.

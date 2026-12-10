/* ============================================================
   ✏️  THE GIFT'S WORDS — edit freely!

   Every message, name and colour the family sees lives here.
   Save this file, then refresh the browser to see the change.

   Tips
   • Keep titles SHORT — they are drawn with glowing letters.
   • "line" can be a full sentence — it appears like a movie subtitle.
   • Keep the quotes "…" and the commas at the end of lines.
   • Gestures you can use:
       "open" ✋   "point" ☝️   "victory" ✌️   "thumb" 👍
       "two_open" 🙌   "heart" 🫶   "love" 🤟   "fist" ✊
   ============================================================ */
window.GIFT = {
  from: "Juric",
  family: "Reyes Family",
  year: 2026,

  // Your family picture. Put the file in the "assets" folder with this name.
  // Until it's there, a placeholder picture is shown instead.
  photo: "assets/family.jpg",

  intro: {
    kicker: "A Christmas gift · 2026",
    title: "FOR THE REYES FAMILY",
    line: "A little Christmas gift, made with love.",
  },

  // The story, in the order it's suggested to the family.
  // Each chapter is opened by its gesture (or a tap / → key without a camera).
  // Don't change the "id"s — they pick the visual effect.
  chapters: [
    {
      id: "tree", gesture: "open", label: "Tree",
      hint: "Show an open hand to grow the tree",
      title: "MERRY CHRISTMAS",
      line: "This Christmas feels a little warmer, because of all of you.",
    },
    {
      id: "star", gesture: "point", label: "Star",
      hint: "Point one finger up to light the star",
      title: "WELCOME HOME",
      line: "Thank you for welcoming me into your home, and into your hearts.",
    },
    {
      id: "lights", gesture: "victory", label: "Lights",
      hint: "Make a peace sign to hang the lights",
      title: "MEMORIES",
      line: "Every light on this tree is a memory with you: Sunday Churches, Dinners, Adventures. I really enjoy being part of this family",
    },
    {
      id: "snow", gesture: "thumb", label: "Snow",
      hint: "Give a thumbs up to let it snow",
      title: "LET IT SNOW",
      line: "However cold it gets outside, you guys are home",
    },
    {
      id: "gifts", gesture: "two_open", label: "Gifts",
      hint: "Open both hands to unwrap the gifts",
      title: "FOR EACH OF YOU",
      line: "Under this tree there is a gift for every one of you.",
    },
    {
      id: "heart", gesture: "heart", label: "Heart",
      hint: "Make a heart with both hands",
      // the heart opens the main message; edit it in "finale" below
    },
  ],

  // One gift + name card each, revealed in this order in the "gifts" chapter (first a falling star brings them all:
  // it bursts into one small star per gift, in the gift's colour, and each lands as its box).
  // For each person: their name and role, then your line; the box opens, and once the present is out
  // the label (if any) and then the giftline appear under your line. Both stay until the next gift.
  // color = the gift box, ribbon = the ribbon and bow.
  // gift = what's inside. The box opens and the present comes out as a 3D model:
  //   model: "pen" (writes "Amen") · "fish" · "palette" (paints a pink heart) · "artset" · "book" · "clapper" · "bone" · "ball"   ("" = nothing: the box just opens with light)
  //   label: a short line about the present, shown under your line for a few seconds before the giftline ("" = none)
  //   cover: words on the book's cover ("" = a plain cover)
  //   slate: the word chalked across the clapperboard
  //   tease: up to two words that pop out first, like a jack-in-the-box (the second is on the back of the sign)
  members: [
    {
      name: "Maritess Reyes", role: "Mother", color: "#e8566c", ribbon: "#f6d38b",
      gift: { model: "pen", label: "" },
      line: "You are a very strong mother. Thank you for the warmest welcome tita! ",
      giftline: "Nakakatuwa naman po dahil isa kang magaling na writer!",
    },
    {
      name: "Ritchie Reyes", role: "Father", color: "#3f6fd8", ribbon: "#f6d38b",
      gift: { model: "fish", label: "" },
      line: "Thank you for your trust and kindness And you keep rocking tito Chie galing!",
      giftline: "Pampaganda ng aquarium!",
    },
    {
      name: "Charla Reyes", role: "Twin · My best friend and **t*** ***e", color: "#b98cff", ribbon: "#ffffff",
      gift: { model: "palette", label: "" },
      line: "Thank you talaga Charl! Gift ka talaga ni God sakin!",
      giftline: "Proud ako palagi sayo! ",
    },
    {
      name: "Chelsea Reyes", role: "Twin", color: "#b98cff", ribbon: "#f6d38b",
      gift: { model: "book", cover: "", label: "" },
      line: "Thank you Chelsea! Kahit di man tayo lagi nag daldalan, just know that I appreciate you! ",
      giftline: "Mag aral nang mabuti upang buhay ay bumuti! XD",
    },
    {
      name: "Alaina Reyes", role: "The youngest · Tenten", color: "#4fd1a1", ribbon: "#ff8fb1",
      gift: { model: "clapper", slate: "TENTEN", label: "" },
      line: "Ten out of ten mga luto mo Tenten!",
      giftline: "Isa kang Film enthusiast!",
    },
  ],

  // The dogs get their own little gifts (smaller boxes at the front of the tree),
  // revealed after the family, with a present each (same "gift" fields as above). Remove an entry to remove that gift.
  pets: [
    {
      name: "Cashew", role: "🐾 Good dog", color: "#e0a96d", ribbon: "#e8566c",
      gift: { model: "bone", label: "" },
      line: "A little something for you too, Cashew. Merry Christmas little one!",
    },
    {
      name: "Cassie", role: "🐾 Good dog", color: "#ff8fb1", ribbon: "#ffffff",
      gift: { model: "ball", label: "" },
      line: "And one for you, Cassie. Merry Christmas little big one!",
    },
  ],

  // The main message, opened by the heart gesture.
  finale: {
    title: "THANK YOU",
    family: "Reyes Family",
    signature: "— from Juric",
    line: "Merry Christmas & a Happy New Year · 2026",
  },

  // A hidden extra (🤟 "I love you" sign, or the L key). Set enabled: false to remove it.
  secret: {
    enabled: true,
    gesture: "love",
    title: "CHARLA",
    line: "Thank you for bringing me into the most wonderful family. I love you.",
  },

  settings: {
    music: true,        // soft music-box "Silent Night"
    volume: 0.7,        // 0 … 1
    holdMs: 600,        // how long a gesture is held before it counts (milliseconds)
    cardSeconds: 6,     // how long each name card stays on screen (seconds)
    autoRotate: true,   // the tree slowly turns by itself
  },
};

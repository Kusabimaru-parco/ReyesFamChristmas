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
      line: "Every light on this tree is a memory with you: the laughter, the long dinners, the stories.",
    },
    {
      id: "snow", gesture: "thumb", label: "Snow",
      hint: "Give a thumbs up to let it snow",
      title: "LET IT SNOW",
      line: "However cold it gets outside, your home is always warm.",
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

  // One gift + name card each, revealed in this order in the "gifts" chapter.
  // color = the gift box, ribbon = the ribbon and bow.
  members: [
    {
      name: "Maritess Reyes", role: "Mother", color: "#e8566c", ribbon: "#f6d38b",
      line: "Thank you for the warmest welcome, and for making everyone feel at home.",
    },
    {
      name: "Ritchie Reyes", role: "Father", color: "#3f6fd8", ribbon: "#f6d38b",
      line: "Thank you for your trust, your kindness, and your quiet strength.",
    },
    {
      name: "Charla Reyes", role: "Twin · my future wife", color: "#b98cff", ribbon: "#ffffff",
      line: "Thank you for loving me, and for sharing this beautiful family with me.",
    },
    {
      name: "Chelsea Reyes", role: "Twin", color: "#b98cff", ribbon: "#f6d38b",
      line: "Thank you for the laughter, and for always having your sister's back, and mine.",
    },
    {
      name: "Aliana Reyes", role: "The youngest · Tenten", color: "#4fd1a1", ribbon: "#ff8fb1",
      line: "Thank you for the endless energy and the sweetest smiles, Tenten.",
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

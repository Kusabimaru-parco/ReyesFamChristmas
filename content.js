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
      name: "Charla Reyes", role: "Twin · My best friend and ______ ____", color: "#b98cff", ribbon: "#ffffff",
      gift: { model: "palette", label: "" },
      line: "Thank you talaga Charl! Gift ka talaga ni God sakin!",
      giftline: "Proud ako palagi sayo! ",
    },
    {
      name: "Chelsea Reyes", role: "Twin", color: "#b98cff", ribbon: "#f6d38b",
      gift: { model: "book", cover: "", label: "" },
      line: "Thank you Chelsea! Kahit di man tayo lagi nag daldalan, just know that I appreciate you twin! ",
      giftline: "Mag aral nang mabuti upang buhay ay bumuti! XD",
    },
    {
      name: "Alaina Reyes", role: "The youngest · Tenten", color: "#4fd1a1", ribbon: "#ff8fb1",
      gift: { model: "clapper", slate: "TENTEN", label: "" },
      line: "Kaya pala Tenten kasi 10 out of 10 mga luto!",
      giftline: "Isa kang Film enthusiast my niggling!",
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
  // Opening it shows the "For Charl" password prompt at the top first, then opens her romantic storybook letter.
  secret: {
    enabled: true,
    gesture: "love",
    promptLabel: "For Charl",
    password: "We have all the time in the world",
    title: "For My Sweet Charl",
    subtitle: "We Have All the Time in the World",
    signOff: "From the person who loves you so much,",
    signature: "Juric",
    // Music-box cover of "Sparkle" by RADWIMPS (Your Name OST), converted from your video!
    // (Set to "" anytime if you want the built-in synthesized piano version instead.)
    music: "assets/sparkle.mp3",
    // Each page of the storybook pairs one picture with one paragraph.
    // To put your own pictures in later: place the image files in "assets/" and set photo: "assets/your-photo.jpg"
    // (assets/charla-1.jpg … assets/charla-4.jpg are also ready in assets/ whenever you want to use them!).
    // While photo is "" (or the file isn't there yet), a sweet romantic placeholder is shown.
    pages: [
      {
        photo: "assets/memory1.jpg",
        caption: "Where our journey began",
        text: "For my sweet Charl, we started our journey together as best friends, when I first met you, I always thought of your kakulitan, you are so cute, and pretty. I love the way you dress, your skin, and your special smile. It lights up my whole world. Especially that scene in my head where I am watching you walk towards me, my world slows down and telling myself that you are so beautiful. You quickly became my only favorite.",
      },
      {
        photo: "assets/memory2.jpg",
        caption: "Our first 'friend date'",
        text: "You were actually right what you've said last year, when I said that I was happy to have met you, I said it from my heart, and you replied 'Thank youu! Masaya rin ako na meet kita. Ikaw first new friend ko e.(Also your future husband Hehe) Hindi yan sana kasi mas masaya talaga!!' You are so cute! I really love you even if it was as a friend. Remember that? 'may aaminin ako sayo' Hehe. I almost slipped! then eventually the MOA date, yes its a date! a friend date? Aysus",
      },
      {
        photo: "assets/memory3.jpg",
        caption: "Sundays, trips & family",
        text: "And then I remember the time I confessed to your family and officially began our courtship stage, I remember how I conquered your sadness. You were smiling as I went home. We keep bonding together the Sunday Churches, family events the family trips we've been at, it was all so fun. Now that this year might come to a close, our never ending story and eternal love will continue on forever. I really appreciate everything about you Charl. All the effort I'll never regret",
      },
      {
        photo: "assets/memory4.jpg",
        caption: "All the time in the world",
        text: "Even though di man natuloy lahat ng plans, don't worry my love, this is it mas magiging masaya pa next year and so on! and remember what you told me that 'We have all the time in the world'",
      },
      {
        photo: "assets/memory5.jpg",
        caption: "My missing piece, for eternity",
        text: "I love you Charl my sweet cute pretty baby beautiful wifey one and only love of my life! Because of you, I found my purpose to smile. Its just really you Charl, my love of my life All these days, we carry each others backs, remember its ok to take one step back, but always follow it up with 2 steps forward. I'm so proud that I finally found you, you are the missing piece of my soul Charl. I love you for eternity.",
      },
    ],
  },

  settings: {
    music: true,        // soft music-box "Silent Night"
    volume: 0.7,        // 0 … 1
    holdMs: 600,        // how long a gesture is held before it counts (milliseconds)
    cardSeconds: 6,     // how long each name card stays on screen (seconds)
    autoRotate: true,   // the tree slowly turns by itself
  },
};

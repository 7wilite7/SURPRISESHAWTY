/* ==========================================================================
   THE CINEMA OF US — CONTENT FILE
   --------------------------------------------------------------------------
   Everything personal lives here: names, wording, photos, videos, music.
   You never need to touch js/app.js or css/cinema.css.

   • Text anywhere can use {her}, {me} and {date} — they are filled in for you.
   • Media paths are relative to index.html, e.g. "media/photos/01-beginning-1.jpg".
   • A missing or empty path is fine: an elegant placeholder is shown instead.
   • Anything in [square brackets] is a placeholder for you to replace.
   • Open booth.html (the Director's Booth) to check which files are missing.

   After editing, save and refresh the page. If the page shows a
   "config problem" message, a comma or quote is probably missing.
   ========================================================================== */

window.CINEMA_CONFIG = {

  /* ---------------------------------------------------------------- PEOPLE */
  people: {
    her: "Joanna",
    me:  "Dami"
  },

  /* ------------------------------------------------------------------ SITE */
  site: {
    title:   "The Cinema of Us",
    tagline: "A private screening. A story about us."
  },

  /* ---------------------------------------------------- OPTIONAL PASSCODE
     Leave passcode empty for no gate. If set, she types it on the first
     screen (case and spaces are ignored). This is a sweet touch, NOT real
     security — anyone with the link can read the files.               */
  access: {
    passcode: "",
    prompt:   "Present your invitation code",
    hint:     "[A hint only she would know — e.g. the date we met as DDMMYY]",
    error:    "That code isn't on the guest list. Try again."
  },

  /* ------------------------------------------------- SCENE 1 — PREMIERE */
  premiere: {
    eyebrow:   "By invitation only",
    title:     "The Cinema of Us",
    subtitle:  "A Private Screening",
    exclusive: "Exclusively for",
    guest:     "{her}",
    button:    "Enter the Cinema",
    note:      "Best experienced with sound on"
  },

  /* ------------------------------------------- SCENE 2 — PERSONAL TICKET */
  ticket: {
    brand:     "The Cinema of Us",
    admit:     "Admit One",
    presents:  "A private screening of",
    film:      "The Story of Us",
    guestLabel:"Guest of honour",
    guest:     "{her}",
    date:      "",               // leave empty to use the day she opens it, or e.g. "Saturday 14 February 2027"
    time:      "20:00",
    screen:    "Screen 23",
    location:  "Flat 05",
    row:       "J",
    seat:      "23",            // tip: use a number that means something to you both
    ticketNumber: "auto",        // "auto" makes a unique number from your names + date
    certificate: "Certificate: Forever",
    message:   "I Love You",
    button:    "Claim Your Seat"
  },

  /* --------------------------------------------- SCENE 3 — CINEMA ROOM */
  room: {
    waiting:       "Please take your seat",
    eyebrow:       "Tonight's Feature Presentation",
    title:         "The Story of Us",
    description:   "A collection of moments that made our story special.",
    button:        "Play Film",
    reservedLabel: "Reserved · {her}",
    countdownFrom: 5             // classic film-leader countdown (3–9)
  },

  /* ------------------------------------------------ SCENE 4 — THE TRAILER
     Shot types:
       photo  { src, caption, duration, motion, focus, fit }
       pair   { srcs: [a, b] or [a, b, c], caption, duration }
       video  { src, poster, caption, duration, start, sound, fit }
       card   { lines: [...], style: "quote" | "small" | "title", duration }

     motion: "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "pan-up" | "still"
             (leave out for an automatic, varied choice)
     focus:  which part of the photo to keep in frame, e.g. "center 30%" or "left top"
     fit:    "auto" (default — portrait photos get a soft blurred backdrop),
             "cover" (always fill the screen) or "contain" (never crop)
     video duration: leave out to play the clip's own length (max 15 s)
     sound:  true plays the clip's own audio and lowers the music meanwhile
     voiceover (on a chapter or a shot): an audio file that plays over it   */
  trailer: {
    autoFullscreen:      true,   // go full screen when she presses Play Film
    letterbox:           true,   // cinematic black bars on wide screens
    defaultShotDuration: 5.5,
    defaultCardDuration: 4.5,
    chapterCardDuration: 5.2,
    crossfade:           1.3,    // seconds between shots
    blackDuration:       1.4,    // fade-to-black between chapters
    maxVideoDuration:    17,     // longest a clip may play (seconds)

    intro: [
      { type: "card", style: "small", lines: ["{me} presents"], duration: 3.8 },
      { type: "card", lines: ["Every great story", "begins with a single moment."], duration: 5.2 }
    ],

    chapters: [
      {
        title:    "The Beginning",
        subtitle: "How our story started.",
        voiceover: "",           // e.g. "media/audio/voiceover-1.mp3"
        shots: [
          { type: "photo", src: "media/photos/01-beginning-1.jpg", caption: "Just you and me." },
          { type: "photo", src: "media/photos/01-beginning-2.jpg", caption: "Flowers for my favourite girl." },
          { type: "video", src: "media/videos/01-beginning.mp4",   caption: "Moments I'd replay forever." },
          { type: "card",  lines: ["And somewhere along the way,", "I knew."] },
          { type: "photo", src: "media/photos/01-beginning-3.jpg", caption: "Catching you mid-laugh is my favourite thing." }
        ]
      },
      {
        title:    "The Little Things",
        subtitle: "Our everyday memories, funny moments and experiences.",
        voiceover: "",
        shots: [
          { type: "pair",  srcs: ["media/photos/02-little-1.jpg", "media/photos/02-little-2.jpg"], caption: "Our own kind of superheroes." },
          { type: "photo", src: "media/photos/02-little-3.jpg", caption: "That smile. Every single time." },
          { type: "video", src: "media/videos/02-little.mp4",   caption: "Never a dull moment with you.", sound: true, fit: "contain" },
          { type: "photo", src: "media/photos/02-little-4.jpg", caption: "Always laughing. Always us." },
          { type: "photo", src: "media/photos/02-little-6.jpg", caption: "Lost in a maze, still finding each other." },
          { type: "photo", src: "media/photos/02-little-5.jpg", caption: "Effortlessly you." }
        ]
      },
      {
        title:    "My Favourite Person",
        subtitle: "Everything I appreciate about you.",
        voiceover: "",
        shots: [
          { type: "photo", src: "media/photos/03-favourite-1.jpg", caption: "The smile that changes my whole day.", focus: "center 30%" },
          { type: "card",  lines: ["The way you light up", "every room you walk into."] },
          { type: "photo", src: "media/photos/03-favourite-2.jpg", caption: "You make everything better just by being there." },
          { type: "photo", src: "media/photos/03-favourite-3.jpg", caption: "My favourite kind of silly." }
        ]
      },
      {
        title:    "To Be Continued",
        subtitle: "The future we have yet to experience together.",
        voiceover: "",
        shots: [
          { type: "photo", src: "media/photos/04-continued-1.jpg", caption: "Still choosing you, every single day." },
          { type: "photo", src: "media/photos/04-continued-2.jpg", caption: "Places we'll see together." },
          { type: "photo", src: "media/photos/04-continued-3.jpg", caption: "A home that's ours." },
          { type: "card",  lines: ["The best part of our story", "hasn't been written yet."], duration: 5.5 }
        ]
      }
    ],

    outro: [
      { type: "title", lines: ["The Story of Us"], subline: "Now showing · {date}", duration: 6.5 }
    ]
  },

  /* ------------------------------------------------------------- AUDIO
     Put your files in media/audio/. If a file is missing, a soft
     generated score plays instead (set synthFallback: false to disable). */
  audio: {
    lobby:       "media/audio/lobby.m4a",       // scenes 1–3 ("Do U Wanna", 0:00-1:40)
    lobbyVolume: 0.5,            // opening music is played softer than the film
    soundtrack:  "media/audio/soundtrack.m4a",  // trailer, credits and final screen ("Do U Wanna", 0:18-2:51)
    musicVolume: 0.75,
    voiceVolume: 1.0,
    videoVolume: 1.0,
    duckTo:      0.28,           // music level while a voiceover / video sound plays
    synthFallback: true,
    sfx:         true            // projector clicks, ticket tear, countdown pops
  },

  /* -------------------------------------------- SCENE 5 — END CREDITS
     Each block can have: role, names: [...], line.
     Remove or add blocks freely.                                     */
  credits: {
    title:    "The Story of Us",
    subtitle: "A film by {me}",
    speed:    48,                // scroll speed in pixels per second
    holdFinal: 4500,             // ms to hold the final line
    blocks: [
      { role: "Starring",            names: ["{her}"] },
      { role: "Also starring",       names: ["{me}"] },
      { line: "Based on a true story" },
      { role: "Filmed on location",  names: ["The Jacuzzi"] },
      { role: "Original soundtrack", names: ["“Do U Wanna” — Donell Jones"] },
      { role: "Special thanks",      names: ["Bomb Nigeria"] }
    ],
    finalLine: "The story is far from over.",
    stills: []                   // optional small photos that drift past, e.g. ["media/photos/credits-1.jpg"]
  },

  /* ------------------------------------------- SCENE 6 — FINAL SCREEN */
  finale: {
    photo:     "media/photos/finale-us.jpg",
    focus:     "center 35%",
    quote:     "Thank you for being my favourite story.",
    signature: "— {me}",
    replay:    "Watch the Film Again",
    restart:   "Return to the Premiere"
  },

  /* ----------------------------------------------------------- OPTIONS */
  options: {
    mediaHints: false,           // show file names on placeholders. Set to false before you share it.
    locale:     "en-GB"          // date format
  }
};

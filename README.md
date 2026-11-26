# The Cinema of Us

*A private screening. A story about us.*

A six-scene private premiere for one guest: the premiere, her personal ticket, the cinema room, a four-chapter film trailer, end credits and a final photograph.

It is a plain static website (HTML, CSS and JavaScript). There's nothing to install or build, so it runs on any web host.

```
TheCinemaOfUs/
├── index.html              the experience
├── booth.html              Director's Booth: your private checklist (missing files, placeholder text)
├── content/config.js       ← EVERYTHING personal: names, wording, file paths, music, options
├── media/photos|videos|audio
├── css/cinema.css          design
├── js/app.js               engine (no need to edit)
├── serve.ps1               local preview server for Windows
└── tools/optimise-photos.ps1
```

---

## 1. Make it yours (about 30–60 minutes)

1. **Open `content/config.js`** in any text editor (Notepad works) and replace everything in `[square brackets]`. Start with `people.her` and `people.me`.
2. **Add your photos** to `media/photos/` using the names in `config.js` (for example `01-beginning-1.jpg`), or change the paths in `config.js` to match your own file names.
3. **Run the optimiser** so phone photos load fast and appear the right way up:
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\optimise-photos.ps1
   ```
4. **Add videos** (`media/videos/`) and **music** (`media/audio/`).
5. **Preview it** (see section 2) and open **`/booth.html`**. The Director's Booth lists every file as *Ready*, *Missing* or *Optional* and shows any wording that still has a placeholder.
6. Before you share, set `options.mediaHints: false` in `config.js`. Any placeholder left over then shows as a soft golden-bokeh frame with no file name.

### Editing the film

Each chapter in `config.js` has a list of **shots**. You can reorder, delete or add as many as you like:

| Shot type | Example | Notes |
|---|---|---|
| `photo` | `{ type: "photo", src: "media/photos/x.jpg", caption: "Paris, 2024" }` | Slow cinematic zoom or pan. `motion` (`zoom-in`, `zoom-out`, `pan-left`, `pan-right`, `pan-up`, `still`) and `focus` (`"center 30%"` keeps faces in frame) are optional. Portrait photos automatically get a blurred backdrop instead of being cropped. |
| `pair` | `{ type: "pair", srcs: ["a.jpg", "b.jpg"], caption: "..." }` | 2 or 3 photos side by side (stacked on phones). |
| `video` | `{ type: "video", src: "media/videos/x.mp4", sound: true }` | Plays the whole clip (up to 15 s) unless you set `duration` and/or `start`. `sound: true` plays the clip's audio and lowers the music meanwhile. |
| `card` | `{ type: "card", lines: ["Line one", "Line two"] }` | Elegant title card. `style: "small"` gives spaced capitals; `"title"` gives big gold lettering. |

- Add `duration: 7` to any shot to change its length in seconds.
- Add **voiceover** to a chapter (`voiceover: "media/audio/voiceover-1.mp3"`) or to a single shot. The music lowers automatically while you speak.
- Rename or add chapters freely. The chapter markers on the progress bar update themselves.
- Text can use `{her}`, `{me}` and `{date}` anywhere.

### Optional passcode

Set `access.passcode` (e.g. the date you met, `"140223"`) and a `hint`. She types it on the first screen; spaces and capital letters are ignored. It's a romantic touch, **not security**: anyone with the link can read the files.

---

## 2. Preview on your computer

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Then open <http://localhost:8080/>. Double-clicking `index.html` also works, but some browsers restrict video and audio from files, so use the server for your final check.

**Shortcuts for testing:** `index.html?scene=ticket`, `?scene=room`, `?scene=trailer`, `?scene=trailer&chapter=3`, `?scene=credits`, `?scene=finale`. The same links are on `booth.html`.

**While the film plays:** Space = pause · ← / → = previous/next shot · F = full screen · M = mute · double-click = full screen. On phones, tap to show or hide the controls.

---

## 3. Publish it

Any static host works. The easiest options:

- **Netlify Drop:** go to <https://app.netlify.com/drop> and drag the whole `TheCinemaOfUs` folder onto the page. You get a link in seconds; a free account keeps it online and lets you rename it (e.g. `cinema-of-us-xyz.netlify.app`). To update it, drag the folder again from the site's *Deploys* tab.
- **Cloudflare Pages:** *Workers & Pages → Create → Pages → Upload assets*, then drop the folder.
- **GitHub Pages:** push the folder to a repository and enable Pages. Note that free GitHub Pages sites are public.

**Privacy:** the link is unlisted (and pages carry `noindex`), but anyone who has the link can watch the film and download the photos. Pick a non-obvious site name and only send it to her. If a few photos are very private, consider leaving them out of the online version.

**Size:** keep the whole folder under about 100–150 MB so it loads well on 4G. Optimised photos are about 300–700 KB each. Videos are usually the heaviest part (see below).

### Preparing videos

Use short clips (3–12 s), MP4 with H.264 video and AAC audio, 1080p or 720p, ideally under 10 MB each. Free [HandBrake](https://handbrake.fr) preset *"Fast 1080p30"* does this. With ffmpeg:

```powershell
ffmpeg -i input.mov -vf "scale='min(1920,iw)':-2" -c:v libx264 -crf 24 -preset slow -c:a aac -b:a 128k -movflags +faststart media\videos\01-beginning.mp4
```

### Music

MP3 or M4A, about 2.5 minutes for the trailer (it loops if shorter). Instrumental tracks work best under voiceover. The `lobby` track is optional; without it a soft generated score plays. **Use music you have the right to use.** That's fine for a private link, but avoid uploading copyrighted songs to a public site.

---

## 4. Personal assets checklist

**Words** (all in `content/config.js`; the Booth lists every one that's left):
- [ ] Her name and your name
- [ ] Ticket: screening location, personal message, seat/row (a meaningful number?), date (or leave blank for "the day she opens it")
- [ ] 15 trailer captions and cards (where you met, the moment you knew, the little things, what you adore about her, the future)
- [ ] Credits: places that matter, your song, special thanks
- [ ] Optional: passcode and hint, final-screen quote and signature

**Photos** (12 in the default film plus 1 for the final screen):
- [ ] *The Beginning:* 3 photos from early on (where you met, your first photo together)
- [ ] *The Little Things:* 5 everyday or funny photos (2 of them shown side by side)
- [ ] *My Favourite Person:* 3 photos of her that you love
- [ ] *To Be Continued:* 1 recent photo of you both
- [ ] **Final screen:** your favourite photo of the two of you (landscape works best)

**Videos** (optional; placeholders are used otherwise):
- [ ] `01-beginning.mp4`: an early memory
- [ ] `02-little.mp4`: a funny everyday clip (plays with its own sound)

**Audio:**
- [ ] `soundtrack.mp3`: the trailer score (recommended)
- [ ] `lobby.mp3`: ambient music for the opening scenes (optional)
- [ ] Voiceovers, one per chapter (optional, but very moving: record them on your phone's voice recorder)

---

## 5. Testing report

Tested on 26 Nov 2026 in the Chromium-based preview browser at 1024×768 (desktop) and 375×812 (phone emulation), served by `serve.ps1`. To exercise the real-media code paths I used temporary generated test photos (landscape and portrait), a generated MP4 clip with sound, a test soundtrack and a test voiceover, then deleted them.

| Area | Result |
|---|---|
| Loader, then premiere: letter-by-letter title, searchlights, gold dust, sound button | ✅ |
| Passcode: wrong code shakes and shows the message; correct code (any case or spacing) enters | ✅ |
| Ticket: personalised fields, auto date, auto ticket number with barcode, 3-D tilt, tear-off stub, then room | ✅ |
| Cinema room: curtains open, screen lights up, reserved seat with her name, Play Film | ✅ |
| Film-leader countdown 5→1 with the "2-pop", then fly into the screen and the trailer | ✅ |
| Trailer timeline: intro cards → 4 chapter cards → shots → fade to black → finale title → credits | ✅ (31 segments, about 2:28) |
| Photos: Ken Burns motion, captions, letterbox; portrait photo shown whole on a blurred backdrop | ✅ |
| Split frames (pair): side by side on desktop, stacked on phone | ✅ |
| Video: plays inline, uses its real length (shot time updated automatically), its own sound lowers the music | ✅ |
| Voiceover: music lowers to 28% while speaking and comes back after; pauses and resumes with the film | ✅ |
| Missing media: every missing photo or video shows a styled placeholder, the film never stalls | ✅ |
| Missing music: a generated score plays instead; a music file plays when present | ✅ (both tested) |
| Controls: play/pause, previous/next, chapter markers, seek bar, mute, volume, Leave → room, full-screen button, keyboard | ✅ |
| Credits: roll, hold on "The story is far from over.", then final screen automatically; Skip works | ✅ |
| Final screen: photo with slow zoom, word-by-word quote, Watch Again → trailer, Return → premiere (music stops) | ✅ |
| Phone layout: premiere, vertical ticket, room, trailer controls, "turn sideways" hint, finale | ✅ |
| Director's Booth: media status, dimensions, text placeholders, scene links | ✅ |
| Photo optimiser: 4000×3000 PNG → 2560×1920 JPG (78 KB), original kept | ✅ |
| Console: no script errors (only the expected 404s for photos not yet added) | ✅ |

**Fixed during testing:** the film clock now keeps time even when the browser throttles animation frames (some phones do this in low-power mode). The credits roll start no longer depends on an animation frame. Numbers now use lining figures. The "turn sideways" hint no longer covers captions. The scripts were made ASCII-only for Windows PowerShell 5.1.

**Not verifiable here — please check on the real devices:**
- **Full screen:** the preview browser blocks it. It works on desktop browsers and Android. **iPhone Safari doesn't allow full screen for web pages**, so the film plays edge-to-edge in the browser instead (tip: turn the phone sideways and hide the toolbar).
- **iPhone volume:** iOS ignores web volume sliders. Mute works, and the phone's own volume buttons control loudness.
- **Real sound output** (actually hearing the generated score, effects and ducking) and real phone performance. Play it through once on her likely device before the big night.
- **Safari and Firefox:** written to standard APIs with fallbacks, but only tested in Chromium.

Respects *Reduce Motion*: if it's enabled on her device, zooms and drifting effects are toned down automatically.

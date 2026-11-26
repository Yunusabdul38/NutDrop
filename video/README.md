# NutDrop motion demo

A 48.5s product motion video with a female voiceover built with [Remotion](https://www.remotion.dev) (React → MP4),
using the app's real screens and brand (DM Serif Display + Outfit, editorial paper/ink).

```bash
cd video
npm install
npm run studio            # live preview / scrub the timeline
npm run render            # out/nutdrop.mp4           1080x1080 (X / LinkedIn feed)
npm run render:vertical   # out/nutdrop-vertical.mp4  1080x1920 (Reels / TikTok / Stories)
npm run thumbnail         # out/thumbnail.png 1280x720 and out/thumbnail-square.png 1080x1080
```

- **Music:** an original 120 BPM beat synthesised in code (`scripts/beat.mjs`, no samples, no licensing).
  It is rebuilt before every render; the drop lands on the gift-card flip at 8.0s and every scene cut is on
  a beat (15 frames). To use your own track instead, put it at `public/music.mp3`.
- **Voiceover:** script and timing in `src/voiceover.json`; `scripts/voice.mjs` renders it (runs before every
  render) and the music ducks under each line. Default voice: macOS **Moira**, loudness-normalised to -16 LUFS.
  Another Mac voice: `VOICE="Shelley (English (UK))" npm run render`. For a natural studio-quality narrator, set
  `ELEVENLABS_API_KEY` (and optionally `ELEVENLABS_VOICE_ID`); the script text is then sent to ElevenLabs.
- **Screens:** `public/shots/*.png` are real iOS simulator screenshots of the app (clean status bar:
  `xcrun simctl status_bar booted override --time 9:41`; capture: `xcrun simctl io booted screenshot <file>.png`).
  Re-capture them after UI changes, keeping the same file names.
- **Story / timing:** `src/NutDrop.tsx` (`TIMELINE` at the bottom). Motion primitives live in `src/motion.tsx`.
- Rendering uses your installed Google Chrome (see the `--browser-executable` flag in `package.json`).
- Remotion is free for individuals and small teams; larger companies need a company license.

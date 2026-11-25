# NutDrop motion demo

A ~47s product motion video built with [Remotion](https://www.remotion.dev) (React → MP4),
using the app's real screens and brand (DM Serif Display + Outfit, editorial paper/ink).

```bash
cd video
npm install
npm run studio            # live preview / scrub the timeline
npm run render            # out/nutdrop.mp4           1080x1080 (X / LinkedIn feed)
npm run render:vertical   # out/nutdrop-vertical.mp4  1080x1920 (Reels / TikTok / Stories)
```

- **Music:** drop a royalty-free track at `public/music.mp3` and re-render; it fades in and out automatically.
- **Screens:** `public/shots/*.png` are real iOS simulator captures from the app's dev UI tour
  (`EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=tour`). Re-capture them after UI changes.
- **Story / timing:** `src/NutDrop.tsx` (`TIMELINE` at the bottom). Motion primitives live in `src/motion.tsx`.
- Rendering uses your installed Google Chrome (see the `--browser-executable` flag in `package.json`).
- Remotion is free for individuals and small teams; larger companies need a company license.

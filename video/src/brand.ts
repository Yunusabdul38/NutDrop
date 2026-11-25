import { continueRender, delayRender, staticFile } from 'remotion';

/** NutDrop brand tokens (mirrors src/theme in the app). */
export const c = {
  paper: '#F5F1EA',
  surface: '#FFFDF9',
  sunk: '#ECE6DB',
  ink: '#16130F',
  ink2: '#4A443C',
  muted: '#8C847A',
  line: '#E2DACB',
  red: '#D9482B',
  gold: '#F6C546',
  green: '#1F4A38',
  sage: '#A9C79A',
  navy: '#1B2140',
  pink: '#D85A78',
  teal: '#0F5C63',
  plum: '#5B2A5E',
  amber: '#E1A230',
};

export const serif = 'DM Serif Display';
export const serifItalic = 'DM Serif Display Italic';
export const sans = 'Outfit';

/** Gift-card designs, as in the app's card carousel. */
export const cards = [
  { label: 'Birthday', bg: '#D9482B', ink: '#FFF6EA', accent: '#F6C546' },
  { label: 'Thank you', bg: '#1F4A38', ink: '#F3F0E6', accent: '#A9C79A' },
  { label: 'Celebration', bg: '#1B2140', ink: '#F7EBD0', accent: '#E2B94B' },
  { label: 'Make their day', bg: '#D85A78', ink: '#FFF4EC', accent: '#FBE38B' },
  { label: 'Blessing', bg: '#0F5C63', ink: '#F7F0E2', accent: '#F3D9A4' },
  { label: 'Support', bg: '#5B2A5E', ink: '#FBEFF5', accent: '#E7A5C8' },
];

const faces: [string, string, string][] = [
  [serif, 'fonts/DMSerifDisplay_400Regular.ttf', '400'],
  [serifItalic, 'fonts/DMSerifDisplay_400Regular_Italic.ttf', '400'],
  [sans, 'fonts/Outfit_400Regular.ttf', '400'],
  [sans, 'fonts/Outfit_500Medium.ttf', '500'],
  [sans, 'fonts/Outfit_600SemiBold.ttf', '600'],
  [sans, 'fonts/Outfit_700Bold.ttf', '700'],
  [sans, 'fonts/Outfit_800ExtraBold.ttf', '800'],
];

let loaded = false;
/** Load the brand fonts before the first frame renders. */
export function loadFonts() {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  const handle = delayRender('fonts');
  Promise.all(
    faces.map(async ([family, file, weight]) => {
      const face = new FontFace(family, `url(${staticFile(file)})`, { weight });
      await face.load();
      (document.fonts as unknown as { add(f: FontFace): void }).add(face);
    }),
  )
    .then(() => continueRender(handle))
    .catch(() => continueRender(handle));
}

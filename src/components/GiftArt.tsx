import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { GiftTheme } from '../types/gift';
import { giftThemes } from '../theme';

/**
 * Hand-built pattern artwork for each gift design, drawn on a 340x214 canvas
 * (credit-card proportions) and scaled to fill. Deterministic: no randomness.
 */
const W = 340;
const H = 214;

const star = (cx: number, cy: number, R: number) => {
  const r = R * 0.28;
  return `M${cx},${cy - R} L${cx + r},${cy - r} L${cx + R},${cy} L${cx + r},${cy + r} L${cx},${cy + R} L${cx - r},${cy + r} L${cx - R},${cy} L${cx - r},${cy - r} Z`;
};

/** Leaf shape along a direction (deg), anchored at (x, y). */
const leaf = (x: number, y: number, len: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  const tx = x + Math.cos(a) * len;
  const ty = y + Math.sin(a) * len;
  const nx = -Math.sin(a) * len * 0.32;
  const ny = Math.cos(a) * len * 0.32;
  const mx = (x + tx) / 2;
  const my = (y + ty) / 2;
  return `M${x},${y} Q${mx + nx},${my + ny} ${tx},${ty} Q${mx - nx},${my - ny} ${x},${y} Z`;
};

function Birthday({ c }: { c: (typeof giftThemes)['birthday'] }) {
  return (
    <G>
      <Circle cx={292} cy={44} r={58} fill={c.accent} opacity={0.95} />
      <Circle cx={292} cy={44} r={34} fill={c.background} />
      <Path d="M196 40 l14 -24 l14 24 Z" fill={c.accent2} />
      <Path d="M306 122 l12 -20 l12 20 Z" fill={c.ink} opacity={0.85} />
      <Rect x={250} y={104} width={18} height={18} rx={3} fill={c.ink} opacity={0.9} transform="rotate(18 259 113)" />
      <Rect x={296} y={146} width={14} height={14} rx={3} fill={c.accent} transform="rotate(-24 303 153)" />
      <Circle cx={236} cy={80} r={6} fill={c.accent} />
      <Circle cx={274} cy={140} r={4} fill={c.accent2} />
      <Circle cx={322} cy={190} r={8} fill={c.accent2} opacity={0.9} />
      <Path
        d="M244 184 q9 -12 18 0 t18 0 t18 0 t18 0"
        stroke={c.accent2}
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
      />
    </G>
  );
}

function ThankYou({ c }: { c: (typeof giftThemes)['thank_you'] }) {
  const stem = 'M340 214 C 300 160, 270 110, 228 40';
  const leaves: [number, number, number, number][] = [
    [322, 186, 40, 200],
    [318, 182, 38, 290],
    [300, 156, 42, 195],
    [296, 150, 40, 285],
    [278, 124, 40, 192],
    [274, 118, 36, 280],
    [258, 92, 36, 200],
    [254, 86, 32, 290],
    [240, 62, 30, 210],
  ];
  return (
    <G>
      <Circle cx={300} cy={40} r={70} fill={c.accent2} opacity={0.18} />
      <Path d={stem} stroke={c.accent} strokeWidth={3} fill="none" strokeLinecap="round" />
      {leaves.map(([x, y, len, deg], i) => (
        <Path key={i} d={leaf(x, y, len, deg)} fill={i % 3 === 0 ? c.accent2 : c.accent} opacity={i % 2 ? 0.9 : 1} />
      ))}
      <Circle cx={228} cy={40} r={6} fill={c.accent2} />
    </G>
  );
}

function Celebration({ c }: { c: (typeof giftThemes)['celebration'] }) {
  return (
    <G>
      <Circle cx={300} cy={40} r={96} stroke={c.accent2} strokeWidth={1.5} fill="none" opacity={0.5} />
      <Circle cx={300} cy={40} r={70} stroke={c.accent2} strokeWidth={1.5} fill="none" opacity={0.35} />
      <Path d={star(290, 58, 34)} fill={c.accent} />
      <Path d={star(232, 30, 14)} fill={c.ink} opacity={0.9} />
      <Path d={star(322, 132, 16)} fill={c.accent} opacity={0.85} />
      <Path d={star(240, 118, 9)} fill={c.accent2} />
      {[
        [222, 70],
        [262, 160],
        [330, 92],
        [252, 196],
        [300, 186],
      ].map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={2.5} fill={c.ink} opacity={0.8} />
      ))}
    </G>
  );
}

function Happy({ c }: { c: (typeof giftThemes)['happy'] }) {
  // Sun rays fanning from the top-right corner, a sun, and a smile arc.
  const rays = Array.from({ length: 9 }, (_, i) => {
    const a = ((100 + i * 10) * Math.PI) / 180;
    return `M${W} 0 L${W + Math.cos(a) * 220} ${Math.sin(a) * 220}`;
  });
  return (
    <G>
      {rays.map((d, i) => (
        <Path key={i} d={d} stroke={c.accent2} strokeWidth={i % 2 ? 10 : 4} opacity={0.35} strokeLinecap="round" />
      ))}
      <Circle cx={W - 6} cy={6} r={44} fill={c.accent} />
      <Path d="M246 150 q34 34 68 0" stroke={c.ink} strokeWidth={6} fill="none" strokeLinecap="round" />
      <Circle cx={258} cy={128} r={5} fill={c.ink} />
      <Circle cx={302} cy={128} r={5} fill={c.ink} />
      <Circle cx={212} cy={70} r={4} fill={c.accent} />
      <Circle cx={326} cy={196} r={7} fill={c.accent2} />
    </G>
  );
}

function Blessing({ c }: { c: (typeof giftThemes)['blessing'] }) {
  // A halo: concentric arcs radiating from below the right edge, with a glow and small sparks.
  const arcs = [40, 66, 92, 118, 144];
  return (
    <G>
      <Circle cx={292} cy={120} r={52} fill={c.accent} opacity={0.16} />
      {arcs.map((r, i) => (
        <Circle
          key={r}
          cx={292}
          cy={120}
          r={r}
          stroke={i % 2 ? c.accent2 : c.accent}
          strokeWidth={i === 0 ? 4 : 1.6}
          fill="none"
          opacity={0.85 - i * 0.12}
        />
      ))}
      <Circle cx={292} cy={120} r={14} fill={c.accent} />
      <Path d={star(236, 40, 10)} fill={c.accent} />
      <Path d={star(330, 30, 7)} fill={c.accent2} />
      <Path d={star(250, 196, 6)} fill={c.ink} opacity={0.8} />
    </G>
  );
}

/** Heart centred at (x, y) with half-width r. */
const heart = (x: number, y: number, r: number) =>
  `M${x} ${y + r * 0.9} C ${x - r * 1.6} ${y - r * 0.2}, ${x - r * 0.7} ${y - r * 1.4}, ${x} ${y - r * 0.45} C ${x + r * 0.7} ${y - r * 1.4}, ${x + r * 1.6} ${y - r * 0.2}, ${x} ${y + r * 0.9} Z`;

function Support({ c }: { c: (typeof giftThemes)['support'] }) {
  // Two interlocking rings (together) and a few hearts.
  return (
    <G>
      <Circle cx={262} cy={78} r={48} stroke={c.accent} strokeWidth={10} fill="none" />
      <Circle cx={310} cy={78} r={48} stroke={c.accent2} strokeWidth={10} fill="none" opacity={0.95} />
      <Path d={heart(290, 168, 16)} fill={c.accent} />
      <Path d={heart(236, 158, 8)} fill={c.accent2} />
      <Path d={heart(330, 196, 7)} fill={c.ink} opacity={0.85} />
    </G>
  );
}

function Surprise({ c }: { c: (typeof giftThemes)['surprise'] }) {
  const rings = [36, 64, 92, 120, 148];
  return (
    <G>
      {rings.map((r, i) => (
        <Circle key={r} cx={W} cy={0} r={r} stroke={c.accent} strokeWidth={i % 2 ? 1.5 : 3} fill="none" opacity={0.7} />
      ))}
      <Circle cx={W} cy={0} r={22} fill={c.accent} />
      <Rect x={268} y={148} width={38} height={38} rx={6} fill={c.accent2} transform="rotate(12 287 167)" />
      <Path d="M268 167 h38 M287 148 v38" stroke={c.background} strokeWidth={6} transform="rotate(12 287 167)" />
    </G>
  );
}

export function GiftArt({
  theme,
  width,
  height,
}: {
  theme: GiftTheme;
  width: number | string;
  height: number | string;
}) {
  const c = giftThemes[theme];
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMaxYMid slice"
      pointerEvents="none"
    >
      {theme === 'birthday' ? <Birthday c={c} /> : null}
      {theme === 'thank_you' ? <ThankYou c={c} /> : null}
      {theme === 'celebration' ? <Celebration c={c} /> : null}
      {theme === 'happy' ? <Happy c={c} /> : null}
      {theme === 'blessing' ? <Blessing c={c} /> : null}
      {theme === 'support' ? <Support c={c} /> : null}
      {theme === 'surprise' ? <Surprise c={c} /> : null}
    </Svg>
  );
}

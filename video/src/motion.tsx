import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { c, sans, serif, serifItalic } from './brand';

export const ease = Easing.bezier(0.22, 1, 0.36, 1); // easeOutQuint-ish
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const useSpring = (delay = 0, config: { damping?: number; stiffness?: number; mass?: number } = {}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 16, stiffness: 120, mass: 0.9, ...config } });
};

/**
 * Kinetic headline: each word rises out of a blur, one after another.
 * Wrap a word in *asterisks* to set it in the italic serif (the brand's accent voice).
 */
export function Kinetic({
  text,
  delay = 0,
  stagger = 4,
  size = 84,
  color = c.ink,
  align = 'left',
  lineHeight = 1.05,
  width,
  out,
}: {
  text: string;
  delay?: number;
  stagger?: number;
  size?: number;
  color?: string;
  align?: 'left' | 'center';
  lineHeight?: number;
  width?: number;
  /** Frame (relative) at which the line blurs away. */
  out?: number;
}) {
  const frame = useCurrentFrame();
  const words = text.split(' ');
  const exit = out === undefined ? 1 : interpolate(frame, [out, out + 10], [1, 0], { ...clamp, easing: ease });
  const exitBlur = out === undefined ? 0 : interpolate(frame, [out, out + 10], [0, 14], clamp);
  return (
    <div
      style={{
        width,
        textAlign: align,
        fontSize: size,
        lineHeight,
        color,
        letterSpacing: -size * 0.025,
        opacity: exit,
        filter: `blur(${exitBlur}px)`,
      }}
    >
      {words.map((w, i) => {
        const italic = /^\*.*\*[.,!?]?$/.test(w);
        const clean = w.replace(/\*/g, '');
        const start = delay + i * stagger;
        const p = interpolate(frame, [start, start + 14], [0, 1], { ...clamp, easing: ease });
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              marginRight: size * 0.24,
              fontFamily: italic ? serifItalic : serif,
              opacity: p,
              transform: `translateY(${(1 - p) * size * 0.45}px)`,
              filter: `blur(${(1 - p) * 12}px)`,
            }}
          >
            {clean}
          </span>
        );
      })}
    </div>
  );
}

/** Small uppercase label, like the app's overlines. */
export function Overline({ children, delay = 0, color = c.ink2 }: { children: React.ReactNode; delay?: number; color?: string }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [delay, delay + 12], [0, 1], { ...clamp, easing: ease });
  return (
    <div
      style={{
        fontFamily: sans,
        fontWeight: 700,
        fontSize: 22,
        letterSpacing: 4,
        textTransform: 'uppercase',
        color,
        opacity: p,
        transform: `translateY(${(1 - p) * 12}px)`,
      }}
    >
      {children}
    </div>
  );
}

/** Body copy in Outfit. */
export function Body({ children, delay = 0, color = c.ink2, size = 32, width }: { children: React.ReactNode; delay?: number; color?: string; size?: number; width?: number }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [delay, delay + 14], [0, 1], { ...clamp, easing: ease });
  return (
    <div
      style={{
        fontFamily: sans,
        fontWeight: 400,
        fontSize: size,
        lineHeight: 1.35,
        color,
        width,
        opacity: p,
        transform: `translateY(${(1 - p) * 16}px)`,
      }}
    >
      {children}
    </div>
  );
}

/** Caption pill at the bottom, as in social promos (also makes the video work muted). */
export function Caption({ text, from, to, dark = false }: { text: string; from: number; to: number; dark?: boolean }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [from, from + 8, to - 8, to], [0, 1, 1, 0], clamp);
  if (frame < from || frame > to) return null;
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 44, pointerEvents: 'none' }}>
      <div
        style={{
          fontFamily: sans,
          fontWeight: 500,
          fontSize: 24,
          color: dark ? c.ink : c.paper,
          background: dark ? 'rgba(255,253,249,0.92)' : 'rgba(22,19,15,0.82)',
          padding: '10px 20px',
          borderRadius: 999,
          opacity: p,
          transform: `translateY(${(1 - p) * 8}px)`,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
}

/** A rotated sticker that slaps onto the frame with overshoot. */
export function Sticker({ text, delay = 0, bg = c.red, color = c.ink, rotate = -5, size = 96 }: { text: string; delay?: number; bg?: string; color?: string; rotate?: number; size?: number }) {
  const s = useSpring(delay, { damping: 9, stiffness: 220, mass: 0.7 });
  const frame = useCurrentFrame();
  if (frame < delay) return null;
  const scale = interpolate(s, [0, 1], [2.4, 1]);
  return (
    <div
      style={{
        fontFamily: sans,
        fontWeight: 800,
        fontSize: size,
        letterSpacing: -1,
        color,
        background: bg,
        padding: `${size * 0.22}px ${size * 0.42}px`,
        borderRadius: 14,
        transform: `rotate(${rotate}deg) scale(${scale})`,
        opacity: Math.min(1, s * 3),
        boxShadow: '0 18px 40px rgba(0,0,0,0.35), 0 2px 0 rgba(0,0,0,0.2)',
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
}

/** iPhone-style frame around a real app screenshot. Screens cross-fade when `src` is a list. */
export function Phone({
  screens,
  height: heightProp,
  delay = 0,
  frameStep,
  style,
}: {
  /** One screenshot, or a sequence shown in turn. */
  screens: string[];
  height?: number;
  delay?: number;
  /** Frames per screen when several are given; or explicit start frames. */
  frameStep?: number | number[];
  style?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const height = heightProp ?? (H > W * 1.2 ? 1500 : 1000);
  const enter = useSpring(delay, { damping: 18, stiffness: 90 });
  const width = height * (1206 / 2622);
  const r = width * 0.16;
  const starts = Array.isArray(frameStep)
    ? frameStep
    : screens.map((_, i) => delay + i * (frameStep ?? 60));
  return (
    <div
      style={{
        width: width + 22,
        height: height + 22,
        borderRadius: r + 11,
        background: '#0B0A08',
        padding: 11,
        boxShadow: '0 50px 100px rgba(22,19,15,0.35), 0 12px 30px rgba(22,19,15,0.25), inset 0 0 0 2px #2A2722',
        transform: `translateY(${(1 - enter) * 500 + Math.sin(frame / 28) * 7}px) rotate(${(1 - enter) * 6 + Math.sin(frame / 41) * 0.6}deg)`,
        opacity: Math.min(1, enter * 2),
        position: 'relative',
        ...style,
      }}
    >
      <div style={{ width, height, borderRadius: r, overflow: 'hidden', position: 'relative', background: c.paper }}>
        {screens.map((s, i) => {
          const start = starts[i];
          const o = i === 0 ? 1 : interpolate(frame, [start, start + 8], [0, 1], clamp);
          return (
            <Img
              key={s + i}
              src={staticFile(`shots/${s}.png`)}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: o }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** A NutDrop gift card (the designs from the app), for fans and floats. */
export function GiftCardArt({ bg, ink, accent, label, amount = 21, width = 420 }: { bg: string; ink: string; accent: string; label: string; amount?: number; width?: number }) {
  const h = width / 1.586;
  const k = width / 420;
  return (
    <div
      style={{
        width,
        height: h,
        borderRadius: 26 * k,
        background: bg,
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 30px 60px rgba(22,19,15,0.28)',
        padding: 28 * k,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ position: 'absolute', right: -60 * k, top: -40 * k, width: 220 * k, height: 220 * k, borderRadius: '50%', border: `${22 * k}px solid ${accent}`, opacity: 0.9 }} />
      <div style={{ position: 'absolute', right: 40 * k, bottom: -70 * k, width: 150 * k, height: 150 * k, borderRadius: '50%', background: accent, opacity: 0.35 }} />
      <div>
        <div style={{ fontFamily: serif, fontSize: 30 * k, color: ink }}>NutDrop</div>
        <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 13 * k, letterSpacing: 2.5 * k, color: ink, opacity: 0.85, textTransform: 'uppercase' }}>{label}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 * k }}>
        <span style={{ fontFamily: serif, fontSize: 64 * k, color: ink, lineHeight: 1 }}>{amount}</span>
        <span style={{ fontFamily: sans, fontWeight: 600, fontSize: 20 * k, color: ink }}>sats</span>
      </div>
    </div>
  );
}

/** Feature chip that pops in. */
export function Chip({ children, delay = 0, dark = false }: { children: React.ReactNode; delay?: number; dark?: boolean }) {
  const s = useSpring(delay, { damping: 12, stiffness: 180 });
  return (
    <div
      style={{
        fontFamily: sans,
        fontWeight: 600,
        fontSize: 32,
        color: dark ? c.paper : c.ink,
        background: dark ? c.ink : c.surface,
        border: `2px solid ${dark ? c.ink : c.line}`,
        borderRadius: 999,
        padding: '18px 30px',
        transform: `scale(${interpolate(s, [0, 1], [0.6, 1])}) translateY(${(1 - s) * 30}px)`,
        opacity: Math.min(1, s * 2),
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </div>
  );
}

/** Deterministic confetti burst in the gift's colours. */
export function Confetti({ from, colors, count = 70, originX = 0.5, spread = 2.2 }: { from: number; colors: string[]; count?: number; originX?: number; spread?: number }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = frame - from;
  if (t < 0 || t > 90) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }).map((_, i) => {
        const seed = (n: number) => {
          const x = Math.sin(i * 999 + n * 77) * 10000;
          return x - Math.floor(x);
        };
        const angle = -Math.PI / 2 + (seed(1) - 0.5) * (height > width * 1.2 ? 2.2 : spread);
        const speed = 14 + seed(2) * 20;
        const x = width * (height > width * 1.2 ? 0.5 : originX) + Math.cos(angle) * speed * t;
        const y = height * 0.62 + Math.sin(angle) * speed * t + 0.9 * t * t;
        const rot = seed(3) * 360 + t * (seed(4) * 20 - 10);
        const o = interpolate(t, [0, 5, 70, 90], [0, 1, 1, 0]);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: 12 + seed(5) * 10,
              height: 7 + seed(6) * 6,
              background: colors[i % colors.length],
              transform: `rotate(${rot}deg)`,
              opacity: o,
              borderRadius: 2,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
}

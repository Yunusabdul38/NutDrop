import React from 'react';
import { AbsoluteFill, Audio, Easing, getStaticFiles, interpolate, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { c, cards, loadFonts, sans, serif, serifItalic } from './brand';
import vo from './voiceover.json';
import voDurations from '../public/vo/durations.json';
import { Body, Chip, Confetti, ease, GiftCardArt, Kinetic, Overline, Phone, useSpring } from './motion';

loadFonts();

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Scene shell: its background is revealed by a circular wipe from the centre. */
function Scene({ bg, children, wipe = true }: { bg: string; children: React.ReactNode; wipe?: boolean }) {
  const frame = useCurrentFrame();
  const r = wipe ? interpolate(frame, [0, 16], [0, 150], { ...clamp, easing: ease }) : 150;
  return (
    <AbsoluteFill style={{ background: bg, clipPath: `circle(${r}% at 50% 55%)` }}>
      {/* soft vignette, like a studio backdrop */}
      <AbsoluteFill
        style={{ background: 'radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.08), rgba(0,0,0,0.18) 85%)' }}
      />
      {children}
    </AbsoluteFill>
  );
}

/** Text beside the phone on square, text above it on vertical. */
function Split({ text, phone }: { text: React.ReactNode; phone: React.ReactNode }) {
  const { width, height } = useVideoConfig();
  const vertical = height > width * 1.2;
  return vertical ? (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 150 }}>
      <div style={{ width: 900, display: 'flex', flexDirection: 'column', gap: 22 }}>{text}</div>
      <div style={{ position: 'absolute', bottom: -170 }}>{phone}</div>
    </AbsoluteFill>
  ) : (
    <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', padding: '0 70px', gap: 40 }}>
      <div style={{ width: 500, display: 'flex', flexDirection: 'column', gap: 22 }}>{text}</div>
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center', marginTop: 250 }}>{phone}</div>
    </AbsoluteFill>
  );
}

// ---------------------------------------------------------------- scenes

/** 1. Memory: money used to arrive inside a card. */
function Memory() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = height > width * 1.2;
  const rise = useSpring(4, { damping: 18, stiffness: 80 });
  const open = interpolate(frame, [34, 70], [0, 1], { ...clamp, easing: ease });
  const note = interpolate(frame, [58, 84], [0, 1], { ...clamp, easing: ease });
  const exit = interpolate(frame, [104, 120], [0, 1], { ...clamp, easing: ease });
  return (
    <Scene bg={c.paper} wipe={false}>
      <AbsoluteFill
        style={
          vertical
            ? { alignItems: 'center', paddingTop: 170, gap: 120 }
            : { flexDirection: 'row', alignItems: 'center', padding: '0 80px', gap: 30 }
        }
      >
        <div style={{ width: vertical ? 900 : 470 }}>
          <Kinetic text="Money used to come with a *card.*" size={vertical ? 96 : 80} delay={8} out={104} />
        </div>
        <div
          style={{
            flex: vertical ? undefined : 1,
            display: 'flex',
            justifyContent: 'center',
            perspective: 1600,
            transform: `translateY(${(1 - rise) * 300 + exit * -40}px) scale(${1 - exit * 0.1})`,
            opacity: rise * (1 - exit),
          }}
        >
          {/* banknote slides out of the card */}
          <div style={{ position: 'relative', width: 400, height: 520 }}>
            <div
              style={{
                position: 'absolute',
                left: 70,
                top: 60 - note * 210,
                width: 270,
                height: 140,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #7FA77B, #4E7D5A)',
                border: '3px solid #DDE9D3',
                boxShadow: '0 10px 24px rgba(22,19,15,0.2)',
                transform: `rotate(${-6 + note * 4}deg)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 22px',
                boxSizing: 'border-box',
                fontFamily: serif,
                fontSize: 52,
                color: '#EEF5E8',
              }}
            >
              <span>50</span>
              <div style={{ width: 70, height: 70, borderRadius: '50%', border: '3px solid #DDE9D3' }} />
              <span>50</span>
            </div>
            {/* inside of the card */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 18,
                background: c.surface,
                boxShadow: '0 30px 70px rgba(22,19,15,0.22)',
                padding: 40,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
              }}
            >
              <div style={{ fontFamily: serifItalic, fontSize: 44, color: c.ink, lineHeight: 1.15, opacity: note }}>
                Happy birthday, love. Buy yourself something nice.
              </div>
              <div style={{ fontFamily: serifItalic, fontSize: 34, color: c.ink2, marginTop: 18, opacity: note }}>
                — Mum
              </div>
            </div>
            {/* the front cover swings open */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 18,
                background: c.red,
                transformOrigin: 'left center',
                transform: `rotateY(${-open * 160}deg)`,
                backfaceVisibility: 'hidden',
                boxShadow: '0 30px 70px rgba(22,19,15,0.28)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                overflow: 'hidden',
              }}
            >
              <div style={{ position: 'absolute', right: -70, top: -70, width: 260, height: 260, borderRadius: '50%', border: `34px solid ${c.gold}` }} />
              <div style={{ position: 'absolute', left: -40, bottom: -50, width: 180, height: 180, borderRadius: '50%', background: c.gold, opacity: 0.35 }} />
              <div style={{ fontFamily: serif, fontSize: 72, color: '#FFF6EA', textAlign: 'center', lineHeight: 1 }}>
                Happy
                <br />
                <span style={{ fontFamily: serifItalic }}>birthday</span>
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </Scene>
  );
}

/** 2. Now: a cold stack of notifications. */
function Alerts() {
  const { width, height } = useVideoConfig();
  const vertical = height > width * 1.2;
  const items = [
    { app: 'BANK', time: 'now', title: 'Credit alert', body: 'Transfer received: 5,000.00', d: 22 },
    { app: 'WALLET', time: '1m ago', title: 'Payment received', body: '+0.00021 BTC', d: 34 },
    { app: 'TRANSFER', time: '3m ago', title: 'Completed', body: 'Ref TRX-88412-AB', d: 46 },
  ];
  return (
    <Scene bg={c.ink}>
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: vertical ? 220 : 110, gap: vertical ? 120 : 60 }}>
        <Kinetic text="Now it’s just an *alert.*" size={vertical ? 96 : 84} color={c.paper} delay={4} align="center" width={980} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: vertical ? 860 : 700 }}>
          {items.map((it) => (
            <Notification key={it.app} {...it} />
          ))}
        </div>
      </AbsoluteFill>
    </Scene>
  );
}

function Notification({ app, time, title, body, d }: { app: string; time: string; title: string; body: string; d: number }) {
  const frame = useCurrentFrame();
  const p = useSpring(d, { damping: 17, stiffness: 140 });
  // everything falls away just before the drop
  const fall = interpolate(frame, [108, 122], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <div
      style={{
        background: 'rgba(245,241,234,0.09)',
        border: '1px solid rgba(245,241,234,0.12)',
        borderRadius: 26,
        padding: '22px 26px',
        display: 'flex',
        gap: 20,
        alignItems: 'center',
        transform: `translateY(${(1 - p) * -120 + fall * 700}px) scale(${0.94 + p * 0.06}) rotate(${fall * (d % 2 ? 8 : -8)}deg)`,
        opacity: p * (1 - fall * 0.6),
        filter: `grayscale(1)`,
      }}
    >
      <div style={{ width: 58, height: 58, borderRadius: 14, background: '#3A3630', flexShrink: 0 }} />
      <div style={{ flex: 1, fontFamily: sans }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, fontWeight: 600, letterSpacing: 1.5, color: 'rgba(245,241,234,0.5)' }}>
          <span>{app}</span>
          <span style={{ letterSpacing: 0 }}>{time}</span>
        </div>
        <div style={{ fontSize: 30, fontWeight: 600, color: 'rgba(245,241,234,0.9)', marginTop: 4 }}>{title}</div>
        <div style={{ fontSize: 26, fontWeight: 400, color: 'rgba(245,241,234,0.6)' }}>{body}</div>
      </div>
    </div>
  );
}

/** 3. The drop: a gift card flips in, in colour. Lands on the music's drop. */
function Flip() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = height > width * 1.2;
  const s = useSpring(0, { damping: 11, stiffness: 150, mass: 0.8 });
  const flash = interpolate(frame, [0, 3, 10], [0.0, 0.55, 0], clamp);
  const card = cards[0];
  return (
    <Scene bg={c.paper} wipe={false}>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 70, perspective: 1800 }}>
        <div style={{ transform: `rotateY(${(1 - s) * 120}deg) rotateZ(${(1 - s) * -12}deg) scale(${0.6 + s * 0.4})` }}>
          <GiftCardArt {...card} label="A gift for you" amount={21} width={vertical ? 820 : 640} />
        </div>
        <Kinetic text="Bring the *card* back." size={vertical ? 100 : 86} delay={14} align="center" width={1000} />
      </AbsoluteFill>
      <Confetti from={2} colors={[c.red, c.gold, c.pink, c.teal]} count={90} originX={0.5} spread={2.6} />
      <AbsoluteFill style={{ background: '#fff', opacity: flash }} />
    </Scene>
  );
}

/** 4. Brand reveal. */
function Logo() {
  const frame = useCurrentFrame();
  const s = useSpring(4, { damping: 14, stiffness: 100 });
  const tracking = interpolate(frame, [4, 40], [30, -3], { ...clamp, easing: ease });
  return (
    <Scene bg={c.paper}>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 18 }}>
        <div
          style={{
            fontFamily: serif,
            fontSize: 180,
            color: c.ink,
            letterSpacing: tracking,
            transform: `scale(${0.9 + s * 0.1})`,
            opacity: s,
          }}
        >
          NutDrop
        </div>
        <Body delay={22} size={40} color={c.ink2}>
          Give money a little more <span style={{ fontFamily: serifItalic, color: c.ink }}>meaning.</span>
        </Body>
      </AbsoluteFill>
    </Scene>
  );
}

/** 5. Create a gift: amount, design, note. */
function Create() {
  const frame = useCurrentFrame();
  return (
    <Scene bg={c.paper}>
      {/* the card designs fan out behind the phone while "Pick a card" is on screen */}
      <CardFan from={84} to={160} />
      <Split
        text={
          <>
            <Overline delay={6}>Send a gift</Overline>
            <Kinetic text="Pick an amount." size={76} delay={10} out={70} />
            {frame > 80 ? <Kinetic text="Pick a *card.*" size={76} delay={82} out={150} /> : null}
            {frame > 160 ? <Kinetic text="Say something *real.*" size={76} delay={162} /> : null}
          </>
        }
        phone={<Phone screens={['send-amount', 'send-design', 'send-personalize']} frameStep={[0, 82, 162]} delay={4} />}
      />
    </Scene>
  );
}

function CardFan({ from, to }: { from: number; to: number }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  if (frame < from - 2 || frame > to + 12) return null;
  const vertical = height > width * 1.2;
  const out = interpolate(frame, [to, to + 12], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {cards.map((card, i) => {
        const p = interpolate(frame, [from + i * 3, from + i * 3 + 18], [0, 1], { ...clamp, easing: ease });
        const angle = (i - 2.5) * 11;
        const cx = vertical ? width / 2 : width * 0.71;
        const cy = vertical ? height * 0.36 : height * 0.56;
        return (
          <div
            key={card.label}
            style={{
              position: 'absolute',
              left: cx - 120,
              top: cy - 240,
              transformOrigin: '50% 420%',
              transform: `rotate(${angle * p}deg) translateY(${(1 - p) * 60}px) scale(${0.7 + p * 0.3})`,
              opacity: p * out,
            }}
          >
            <GiftCardArt {...card} width={240} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/** 6. The claim moment: the envelope opens. */
function Claim() {
  const frames = ['claim-closed', 'envelope-seal', 'envelope-flap', 'envelope-card', 'claim-revealed', 'claim-success'];
  const starts = [0, 46, 58, 70, 84, 140];
  return (
    <Scene bg={c.navy}>
      <Split
        text={
          <>
            <Overline delay={6} color={c.gold}>
              Share a link or QR
            </Overline>
            <Kinetic text="They open it like a *real* gift." size={76} color={c.paper} delay={10} />
            <Body delay={40} color="rgba(247,235,208,0.8)">
              An envelope, a card, your note. Then the sats land in their wallet.
            </Body>
          </>
        }
        phone={<Phone screens={frames} frameStep={starts} delay={2} />}
      />
      <Confetti from={86} colors={[c.gold, '#F7EBD0', c.red, c.sage]} originX={0.73} spread={1.1} />
    </Scene>
  );
}

/** 7. Giveaways locked behind a riddle. */
function Giveaway() {
  return (
    <Scene bg={c.ink}>
      <Split
        text={
          <>
            <Overline delay={6} color={c.gold}>
              Giveaways
            </Overline>
            <Kinetic text="Lock it behind a *riddle.*" size={76} color={c.paper} delay={10} />
            <Kinetic text="First to crack it *wins.*" size={76} color={c.gold} delay={50} />
          </>
        }
        phone={<Phone screens={['giveaway-success', 'claim-locked']} frameStep={[0, 100]} delay={2} />}
      />
    </Scene>
  );
}

/** 8. Fundraisers. */
function Fundraise() {
  return (
    <Scene bg={c.plum}>
      <Split
        text={
          <>
            <Overline delay={6} color="#E7A5C8">
              Fundraisers
            </Overline>
            <Kinetic text="Raise for a *cause.*" size={76} color="#FBEFF5" delay={10} />
            <Body delay={40} color="rgba(251,239,245,0.82)">
              One link anyone can give to. Every donation is locked so only the organizer can collect it.
            </Body>
          </>
        }
        phone={<Phone screens={['fund-public', 'fund-donate']} frameStep={[0, 95]} delay={2} />}
      />
    </Scene>
  );
}

/** 9. Why people trust it. */
function Proof() {
  const chips = ['Real bitcoin ecash', 'No sign-up to receive', 'Sender covers the fees', 'Back up with 12 words', 'Private by design'];
  return (
    <Scene bg={c.paper}>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 36, padding: 70 }}>
        <Kinetic text="Built on *Cashu.*" size={84} delay={4} align="center" />
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 18, maxWidth: 920 }}>
          {chips.map((t, i) => (
            <Chip key={t} delay={22 + i * 6} dark={i === 0}>
              {t}
            </Chip>
          ))}
        </div>
      </AbsoluteFill>
    </Scene>
  );
}

/** 10. End card. */
function End() {
  const frame = useCurrentFrame();
  const s = useSpring(4, { damping: 15, stiffness: 100 });
  const glow = interpolate(frame, [0, 120], [0.85, 1.05]);
  return (
    <Scene bg={c.ink}>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 22 }}>
        <div style={{ position: 'absolute', width: 700, height: 700, borderRadius: '50%', background: 'radial-gradient(circle, rgba(246,197,70,0.18), transparent 65%)', transform: `scale(${glow})` }} />
        <div style={{ fontFamily: serif, fontSize: 150, color: c.paper, transform: `scale(${0.92 + s * 0.08})`, opacity: s }}>NutDrop</div>
        <Body delay={14} size={40} color="rgba(245,241,234,0.85)">
          Give money a little more <span style={{ fontFamily: serifItalic, color: c.gold }}>meaning.</span>
        </Body>
        <div style={{ height: 24 }} />
        <Body delay={30} size={26} color="rgba(245,241,234,0.6)">
          Built on Cashu · Nut November 2026
        </Body>
      </AbsoluteFill>
    </Scene>
  );
}

// ---------------------------------------------------------------- timeline

/** Scene lengths in frames. 120 BPM at 30fps = 15 frames per beat, so every cut lands on a beat. */
export const TIMELINE: [React.FC, number][] = [
  [Memory, 120], // beats 0-8
  [Alerts, 120], // beats 8-16
  [Flip, 90], // beat 16: the drop
  [Logo, 90],
  [Create, 255],
  [Claim, 210],
  [Giveaway, 180],
  [Fundraise, 165],
  [Proof, 105],
  [End, 120], // outro
];
export const TOTAL = TIMELINE.reduce((n, [, d]) => n + d, 0);

/** Soundtrack: public/music.wav (generated by scripts/beat.mjs) or your own public/music.mp3. */
const music = getStaticFiles().find((f) => f.name === 'music.mp3' || f.name === 'music.wav');

/** Voiceover lines (scripts/voice.mjs renders them into public/vo/). */
const voFiles = new Map(getStaticFiles().map((f) => [f.name, f.src]));
const voLines = vo.lines
  .map((l) => ({ ...l, src: voFiles.get(`vo/${l.id}.wav`) }))
  .filter((l): l is typeof l & { src: string } => !!l.src);

/** Music level: full in the gaps, ducked under the voice, faded at both ends. */
function musicVolume(f: number) {
  const fade = interpolate(f, [0, 20, TOTAL - 45, TOTAL], [0, 1, 1, 0], clamp);
  let duck = 1;
  voLines.forEach((l) => {
    const seconds = (voDurations as Record<string, number>)[l.id] ?? 3;
    const end = l.at + Math.ceil(seconds * 30);
    duck = Math.min(duck, interpolate(f, [l.at - 6, l.at, end - 4, end + 8], [1, 0.32, 0.32, 1], clamp));
  });
  return 0.85 * fade * duck;
}

export function NutDrop() {
  let at = 0;
  return (
    <AbsoluteFill style={{ background: c.ink, fontFamily: sans }}>
      {music ? (
        <Audio src={music.src} volume={musicVolume} />
      ) : null}
      {voLines.map((l) => (
        <Sequence key={l.id} from={l.at}>
          <Audio src={l.src} volume={1} />
        </Sequence>
      ))}
      {TIMELINE.map(([S, d], i) => {
        const from = at;
        at += d;
        // Scenes overlap their successor's wipe by a few frames for a seamless cut.
        return (
          <Sequence key={i} from={from} durationInFrames={d + 16}>
            <S />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}

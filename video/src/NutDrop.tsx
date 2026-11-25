import React from 'react';
import { AbsoluteFill, Audio, getStaticFiles, interpolate, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { c, cards, loadFonts, sans, serif, serifItalic } from './brand';
import { Body, Caption, Chip, Confetti, ease, GiftCardArt, Kinetic, Overline, Phone, Sticker, useSpring } from './motion';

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

/** 1. Hook. */
function Hook() {
  return (
    <Scene bg={c.ink} wipe={false}>
      <AbsoluteFill style={{ justifyContent: 'center', padding: '0 90px', gap: 26 }}>
        <Kinetic text="Sending money is easy." size={92} color={c.paper} delay={6} out={110} />
        <Kinetic text="Giving it *well* isn’t." size={92} color={c.paper} delay={40} out={110} />
      </AbsoluteFill>
      <Caption text="Money is easy to send. It’s hard to give." from={8} to={112} />
    </Scene>
  );
}

/** 2. Why it feels cold today. */
function Pain() {
  const items = [
    { t: 'Bank transfer', s: 'Feels like paying a bill', x: -230, y: -210, r: -4, d: 2 },
    { t: '0x71C…9A2B?', s: 'Crypto address', x: 200, y: -10, r: 5, d: 16, mono: true },
    { t: 'Gift card', s: 'Expires in 12 months', x: -170, y: 200, r: 3, d: 30 },
  ];
  return (
    <Scene bg={c.ink}>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
        {items.map((it) => (
          <Float key={it.t} {...it} />
        ))}
      </AbsoluteFill>
      <Caption text="Transfers feel like bills. Addresses get in the way. Gift cards expire." from={8} to={118} />
    </Scene>
  );
}

function Float({ t, s, x, y, r, d, mono }: { t: string; s: string; x: number; y: number; r: number; d: number; mono?: boolean }) {
  const frame = useCurrentFrame();
  const p = useSpring(d, { damping: 14, stiffness: 110 });
  const drift = Math.sin((frame + d * 3) / 22) * 6;
  return (
    <div
      style={{
        position: 'absolute',
        transform: `translate(${x}px, ${y + drift + (1 - p) * 80}px) rotate(${r}deg) scale(${0.85 + p * 0.15})`,
        opacity: p,
        background: '#24201A',
        border: '1.5px solid #3A342C',
        borderRadius: 22,
        padding: '32px 42px',
        minWidth: 400,
      }}
    >
      <div style={{ fontFamily: mono ? 'Menlo, monospace' : sans, fontWeight: 700, fontSize: 50, color: c.paper }}>{t}</div>
      <div style={{ fontFamily: sans, fontWeight: 500, fontSize: 30, color: '#E58B6F', marginTop: 8 }}>{s}</div>
    </div>
  );
}

/** 3. The turn. */
function NotAnymore() {
  return (
    <Scene bg={c.ink}>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
        <Sticker text="NOT ANYMORE." delay={4} bg={c.red} color={c.paper} rotate={-6} size={104} />
      </AbsoluteFill>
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
      <Caption text="Choose any amount in sats, a design, and a personal note." from={10} to={250} dark />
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
      <Caption text="No account needed to open it. Sender covers the fees." from={20} to={200} />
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
      <Caption text="Post the QR anywhere. The answer decrypts the gift on their phone." from={20} to={170} />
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
      <Caption text="Unlisted. Only people you share it with can find it." from={20} to={160} />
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

export const TIMELINE: [React.FC, number][] = [
  [Hook, 115],
  [Pain, 125],
  [NotAnymore, 70],
  [Logo, 90],
  [Create, 255],
  [Claim, 210],
  [Giveaway, 175],
  [Fundraise, 165],
  [Proof, 100],
  [End, 120],
];
export const TOTAL = TIMELINE.reduce((n, [, d]) => n + d, 0);

/** Optional soundtrack: drop a royalty-free track at public/music.mp3 and re-render. */
const music = getStaticFiles().find((f) => f.name === 'music.mp3');

export function NutDrop() {
  let at = 0;
  return (
    <AbsoluteFill style={{ background: c.ink, fontFamily: sans }}>
      {music ? (
        <Audio
          src={music.src}
          volume={(f) => interpolate(f, [0, 20, TOTAL - 45, TOTAL], [0, 0.8, 0.8, 0], clamp)}
        />
      ) : null}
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

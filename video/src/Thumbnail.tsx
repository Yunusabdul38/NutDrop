import React from 'react';
import { AbsoluteFill, Img, staticFile, useVideoConfig } from 'remotion';
import { c, cards, loadFonts, sans, serif, serifItalic } from './brand';
import { GiftCardArt } from './motion';

loadFonts();

/** Video thumbnail / cover: headline, the opened gift on a phone, a gift card in front. */
export function Thumbnail() {
  const { width, height } = useVideoConfig();
  const square = Math.abs(width - height) < 10;
  const phoneH = square ? 760 : 640;
  const phoneW = phoneH * (1206 / 2622);
  return (
    <AbsoluteFill style={{ background: c.ink, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${square ? '70% 70%' : '75% 50%'}, rgba(246,197,70,0.28), rgba(217,72,43,0.12) 35%, transparent 65%)`,
        }}
      />
      {/* headline */}
      <div
        style={{
          position: 'absolute',
          left: square ? 70 : 70,
          top: square ? 80 : 0,
          bottom: square ? undefined : 0,
          width: square ? 940 : 600,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 22,
        }}
      >
        <div style={{ fontFamily: sans, fontWeight: 700, fontSize: square ? 30 : 24, letterSpacing: 5, color: c.gold }}>
          NUTDROP
        </div>
        <div style={{ fontFamily: serif, fontSize: square ? 128 : 104, lineHeight: 0.98, color: c.paper, letterSpacing: -2 }}>
          Bring the <span style={{ fontFamily: serifItalic, color: c.gold }}>card</span> back.
        </div>
        <div style={{ fontFamily: sans, fontWeight: 500, fontSize: square ? 34 : 30, color: 'rgba(245,241,234,0.75)', marginTop: 6 }}>
          Bitcoin gifts that feel like gifts.
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
          {['Built on Cashu', 'No sign-up to receive'].map((t) => (
            <div
              key={t}
              style={{
                fontFamily: sans,
                fontWeight: 600,
                fontSize: square ? 24 : 20,
                color: c.paper,
                border: '2px solid rgba(245,241,234,0.25)',
                borderRadius: 999,
                padding: '10px 18px',
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
      {/* phone with the opened gift */}
      <div
        style={{
          position: 'absolute',
          right: square ? 70 : 90,
          top: square ? 540 : 50,
          transform: 'rotate(6deg)',
          width: phoneW + 20,
          height: phoneH + 20,
          borderRadius: phoneW * 0.16 + 10,
          background: '#0B0A08',
          padding: 10,
          boxShadow: '0 40px 90px rgba(0,0,0,0.55), inset 0 0 0 2px #2A2722',
        }}
      >
        <div style={{ width: phoneW, height: phoneH, borderRadius: phoneW * 0.16, overflow: 'hidden' }}>
          <Img src={staticFile('shots/claim-revealed.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      </div>
      {/* gift card in front */}
      <div
        style={{
          position: 'absolute',
          right: square ? 330 : 300,
          top: square ? 700 : 400,
          transform: 'rotate(-9deg)',
        }}
      >
        <GiftCardArt {...cards[0]} label="A gift for you" amount={21} width={square ? 430 : 380} />
      </div>
    </AbsoluteFill>
  );
}

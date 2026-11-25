// Original NutDrop soundtrack, synthesised from scratch (no samples, no licensing).
// 120 BPM = one beat every 15 video frames at 30fps, so scene cuts land on the beat.
//
//   beats  0-16  intro: warm pad, soft ticks, sub pulse, rising filter + riser
//   beat   16    DROP (the gift card flips in): impact
//   beats 16-88  groove: kick, clap, hats, bass, plucked arpeggio, sidechained pad
//   beats 88-end outro: pad + last chord ring out
//
// Usage: node scripts/beat.mjs <seconds> <out.wav> [whooshFrame,...]
import { writeFileSync } from 'node:fs';

const SR = 44100;
const BPM = 120;
const BEAT = 60 / BPM;
const seconds = Number(process.argv[2] ?? 47.5);
const out = process.argv[3] ?? 'public/music.wav';
const whooshFrames = (process.argv[4] ?? '').split(',').filter(Boolean).map(Number);
const N = Math.ceil(seconds * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);

const DROP = 16; // beat
const OUTRO = Math.floor(seconds / BEAT) - 8;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

// Fmaj9 - Em7 - Dm9 - Cmaj9, two bars each (MIDI notes)
const CHORDS = [
  [53, 57, 60, 64, 67], // F A C E G
  [52, 55, 59, 62, 66], // E G B D F#
  [50, 53, 57, 60, 64], // D F A C E
  [48, 52, 55, 59, 62], // C E G B D
];
const BASS = [41, 40, 38, 36];
const chordAt = (beat) => Math.floor(beat / 8) % 4;

let seed = 7;
const noise = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
};

const add = (i, l, r = l) => {
  if (i >= 0 && i < N) {
    L[i] += l;
    R[i] += r;
  }
};

// ---- sidechain envelope (kick ducks pad + bass during the groove)
const duck = new Float32Array(N).fill(1);
for (let b = DROP; b < OUTRO; b++) {
  const s = Math.floor(b * BEAT * SR);
  for (let k = 0; k < SR * 0.3; k++) {
    const t = k / SR;
    const g = 1 - 0.55 * Math.exp(-t / 0.09);
    if (s + k < N) duck[s + k] = Math.min(duck[s + k], g);
  }
}

// ---- pad: detuned saws through a one-pole low-pass that opens across the intro
{
  const voices = [];
  for (let c = 0; c < 4; c++) for (const n of CHORDS[c]) for (const d of [-0.07, 0.07]) voices.push({ c, f: mtof(n + d) });
  const phase = new Float64Array(voices.length);
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const beat = t / BEAT;
    const c = chordAt(beat);
    let sl = 0;
    let sr = 0;
    voices.forEach((v, k) => {
      if (v.c !== c) return;
      phase[k] = (phase[k] + v.f / SR) % 1;
      const saw = phase[k] * 2 - 1;
      if (k % 2) sl += saw;
      else sr += saw;
    });
    const open = beat < DROP ? 0.02 + 0.1 * (beat / DROP) ** 2 : beat > OUTRO ? 0.06 : 0.09;
    lpL += open * (sl - lpL);
    lpR += open * (sr - lpR);
    const fadeIn = Math.min(1, t / 2);
    const fadeOut = Math.min(1, (seconds - t) / 3);
    const g = 0.085 * fadeIn * fadeOut * (beat >= DROP && beat < OUTRO ? duck[i] : 1);
    add(i, lpL * g, lpR * g);
  }
}

// ---- drums
function kick(at, gain = 0.62) {
  const s = Math.floor(at * SR);
  let ph = 0;
  for (let k = 0; k < SR * 0.45; k++) {
    const t = k / SR;
    const f = 45 + 110 * Math.exp(-t / 0.035);
    ph += (2 * Math.PI * f) / SR;
    const v = Math.tanh(1.6 * Math.sin(ph)) * Math.exp(-t / 0.16) * gain;
    add(s + k, v);
  }
}
function clap(at, gain = 0.32) {
  const s = Math.floor(at * SR);
  let hp = 0;
  let prev = 0;
  for (let k = 0; k < SR * 0.25; k++) {
    const t = k / SR;
    const n = noise();
    hp = 0.92 * (hp + n - prev);
    prev = n;
    const env = (t < 0.03 ? Math.exp(-((t % 0.01) / 0.004)) : 1) * Math.exp(-t / 0.07);
    add(s + k, hp * env * gain * 0.9, hp * env * gain);
  }
}
function hat(at, gain = 0.09, open = false, pan = 0) {
  const s = Math.floor(at * SR);
  let hp = 0;
  let prev = 0;
  const len = open ? 0.22 : 0.05;
  for (let k = 0; k < SR * len; k++) {
    const t = k / SR;
    const n = noise();
    hp = 0.6 * (hp + n - prev);
    prev = n;
    const v = hp * Math.exp(-t / (open ? 0.07 : 0.015)) * gain;
    add(s + k, v * (1 - pan), v * (1 + pan));
  }
}

const totalBeats = Math.floor(seconds / BEAT);
for (let b = 0; b < totalBeats; b++) {
  const at = b * BEAT;
  if (b < DROP) {
    // intro: soft ticks on the offbeat, a sub heartbeat in the last bars
    hat(at + BEAT / 2, 0.035, false, 0.3);
    if (b >= 8 && b % 2 === 0) kick(at, 0.35);
  } else if (b < OUTRO) {
    kick(at);
    if (b % 2 === 1) clap(at);
    hat(at + BEAT / 2, 0.07, true, -0.2);
    hat(at + BEAT / 4, 0.03, false, 0.4);
    hat(at + (3 * BEAT) / 4, 0.03, false, 0.4);
  } else if (b === OUTRO) {
    kick(at, 0.7);
  }
}

// ---- riser into the drop (filtered noise sweep + pitch climb)
{
  const s = Math.floor((DROP - 4) * BEAT * SR);
  const len = Math.floor(4 * BEAT * SR);
  let lp = 0;
  let ph = 0;
  for (let k = 0; k < len; k++) {
    const p = k / len;
    lp += (0.01 + 0.3 * p * p) * (noise() - lp);
    ph += (2 * Math.PI * (200 + 1400 * p * p)) / SR;
    const v = (lp * 0.5 + Math.sin(ph) * 0.05) * p * p * 0.6;
    add(s + k, v, v);
  }
}

// ---- drop impact: big kick + crash
{
  kick(DROP * BEAT, 0.9);
  const s = Math.floor(DROP * BEAT * SR);
  let hp = 0;
  let prev = 0;
  for (let k = 0; k < SR * 2.2; k++) {
    const t = k / SR;
    const n = noise();
    hp = 0.7 * (hp + n - prev);
    prev = n;
    const v = hp * Math.exp(-t / 0.7) * 0.12;
    add(s + k, v * 0.9, v);
  }
}

// ---- bass: one note per chord with a syncopated pattern, sidechained
for (let b = DROP; b < OUTRO; b++) {
  const pattern = [1, 0, 0.6, 0, 1, 0, 0.6, 0.8][b % 8];
  if (!pattern) continue;
  const f = mtof(BASS[chordAt(b)]);
  const s = Math.floor((b + 0.5) * BEAT * SR);
  let ph = 0;
  for (let k = 0; k < SR * BEAT * 0.9; k++) {
    const t = k / SR;
    ph += (2 * Math.PI * f) / SR;
    const v = Math.tanh(2 * Math.sin(ph) + 0.6 * Math.sin(2 * ph)) * Math.exp(-t / 0.35) * 0.22 * pattern;
    add(s + k, v * duck[Math.min(N - 1, s + k)]);
  }
}

// ---- plucked arpeggio (Karplus-Strong), panned, from the drop to the end
for (let step = 8 * 2; step < (OUTRO + 6) * 2; step++) {
  const beat = step / 2;
  const notes = CHORDS[chordAt(beat)];
  const order = [0, 2, 4, 1, 3, 2, 4, 3];
  const note = notes[order[step % 8]] + 12;
  const f = mtof(note);
  const s = Math.floor(beat * BEAT * SR);
  const period = Math.round(SR / f);
  const buf = new Float32Array(period).map(() => noise() * 0.5);
  let idx = 0;
  const pan = step % 2 ? 0.45 : -0.45;
  const fade = beat < DROP ? 0.55 : beat > OUTRO ? Math.max(0, 1 - (beat - OUTRO) / 6) : 1;
  for (let k = 0; k < SR * 0.9; k++) {
    const nxt = (idx + 1) % period;
    const v = buf[idx];
    buf[idx] = 0.497 * (buf[idx] + buf[nxt]);
    idx = nxt;
    const g = 0.22 * fade;
    add(s + k, v * g * (1 - pan), v * g * (1 + pan));
  }
}

// ---- whooshes on scene changes (band-passed noise sweep, soft)
for (const fr of whooshFrames) {
  const centre = fr / 30;
  const s = Math.floor((centre - 0.35) * SR);
  const len = Math.floor(0.6 * SR);
  let lp = 0;
  let lp2 = 0;
  for (let k = 0; k < len; k++) {
    const p = k / len;
    const cut = 0.02 + 0.25 * Math.sin(Math.PI * p);
    lp += cut * (noise() - lp);
    lp2 += cut * (lp - lp2);
    const v = (lp - lp2) * Math.sin(Math.PI * p) ** 2 * 0.55;
    add(s + k, v * (1 - p), v * p * 1.2);
  }
}

// ---- simple stereo reverb (cross-fed feedback delays) for space
{
  const taps = [
    [Math.floor(SR * 0.0297), 0.32],
    [Math.floor(SR * 0.0371), 0.3],
    [Math.floor(SR * 0.0411), 0.28],
    [Math.floor(SR * 0.0437), 0.26],
  ];
  const wetL = new Float32Array(N);
  const wetR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let l = 0;
    let r = 0;
    for (const [d, g] of taps) {
      if (i >= d) {
        l += (L[i - d] + wetR[i - d]) * g * 0.5;
        r += (R[i - d] + wetL[i - d]) * g * 0.5;
      }
    }
    wetL[i] = l;
    wetR[i] = r;
  }
  for (let i = 0; i < N; i++) {
    L[i] += wetL[i] * 0.35;
    R[i] += wetR[i] * 0.35;
  }
}

// ---- master: gentle saturation, normalise to -1 dBFS, write 16-bit WAV
let peak = 0;
for (let i = 0; i < N; i++) {
  L[i] = Math.tanh(L[i] * 1.2);
  R[i] = Math.tanh(R[i] * 1.2);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const gain = 0.89 / (peak || 1);
const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.round(L[i] * gain * 32767), i * 4);
  data.writeInt16LE(Math.round(R[i] * gain * 32767), i * 4 + 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(SR, 24);
header.writeUInt32LE(SR * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);
writeFileSync(out, Buffer.concat([header, data]));
console.log(`wrote ${out} (${seconds}s, ${whooshFrames.length} whooshes)`);

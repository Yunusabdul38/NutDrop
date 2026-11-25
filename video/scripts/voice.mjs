// Generates the voiceover lines in src/voiceover.json as public/vo/<id>.wav.
//
// Voice:
//   - ELEVENLABS_API_KEY set  -> ElevenLabs text-to-speech (natural; voice via ELEVENLABS_VOICE_ID)
//   - otherwise               -> macOS `say` (VOICE env, default Moira). Install a Premium/Enhanced
//                                voice in System Settings > Accessibility > Spoken Content for better quality.
// Each line must finish before the next one starts; the script warns when one runs long.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const FPS = 30;
const { lines } = JSON.parse(readFileSync(new URL('../src/voiceover.json', import.meta.url), 'utf8'));
const dir = new URL('../public/vo/', import.meta.url).pathname;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const key = process.env.ELEVENLABS_API_KEY?.trim();
const voice = process.env.VOICE ?? 'Moira';
const rate = process.env.VOICE_RATE ?? '175';

async function eleven(text, out) {
  const id = process.env.ELEVENLABS_VOICE_ID ?? 'EXAVITQu4vr4xnSDxMaL'; // a warm female narrator voice
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: process.env.ELEVENLABS_MODEL ?? 'eleven_multilingual_v2',
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const mp3 = `${out}.mp3`;
  writeFileSync(mp3, Buffer.from(await res.arrayBuffer()));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mp3, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '2', out]);
  rmSync(mp3);
}

function local(text, out) {
  const aiff = `${out}.aiff`;
  execFileSync('say', ['-v', voice, '-r', rate, '-o', aiff, text]);
  // gentle polish: high-pass, light compression, a touch of room
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-i', aiff,
    '-af', 'highpass=f=90,acompressor=threshold=-18dB:ratio=3:attack=5:release=120,aecho=0.8:0.5:40:0.12,loudnorm=I=-16:TP=-1.5:LRA=11',
    '-ar', '44100', '-ac', '2', out,
  ]);
  rmSync(aiff);
}

const durations = {};
for (const l of lines) {
  const out = `${dir}${l.id}.wav`;
  if (key) await eleven(l.text, out);
  else local(l.text, out);
  durations[l.id] = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString(),
  );
}
writeFileSync(`${dir}durations.json`, JSON.stringify(durations, null, 2));

lines.forEach((l, i) => {
  const end = l.at / FPS + durations[l.id];
  const next = lines[i + 1]?.at / FPS;
  const flag = next !== undefined && end > next - 0.15 ? `  <-- runs ${(end - next + 0.15).toFixed(2)}s long` : '';
  console.log(`${l.id}  ${(l.at / FPS).toFixed(2)}s  ${durations[l.id].toFixed(2)}s  ${l.text.slice(0, 50)}${flag}`);
});
console.log(key ? 'voice: ElevenLabs' : `voice: macOS ${voice} @ ${rate} wpm`);

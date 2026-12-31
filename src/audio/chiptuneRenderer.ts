import { CHIP_PRESETS } from '../presets/chiptunePresets';
import type { Arrangement, DrumHit, NoteEvent, RenderOptions } from './types';
import type { PresetVoice } from '../presets/chiptunePresets';

function midiToHz(midi: number, detuneCents: number, ayClockHz?: number): number {
  let hz = 440 * Math.pow(2, (midi - 69 + detuneCents / 100) / 12);
  if (ayClockHz) {
    let period = ayClockHz / (16 * hz);
    period = Math.max(1, Math.min(4095, Math.round(period)));
    hz = ayClockHz / (16 * period);
  }
  return hz;
}

function vibratoCents(t: number, voice: PresetVoice): number {
  if (!voice.vibratoHz || !voice.vibratoDepthCents) return 0;
  return Math.sin(2 * Math.PI * voice.vibratoHz * t) * voice.vibratoDepthCents;
}

/** Original 32-step table: rounded pulse with a light mid dip. Not ripped from any game. */
const WAVETABLE = Array.from({ length: 32 }, (_, i) => {
  const x = i / 32;
  const body = x < 0.5 ? 0.82 : -0.82;
  const dip = Math.sin(x * Math.PI * 4) * 0.16;
  return body + dip;
});

function sampleWave(phase: number, voice: PresetVoice): number {
  const p = phase % 1;
  switch (voice.wave) {
    case 'triangle':
      return 4 * Math.abs(p - 0.5) - 1;
    case 'pulse': {
      const duty = voice.pulseDuty ?? 0.5;
      return p < duty ? 1 : -1;
    }
    case 'wavetable': {
      const idx = Math.floor(p * WAVETABLE.length) % WAVETABLE.length;
      return WAVETABLE[idx];
    }
    case 'piano': {
      const twoPi = Math.PI * 2;
      return (
        Math.sin(twoPi * p) * 1 +
        Math.sin(twoPi * p * 2) * 0.42 +
        Math.sin(twoPi * p * 3) * 0.2 +
        Math.sin(twoPi * p * 4) * 0.1 +
        Math.sin(twoPi * p * 5) * 0.05
      ) / 1.55;
    }
    case 'square':
    default:
      return p < 0.5 ? 1 : -1;
  }
}

function envAmp(t: number, noteStart: number, noteEnd: number, voice: PresetVoice): number {
  const rel = t - noteStart;
  const noteLen = noteEnd - noteStart;
  const attack = Math.min(voice.attackSec, noteLen / 2);
  const release = Math.min(voice.releaseSec, noteLen / 2);
  if (rel < attack) return rel / attack;
  let amp = 1;
  if (voice.decaySec && voice.decaySec > 0) {
    const sustain = voice.sustain ?? 0;
    amp = sustain + (1 - sustain) * Math.exp(-(rel - attack) / voice.decaySec);
  }
  if (t > noteEnd - release) amp *= (noteEnd - t) / release;
  return amp;
}

function renderVoice(
  buffer: Float32Array,
  sampleRate: number,
  notes: NoteEvent[],
  voice: PresetVoice,
  ayClockHz?: number,
): void {
  const len = buffer.length;
  const ordered = [...notes].sort((a, b) => a.startSec - b.startSec);
  for (let n = 0; n < ordered.length; n++) {
    const note = ordered[n];
    const nextStart = ordered[n + 1]?.startSec ?? Number.POSITIVE_INFINITY;
    const start = Math.floor(note.startSec * sampleRate);
    const end = Math.min(
      len,
      Math.floor(Math.min(note.startSec + note.durationSec, nextStart) * sampleRate),
    );
    let phase = 0;
    for (let i = start; i < end; i++) {
      const t = i / sampleRate;
      const cents = voice.detuneCents + vibratoCents(t - note.startSec, voice);
      const hz = midiToHz(note.midi, cents, ayClockHz);
      const amp = envAmp(t, note.startSec, note.startSec + note.durationSec, voice);
      buffer[i] += sampleWave(phase, voice) * voice.gain * amp;
      phase += hz / sampleRate;
    }
  }
}

function lfsrNoise(step: number): number {
  let x = (step * 1103515245 + 12345) & 0x7fff;
  return x / 0x7fff - 0.5;
}

function renderKick(
  buffer: Float32Array,
  sampleRate: number,
  start: number,
  gain: number,
  engine: string,
): void {
  const len =
    engine === 'arcade'
      ? Math.floor(0.12 * sampleRate)
      : Math.floor(0.065 * sampleRate);
  for (let i = 0; i < len && start + i < buffer.length; i++) {
    const t = i / sampleRate;
    const decay = Math.exp(-t * (engine === 'nes' ? 48 : 35));
    const f0 = engine === 'msx' || engine === 'scc' || engine === 'piano' ? 90 : 130;
    const f1 = 55;
    const f = f1 + (f0 - f1) * Math.exp(-t * 60);
    const s = Math.sin(2 * Math.PI * f * t) * decay * gain;
    buffer[start + i] += s;
  }
}

function renderSnare(
  buffer: Float32Array,
  sampleRate: number,
  start: number,
  gain: number,
  engine: string,
): void {
  const len = Math.floor((engine === 'msx' || engine === 'scc' || engine === 'piano' ? 0.05 : 0.07) * sampleRate);
  for (let i = 0; i < len && start + i < buffer.length; i++) {
    const t = i / len;
    const decay = 1 - t;
    const n = lfsrNoise(start + i * 7 + (engine === 'msx' || engine === 'scc' || engine === 'piano' ? 3 : 0)) * 2;
    buffer[start + i] += n * decay * gain * 0.55;
  }
}

function renderHat(
  buffer: Float32Array,
  sampleRate: number,
  start: number,
  gain: number,
): void {
  const len = Math.floor(0.02 * sampleRate);
  for (let i = 0; i < len && start + i < buffer.length; i++) {
    const decay = 1 - i / len;
    buffer[start + i] += lfsrNoise(start + i * 3) * decay * gain * 0.2;
  }
}

function renderDrums(
  buffer: Float32Array,
  sampleRate: number,
  hits: DrumHit[],
  gain: number,
  engine: string,
): void {
  for (const hit of hits) {
    const start = Math.floor(hit.startSec * sampleRate);
    if (hit.kind === 'kick') renderKick(buffer, sampleRate, start, gain, engine);
    else if (hit.kind === 'snare') renderSnare(buffer, sampleRate, start, gain, engine);
    else renderHat(buffer, sampleRate, start, gain);
  }
}

function mixChannels(channels: Float32Array[], weights: number[]): Float32Array {
  const len = channels[0]?.length ?? 0;
  const out = new Float32Array(len);
  for (let c = 0; c < channels.length; c++) {
    const w = weights[c] ?? 1;
    for (let i = 0; i < len; i++) {
      out[i] += channels[c][i] * w;
    }
  }
  return out;
}

function bitCrushSample(x: number, bits: number): number {
  const levels = Math.pow(2, bits) - 1;
  return Math.round(Math.max(-1, Math.min(1, x)) * levels) / levels;
}

export function renderChiptuneToPcm(
  arrangement: Arrangement,
  options: RenderOptions,
): Float32Array {
  const sampleRate = options.sampleRate ?? 44100;
  const durationSec = options.durationSec;
  const preset = CHIP_PRESETS[options.presetId];
  const length = Math.floor(sampleRate * durationSec);
  const ayClock = preset.ayClockHz;

  const melodyBuf = new Float32Array(length);
  const melody2Buf = new Float32Array(length);
  const harmonyBuf = new Float32Array(length);
  const bassBuf = new Float32Array(length);
  const drumBuf = new Float32Array(length);

  renderVoice(melodyBuf, sampleRate, arrangement.melody, preset.melody, ayClock);
  if (preset.melody2) {
    renderVoice(melody2Buf, sampleRate, arrangement.melody2, preset.melody2, ayClock);
  }
  if (preset.harmony) {
    renderVoice(harmonyBuf, sampleRate, arrangement.harmony, preset.harmony, ayClock);
  }
  renderVoice(bassBuf, sampleRate, arrangement.bass, preset.bass, ayClock);
  renderDrums(drumBuf, sampleRate, arrangement.drumHits, preset.drumGain, preset.drums);

  const echoDelay = Math.floor(sampleRate * (60 / arrangement.bpm) * 0.75);
  const echoBuf = new Float32Array(length);
  for (let i = echoDelay; i < length; i++) {
    echoBuf[i] = melodyBuf[i - echoDelay] * 0.28;
  }

  const mix = mixChannels(
    [melodyBuf, melody2Buf, harmonyBuf, bassBuf, drumBuf, echoBuf],
    [1, 0.82, 0.82, 1, 1, 1],
  );

  const crush = preset.bitCrush ?? 0;
  let dc = 0;
  for (let i = 0; i < length; i++) dc += mix[i];
  dc /= length || 1;
  for (let i = 0; i < length; i++) {
    let s = (mix[i] - dc) * preset.masterGain;
    if (crush > 0) s = bitCrushSample(s, crush);
    if (preset.id === 'piano') {
      s = Math.tanh(s * 1.05) * 0.92;
    }
    mix[i] = Math.max(-0.98, Math.min(0.98, s));
  }
  return mix;
}
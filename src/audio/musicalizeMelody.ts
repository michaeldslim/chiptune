import type { NoteEvent } from './types';
import {
  buildSongPlan,
  fitProgressionFromMelody,
  snapContour,
  type DetectedKey,
  type SongPlan,
} from './musicTheory';

export type MusicalPhrase = {
  key: DetectedKey;
  plan: SongPlan;
  notes: NoteEvent[];
  barSec: number;
  bars: number;
};

type Range = { min: number; max: number };

function quantize(sec: number, grid: number): number {
  return Math.max(0, Math.round(sec / grid) * grid);
}

function mergeSamePitch(notes: NoteEvent[], grid: number): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (const n of notes) {
    const last = out[out.length - 1];
    if (
      last &&
      last.midi === n.midi &&
      n.startSec - (last.startSec + last.durationSec) <= grid * 0.55
    ) {
      last.durationSec = n.startSec + n.durationSec - last.startSec;
      continue;
    }
    out.push({ ...n });
  }
  return out;
}

function monophonic(notes: NoteEvent[]): NoteEvent[] {
  const sorted = [...notes].sort((a, b) => a.startSec - b.startSec || a.midi - b.midi);
  const out: NoteEvent[] = [];
  for (const n of sorted) {
    const last = out[out.length - 1];
    if (last && n.startSec < last.startSec + last.durationSec) {
      last.durationSec = Math.max(0.03, n.startSec - last.startSec);
    }
    if (n.durationSec >= 0.03) out.push({ ...n });
  }
  return out;
}

/** Quantize to a 16th grid so the hummed rhythm stays, just locked to the beat. */
function quantizeNotes(melody: NoteEvent[], grid: number): NoteEvent[] {
  const sorted = [...melody].sort((a, b) => a.startSec - b.startSec);
  const t0 = sorted[0].startSec;
  const raw: NoteEvent[] = [];

  for (const n of sorted) {
    const startSec = quantize(n.startSec - t0, grid);
    const endSec = quantize(n.startSec - t0 + n.durationSec, grid);
    raw.push({
      midi: n.midi,
      startSec,
      durationSec: Math.max(grid, endSec - startSec),
    });
  }
  return mergeSamePitch(raw, grid);
}

function tilePhrase(notes: NoteEvent[], phraseLen: number, loopDurationSec: number): NoteEvent[] {
  if (notes.length === 0 || phraseLen <= 0) return [];
  const tiled: NoteEvent[] = [];
  for (let offset = 0; offset < loopDurationSec - 1e-6; offset += phraseLen) {
    for (const n of notes) {
      const startSec = n.startSec + offset;
      if (startSec >= loopDurationSec) continue;
      tiled.push({
        midi: n.midi,
        startSec,
        durationSec: Math.min(n.durationSec, loopDurationSec - startSec, phraseLen - n.startSec),
      });
    }
  }
  return tiled.filter((n) => n.durationSec >= 0.03);
}

export function musicalizePhrase(
  melody: NoteEvent[],
  bpm: number,
  loopDurationSec: number,
  octaveOffset = 0,
): MusicalPhrase {
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;
  const grid = beatSec / 4;
  const bars = Math.max(2, Math.floor(loopDurationSec / barSec + 1e-6));
  const base = buildSongPlan(melody, bpm);
  const plan: SongPlan = { ...base, leadCenter: base.leadCenter + octaveOffset * 12 };
  const key = plan.key;

  if (melody.length === 0) {
    return { key, plan, notes: [], barSec, bars };
  }

  // Lift the whole hum by octaves first so the contour stays intact.
  const octaveShift = plan.leadCenter - plan.features.register;
  const range: Range = {
    min: Math.max(48, Math.round(plan.leadCenter) - 12),
    max: Math.min(96, Math.round(plan.leadCenter) + 16),
  };
  const lifted = melody.map((n) => ({ ...n, midi: n.midi + octaveShift }));

  let quantized = quantizeNotes(lifted, grid);
  quantized = snapContour(quantized, key, range.min, range.max);
  quantized = monophonic(quantized).filter((n) => n.startSec < loopDurationSec);

  if (quantized.length === 0) {
    return { key, plan, notes: [], barSec, bars };
  }

  const humSpan = quantized.reduce((m, n) => Math.max(m, n.startSec + n.durationSec), 0);
  const phraseBars = Math.max(1, Math.ceil(humSpan / barSec - 1e-6));
  const phraseLen = Math.min(loopDurationSec, phraseBars * barSec);
  const phrase = quantized
    .filter((n) => n.startSec < phraseLen)
    .map((n) => ({
      ...n,
      durationSec: Math.min(n.durationSec, phraseLen - n.startSec),
    }));

  const notes = tilePhrase(phrase, phraseLen, loopDurationSec);
  const fitted: SongPlan = {
    ...plan,
    progression: fitProgressionFromMelody(notes, key, bars, barSec),
  };

  return { key, plan: fitted, notes, barSec, bars };
}

import type { NoteEvent } from './types';
import {
  buildSongPlan,
  makeRandom,
  nearestScaleMidi,
  snapContour,
  stepInScale,
  tonicMidiNear,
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

/** Quantize to a 16th grid so swung and dotted rhythms in the hum survive. */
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

/** One or two hummed pitches still need a phrase; build one from those tones. */
function expandSparseMotif(
  notes: NoteEvent[],
  key: DetectedKey,
  beatSec: number,
  range: Range,
  rand: () => number,
): NoteEvent[] {
  if (notes.length >= 3) return notes;

  const a = nearestScaleMidi(notes[0]?.midi ?? key.tonicMidi, key, range.min, range.max);
  const up = rand() < 0.5 ? 2 : 4;
  const shapes = [
    [0, up, 0, -1, 0, up, -1, 0],
    [0, 0, up, 0, -2, 0, -1, 0],
    [0, -1, 0, up, 0, -1, -2, 0],
  ];
  const shape = shapes[Math.floor(rand() * shapes.length) % shapes.length];
  const grid = beatSec / 2;

  return shape.map((step, i) => ({
    midi: stepInScale(a, key, step, range.min, range.max),
    startSec: i * grid,
    durationSec: i === shape.length - 1 ? beatSec : grid * 0.9,
  }));
}

function takeBars(notes: NoteEvent[], barSec: number, bars: number): NoteEvent[] {
  const limit = barSec * bars;
  return notes
    .filter((n) => n.startSec < limit)
    .map((n) => ({ ...n, durationSec: Math.min(n.durationSec, limit - n.startSec) }));
}

/** Resolve down to the tonic: the ear hears this as an ending, not a question. */
function cadencePhrase(
  notes: NoteEvent[],
  key: DetectedKey,
  barSec: number,
  range: Range,
): NoteEvent[] {
  if (notes.length === 0) return notes;
  const out = notes.map((n) => ({ ...n }));
  const last = out[out.length - 1];
  const prev = out[out.length - 2];

  let target = tonicMidiNear(last.midi, key);
  const reference = prev ? prev.midi : last.midi;
  if (target > reference && target - 12 >= range.min) target -= 12;
  while (target > range.max) target -= 12;
  while (target < range.min) target += 12;

  last.midi = target;
  last.durationSec = Math.max(last.durationSec, Math.min(barSec * 0.5, barSec));

  if (prev && prev.midi < target) {
    prev.midi = stepInScale(target, key, 1, range.min, range.max);
  }
  return out;
}

/** Leave the phrase open on the 5th or 2nd, moving opposite the motif's own drift. */
function openPhrase(
  notes: NoteEvent[],
  key: DetectedKey,
  range: Range,
  rand: () => number,
): NoteEvent[] {
  if (notes.length === 0) return notes;
  const out = notes.map((n) => ({ ...n }));
  const last = out[out.length - 1];
  const first = out[0];
  const rising = last.midi >= first.midi;
  const step = rising ? -(rand() < 0.5 ? 3 : 2) : rand() < 0.5 ? 2 : 1;
  last.midi = stepInScale(last.midi, key, step, range.min, range.max);
  return out;
}

function developPhrase(
  notes: NoteEvent[],
  key: DetectedKey,
  range: Range,
  rand: () => number,
): NoteEvent[] {
  const step = [-2, -1, 1, 2][Math.floor(rand() * 4) % 4];
  const shifted = notes.map((n) => ({
    ...n,
    midi: stepInScale(n.midi, key, step, range.min, range.max),
  }));
  return snapContour(shifted, key, range.min, range.max);
}

/**
 * Grace notes and pickups, scaled to how busy the hum already is.
 * No octave jumps here: those were what made every phrase end upward.
 */
function ornamentLead(
  notes: NoteEvent[],
  key: DetectedKey,
  bpm: number,
  plan: SongPlan,
  range: Range,
  rand: () => number,
): NoteEvent[] {
  const sixteenth = 60 / bpm / 4;
  const beat = 60 / bpm;
  const chance = plan.features.density > 2 ? 0.25 : 0.55;
  const out: NoteEvent[] = [];

  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const prev = out[out.length - 1];
    const gap = prev ? n.startSec - (prev.startSec + prev.durationSec) : n.startSec;

    if (gap >= beat * 0.9 && i > 0 && rand() < chance) {
      const pickupStart = n.startSec - sixteenth * 2;
      if (!prev || pickupStart >= prev.startSec + prev.durationSec) {
        out.push({
          midi: stepInScale(n.midi, key, -2, range.min, range.max),
          startSec: pickupStart,
          durationSec: sixteenth * 0.8,
        });
        out.push({
          midi: stepInScale(n.midi, key, -1, range.min, range.max),
          startSec: pickupStart + sixteenth,
          durationSec: sixteenth * 0.8,
        });
      }
    } else if (n.durationSec >= beat && gap >= sixteenth * 1.2 && rand() < chance) {
      const graceAt = n.startSec - sixteenth;
      if (!prev || graceAt >= prev.startSec + prev.durationSec - 0.001) {
        out.push({
          midi: stepInScale(n.midi, key, rand() < 0.5 ? -1 : 1, range.min, range.max),
          startSec: Math.max(0, graceAt),
          durationSec: sixteenth * 0.75,
        });
      }
    }

    // Long notes get re-articulated rather than jumping an octave.
    if (n.durationSec >= beat * 1.75 && rand() < 0.6) {
      const half = n.durationSec / 2;
      out.push({ ...n, durationSec: half * 0.9 });
      out.push({ midi: n.midi, startSec: n.startSec + half, durationSec: half * 0.88 });
    } else {
      out.push({ ...n });
    }
  }
  return out;
}

/** Swing and a few milliseconds of drift, so the grid stops sounding like a metronome. */
function humanize(notes: NoteEvent[], bpm: number, plan: SongPlan): NoteEvent[] {
  const eighth = 60 / bpm / 2;
  const rand = makeRandom(plan.seed ^ 0x9e3779b9);
  return notes.map((n) => {
    const eighthIndex = Math.round(n.startSec / eighth);
    const swingOffset = eighthIndex % 2 === 1 ? eighth * plan.swing : 0;
    const jitter = (rand() - 0.5) * 0.012;
    const startSec = Math.max(0, n.startSec + swingOffset + jitter);
    return {
      midi: n.midi,
      startSec,
      durationSec: Math.max(0.04, n.durationSec * (0.88 + rand() * 0.16)),
    };
  });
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
  // The shifted centre rides along in the plan so the chord bed follows the lead.
  const plan: SongPlan = { ...base, leadCenter: base.leadCenter + octaveOffset * 12 };
  const key = plan.key;

  if (melody.length === 0) {
    return { key, plan, notes: [], barSec, bars };
  }

  // Lift the whole hum by octaves first: snapping note by note into a range
  // would shift notes near the edges unevenly and flatten the contour.
  const octaveShift = plan.leadCenter - plan.features.register;
  const range: Range = {
    min: Math.max(40, Math.round(plan.leadCenter) - 9),
    max: Math.min(103, Math.round(plan.leadCenter) + 14),
  };
  const rand = makeRandom(plan.seed);
  const lifted = melody.map((n) => ({ ...n, midi: n.midi + octaveShift }));

  let quantized = quantizeNotes(lifted, grid);
  quantized = snapContour(quantized, key, range.min, range.max);
  quantized = expandSparseMotif(quantized, key, beatSec, range, rand);

  const humSpan = quantized.reduce((m, n) => Math.max(m, n.startSec + n.durationSec), 0);
  const motifBars = humSpan > barSec * 2.2 && bars >= 4 ? 4 : 2;

  let motif = takeBars(quantized, barSec, motifBars);
  if (motif.length === 0) motif = quantized.slice(0, 4);

  const span = Math.max(
    motif.reduce((m, n) => Math.max(m, n.startSec + n.durationSec), 0),
    grid,
  );
  if (span < barSec * motifBars * 0.6) {
    const scale = (barSec * motifBars) / span;
    motif = motif.map((n) => ({
      ...n,
      startSec: quantize(n.startSec * scale, grid),
      durationSec: Math.max(grid, quantize(n.durationSec * scale, grid)),
    }));
  }

  const phraseA = motif;
  const phraseOpen = openPhrase(motif, key, range, rand);
  const phraseDev = developPhrase(motif, key, range, rand);
  const phraseEnd = cadencePhrase(motif, key, barSec, range);

  const forms = [
    [phraseA, phraseOpen, phraseDev],
    [phraseA, phraseA, phraseDev],
    [phraseA, phraseDev, phraseOpen],
  ];
  const form = forms[Math.floor(rand() * forms.length) % forms.length];

  const tiled: NoteEvent[] = [];
  const loopEnd = Math.min(loopDurationSec, bars * barSec);

  for (let bar = 0, slot = 0; bar < bars; bar += motifBars, slot += 1) {
    const remaining = bars - bar;
    const isLast = bar + motifBars >= bars;
    const src = isLast && bar > 0 ? phraseEnd : form[slot % form.length];
    const srcSkip = Math.max(0, motifBars - remaining) * barSec;

    for (const n of src) {
      if (n.startSec + n.durationSec <= srcSkip) continue;
      if (n.startSec >= srcSkip + remaining * barSec) continue;
      const localStart = Math.max(0, n.startSec - srcSkip);
      const startSec = localStart + bar * barSec;
      if (startSec >= loopEnd) continue;
      tiled.push({
        midi: n.midi,
        startSec,
        durationSec: Math.min(
          n.durationSec - Math.max(0, srcSkip - n.startSec),
          remaining * barSec - localStart,
          loopEnd - startSec,
        ),
      });
    }
  }

  const ornamented = ornamentLead(mergeSamePitch(tiled, grid), key, bpm, plan, range, rand);
  const notes = monophonic(humanize(ornamented, bpm, plan)).filter(
    (n) => n.startSec < loopDurationSec && n.durationSec >= grid * 0.5,
  );

  return { key, plan, notes, barSec, bars };
}

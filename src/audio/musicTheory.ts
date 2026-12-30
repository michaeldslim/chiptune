import type { NoteEvent } from './types';

export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const MINOR = [0, 2, 3, 5, 7, 8, 10];

export type Mode = 'major' | 'minor';

export type DetectedKey = {
  tonicPc: number;
  mode: Mode;
  tonicMidi: number;
};

export type MelodyFeatures = {
  /** Notes per beat in the hum. */
  density: number;
  /** Lowest-to-highest span in semitones. */
  range: number;
  /** Median pitch, used to keep the original register. */
  register: number;
  /** Net direction of the hum: positive rises, negative falls. */
  drift: number;
};

export type SongPlan = {
  key: DetectedKey;
  /** Semitone offset from the tonic for each bar of the 4-bar cycle. */
  progression: number[];
  features: MelodyFeatures;
  /** Where the lead sits after the hum is lifted into chip range. */
  leadCenter: number;
  seed: number;
  /** Off-beat delay as a fraction of an eighth note. */
  swing: number;
};

/**
 * A hummed voice sits around MIDI 48-62, two octaves below where a chip lead
 * belongs. Lift it by whole octaves into A4-G#5 so the contour is untouched.
 */
export const LEAD_MIN_CENTER = 71;
export const LEAD_MAX_CENTER = 82;

export function leadCenterFor(register: number): number {
  let center = register;
  while (center < LEAD_MIN_CENTER) center += 12;
  while (center > LEAD_MAX_CENTER) center -= 12;
  return center;
}

export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function scaleOf(mode: Mode): number[] {
  return mode === 'minor' ? MINOR : MAJOR;
}

/** Deterministic: the same hum always yields the same song. */
export function seedFromMelody(melody: NoteEvent[]): number {
  let h = 2166136261;
  for (const n of melody) {
    h ^= n.midi;
    h = Math.imul(h, 16777619);
    h ^= Math.round(n.startSec * 100);
    h = Math.imul(h, 16777619);
    h ^= Math.round(n.durationSec * 100);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRandom(seed: number): () => number {
  let a = seed || 1;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Nearby seeds produce correlated first draws; discard them.
  for (let i = 0; i < 8; i++) next();
  return next;
}

function weightedHistogram(melody: NoteEvent[]): number[] {
  const hist = new Array<number>(12).fill(0);
  for (const n of melody) {
    hist[pitchClass(n.midi)] += Math.max(0.05, n.durationSec);
  }
  return hist;
}

function keyFitScore(hist: number[], tonicPc: number, mode: Mode): number {
  const scale = new Set(scaleOf(mode).map((d) => (tonicPc + d) % 12));
  let inScale = 0;
  let total = 0;
  for (let pc = 0; pc < 12; pc++) {
    total += hist[pc];
    if (scale.has(pc)) inScale += hist[pc];
  }
  const tonicWeight = hist[tonicPc];
  const dominant = hist[(tonicPc + 7) % 12];
  const third = hist[(tonicPc + (mode === 'minor' ? 3 : 4)) % 12];
  return inScale / (total || 1) + tonicWeight * 0.08 + dominant * 0.03 + third * 0.04;
}

/** Duration-weighted key estimate. Prefers a key the hummed notes actually sit in. */
export function detectKey(melody: NoteEvent[], melodyOctave = 5): DetectedKey {
  if (melody.length === 0) {
    return { tonicPc: 0, mode: 'major', tonicMidi: melodyOctave * 12 };
  }

  const hist = weightedHistogram(melody);
  const firstPc = pitchClass(melody[0].midi);
  const lastPc = pitchClass(melody[melody.length - 1].midi);
  let best: DetectedKey = { tonicPc: firstPc, mode: 'major', tonicMidi: melodyOctave * 12 + firstPc };
  let bestScore = -1;

  for (let tonicPc = 0; tonicPc < 12; tonicPc++) {
    for (const mode of ['major', 'minor'] as Mode[]) {
      let score = keyFitScore(hist, tonicPc, mode);
      if (tonicPc === firstPc) score += 0.14;
      if (tonicPc === lastPc) score += 0.1;
      if (score > bestScore) {
        bestScore = score;
        best = { tonicPc, mode, tonicMidi: melodyOctave * 12 + tonicPc };
      }
    }
  }
  return best;
}

export function melodyFeatures(melody: NoteEvent[], bpm: number): MelodyFeatures {
  if (melody.length === 0) {
    return { density: 1, range: 0, register: 67, drift: 0 };
  }
  const sorted = [...melody].sort((a, b) => a.startSec - b.startSec);
  const midis = sorted.map((n) => n.midi);
  const pitches = [...midis].sort((a, b) => a - b);
  const span =
    sorted[sorted.length - 1].startSec + sorted[sorted.length - 1].durationSec - sorted[0].startSec;
  const beats = Math.max(1, span / (60 / bpm));

  return {
    density: sorted.length / beats,
    range: pitches[pitches.length - 1] - pitches[0],
    register: pitches[Math.floor(pitches.length / 2)],
    drift: midis[midis.length - 1] - midis[0],
  };
}

const MAJOR_PROGRESSIONS = [
  [0, 9, 5, 7], // I vi IV V
  [0, 5, 7, 0], // I IV V I
  [0, 7, 9, 5], // I V vi IV
  [0, 2, 7, 0], // I ii V I
  [0, 5, 2, 7], // I IV ii V
];

const MINOR_PROGRESSIONS = [
  [0, 8, 3, 10], // i VI III VII
  [0, 5, 10, 0], // i iv VII i
  [0, 10, 8, 7], // i VII VI v
  [0, 3, 5, 7], // i III iv v
];

export function pickProgression(mode: Mode, rand: () => number): number[] {
  const list = mode === 'minor' ? MINOR_PROGRESSIONS : MAJOR_PROGRESSIONS;
  return list[Math.floor(rand() * list.length) % list.length];
}

export function buildSongPlan(melody: NoteEvent[], bpm: number): SongPlan {
  const key = detectKey(melody);
  const seed = seedFromMelody(melody);
  const features = melodyFeatures(melody, bpm);
  const rand = makeRandom(seed);
  return {
    key,
    progression: pickProgression(key.mode, rand),
    features,
    leadCenter: leadCenterFor(features.register),
    seed,
    swing: features.density > 2.2 ? 0 : 0.04 + rand() * 0.09,
  };
}

export function nearestScaleMidi(
  midi: number,
  key: DetectedKey,
  minMidi = 55,
  maxMidi = 84,
): number {
  const scale = scaleOf(key.mode);
  let best = midi;
  let bestDist = 99;
  for (let oct = -2; oct <= 2; oct++) {
    for (const deg of scale) {
      const cand = key.tonicPc + deg + (Math.floor(midi / 12) + oct) * 12;
      const d = Math.abs(cand - midi);
      if (d < bestDist) {
        bestDist = d;
        best = cand;
      }
    }
  }
  while (best < minMidi) best += 12;
  while (best > maxMidi) best -= 12;
  return best;
}

function scaleIndex(midi: number, key: DetectedKey): number {
  const rel = (pitchClass(midi) - key.tonicPc + 12) % 12;
  const scale = scaleOf(key.mode);
  const idx = scale.indexOf(rel);
  return idx >= 0 ? idx : 0;
}

/** Move a pitch by scale steps, staying in key. */
export function stepInScale(
  midi: number,
  key: DetectedKey,
  steps: number,
  minMidi = 55,
  maxMidi = 84,
): number {
  const snapped = nearestScaleMidi(midi, key, minMidi, maxMidi);
  const scale = scaleOf(key.mode);
  const idx = scaleIndex(snapped, key) + steps;
  const oct = Math.floor(idx / 7);
  const deg = ((idx % 7) + 7) % 7;
  const base = snapped - pitchClass(snapped) + key.tonicPc;
  return nearestScaleMidi(base + scale[deg] + oct * 12, key, minMidi, maxMidi);
}

/**
 * Snap to the key while keeping the hummed contour:
 * rising input stays rising, leaps stay modest.
 */
export function snapContour(
  notes: NoteEvent[],
  key: DetectedKey,
  minMidi = 55,
  maxMidi = 84,
): NoteEvent[] {
  if (notes.length === 0) return [];
  const out: NoteEvent[] = [];
  let prevIn = notes[0].midi;
  let prevOut = nearestScaleMidi(notes[0].midi, key, minMidi, maxMidi);

  out.push({ ...notes[0], midi: prevOut });

  for (let i = 1; i < notes.length; i++) {
    const n = notes[i];
    let snapped = nearestScaleMidi(n.midi, key, minMidi, maxMidi);
    const inDir = Math.sign(n.midi - prevIn);
    const outDir = Math.sign(snapped - prevOut);

    if (inDir !== 0 && outDir !== 0 && inDir !== outDir) {
      snapped = stepInScale(prevOut, key, inDir > 0 ? 1 : -1, minMidi, maxMidi);
    }

    const leap = snapped - prevOut;
    if (Math.abs(leap) > 9) {
      snapped = nearestScaleMidi(prevOut + Math.sign(leap) * 7, key, minMidi, maxMidi);
    }

    out.push({ ...n, midi: snapped });
    prevIn = n.midi;
    prevOut = snapped;
  }
  return out;
}

function qualityForDegree(degree: number, mode: Mode): Mode {
  const table: Record<number, Mode> =
    mode === 'minor'
      ? { 0: 'minor', 2: 'minor', 3: 'major', 5: 'minor', 7: 'minor', 8: 'major', 10: 'major' }
      : { 0: 'major', 2: 'minor', 4: 'minor', 5: 'major', 7: 'major', 9: 'minor', 11: 'minor' };
  return table[degree] ?? 'major';
}

export function chordRootMidi(plan: SongPlan, barIndex: number, octave: number): number {
  const deg = plan.progression[barIndex % plan.progression.length];
  return octave * 12 + ((plan.key.tonicPc + deg) % 12);
}

export function chordToneMidis(plan: SongPlan, barIndex: number, octave: number): number[] {
  const deg = plan.progression[barIndex % plan.progression.length];
  const root = chordRootMidi(plan, barIndex, octave);
  const third = qualityForDegree(deg, plan.key.mode) === 'minor' ? 3 : 4;
  return [root, root + third, root + 7];
}

export function tonicMidiNear(midi: number, key: DetectedKey): number {
  let t = Math.round(midi / 12) * 12 + key.tonicPc;
  if (t - midi > 6) t -= 12;
  if (midi - t > 6) t += 12;
  return t;
}

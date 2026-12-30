import { presetUsesHarmony, type Arrangement, type ChiptunePresetId, type DrumHit, type NoteEvent } from './types';
import {
  buildSongPlan,
  chordRootMidi,
  chordToneMidis,
  makeRandom,
  type SongPlan,
} from './musicTheory';

function barIndexAt(timeSec: number, barSec: number): number {
  return Math.max(0, Math.floor(timeSec / barSec + 1e-6));
}

/** One eighth-note slot: a chord degree, or null for a rest. */
type BassStep = 'R' | '3' | '5' | 'O' | 'N' | null;

/**
 * Eight eighth-note slots per bar. Rests matter as much as notes: a bass with a
 * note on every slot turns into an undifferentiated pulse.
 */
const BASS_PATTERNS: Record<ChiptunePresetId, BassStep[][]> = {
  famicom: [
    ['R', 'O', null, 'O', 'R', null, '5', 'O'],
    ['R', null, 'O', 'R', null, 'O', '5', null],
    ['R', 'O', 'R', null, null, 'O', '5', 'N'],
    ['R', null, null, 'O', 'R', 'O', null, '5'],
  ],
  gameboy: [
    ['R', null, null, 'R', null, '5', null, null],
    ['R', null, 'R', null, null, 'R', '5', null],
    ['R', null, null, null, '5', null, 'R', null],
    ['R', 'R', null, null, '5', null, null, 'N'],
  ],
  arcade: [
    ['R', 'R', null, 'R', '5', null, 'R', null],
    ['R', null, 'R', 'R', null, '5', 'R', null],
    ['R', 'R', 'R', null, 'R', null, '5', 'N'],
    ['R', null, 'R', null, 'R', 'R', null, '5'],
  ],
  msx: [
    ['R', null, '5', null, 'O', null, '5', 'N'],
    ['R', '5', 'O', null, null, '3', '5', null],
    ['R', null, 'R', '5', null, 'O', null, 'N'],
    ['R', null, '3', null, '5', null, 'O', null],
  ],
  scc: [
    ['R', null, '5', null, 'O', null, '3', 'N'],
    ['R', '3', '5', null, 'O', null, '5', null],
    ['R', null, 'R', null, '5', 'O', null, 'N'],
    ['R', null, '3', '5', null, 'O', '5', null],
  ],
};

function bassMidi(step: Exclude<BassStep, null>, plan: SongPlan, bar: number, octave: number) {
  const root = chordRootMidi(plan, bar, octave);
  switch (step) {
    case 'R':
      return root;
    case '3':
      return chordToneMidis(plan, bar, octave)[1];
    case '5':
      return root + 7;
    case 'O':
      return root + 12;
    case 'N':
      return chordRootMidi(plan, bar + 1, octave);
  }
}

function bassLine(
  plan: SongPlan,
  bpm: number,
  durationSec: number,
  preset: ChiptunePresetId,
): NoteEvent[] {
  const beat = 60 / bpm;
  const barSec = beat * 4;
  const eighth = beat / 2;
  // Octave 2 roots land near MIDI 24, below what a phone speaker reproduces.
  const octave = 3;
  const family = BASS_PATTERNS[preset];
  const rand = makeRandom(plan.seed ^ 0x1f123bb5);
  const primary = family[Math.floor(rand() * family.length) % family.length];
  const secondary = family[Math.floor(rand() * family.length) % family.length];
  const busy = plan.features.density > 1.9;
  const out: NoteEvent[] = [];
  const bars = Math.ceil(durationSec / barSec);

  for (let bar = 0; bar < bars; bar++) {
    const pattern = bar % 2 === 1 ? secondary : primary;
    const walkUp = bar % 2 === 1 && rand() < 0.7;
    const steps: (Exclude<BassStep, null> | null)[] = pattern.map((step, slot) => {
      if (step === null) return null;
      // A busy hum gets a thinner bass so the two lines do not collide.
      if (busy && slot % 2 === 1 && rand() < 0.6) return null;
      if (walkUp && slot === 7) return 'N';
      return step;
    });

    for (let slot = 0; slot < 8; slot++) {
      const step = steps[slot];
      if (step === null) continue;
      const t = bar * barSec + slot * eighth;
      if (t >= durationSec - 0.01) break;

      let held = 1;
      while (slot + held < 8 && steps[slot + held] === null) held++;
      const swung = slot % 2 === 1 ? t + eighth * plan.swing : t;

      out.push({
        midi: bassMidi(step, plan, bar, octave),
        startSec: swung,
        durationSec: Math.min(eighth * held * 0.8, durationSec - swung),
      });
    }
  }
  return out;
}

function leadBusyAt(lead: NoteEvent[], timeSec: number): boolean {
  return lead.some((n) => timeSec >= n.startSec - 0.01 && timeSec < n.startSec + n.durationSec);
}

/** Soft chord bed, only in the gaps between lead notes. */
function chordArpeggio(
  plan: SongPlan,
  bpm: number,
  durationSec: number,
  octave: number,
  lead: NoteEvent[],
): NoteEvent[] {
  const eighth = 60 / bpm / 2;
  const barSec = (60 / bpm) * 4;
  const out: NoteEvent[] = [];
  const shapes = [
    [0, 1, 2, 1],
    [0, 2, 1, 2],
    [2, 1, 0, 1],
  ];
  const rand = makeRandom(plan.seed ^ 0x45d9f3b);
  const shape = shapes[Math.floor(rand() * shapes.length) % shapes.length];

  for (let t = 0, i = 0; t < durationSec - 0.01; t += eighth, i++) {
    if (leadBusyAt(lead, t)) continue;
    const tones = chordToneMidis(plan, barIndexAt(t, barSec), octave);
    out.push({
      midi: tones[shape[i % shape.length] % tones.length],
      startSec: t,
      durationSec: eighth * 0.55,
    });
  }
  return out;
}

/** Brief sparkle on a few accented notes only — never on a phrase ending. */
function sparkle(lead: NoteEvent[], bpm: number, plan: SongPlan): NoteEvent[] {
  const sixteenth = 60 / bpm / 4;
  const barSec = (60 / bpm) * 4;
  const rand = makeRandom(plan.seed ^ 0x5bf03635);
  const lastStart = lead.length > 0 ? lead[lead.length - 1].startSec : 0;

  return lead
    .filter((n) => {
      if (n.startSec >= lastStart - 0.001) return false;
      // Clamping here would drop the sparkle below the lead it decorates.
      if (n.midi + 12 > 96) return false;
      const onBarStart = Math.abs(n.startSec % barSec) < sixteenth;
      return onBarStart || rand() < 0.2;
    })
    .map((n) => ({
      midi: n.midi + 12,
      startSec: n.startSec,
      durationSec: Math.min(sixteenth, n.durationSec * 0.4),
    }));
}

function mergeVoice(parts: NoteEvent[][]): NoteEvent[] {
  return parts.flat().sort((a, b) => a.startSec - b.startSec || a.midi - b.midi);
}

/** Eighth-note slots again, so kick and bass patterns line up or deliberately do not. */
const KICK_PATTERNS = [
  [1, 0, 0, 0, 1, 0, 0, 0],
  [1, 0, 0, 1, 0, 0, 1, 0],
  [1, 0, 0, 0, 0, 1, 0, 0],
  [1, 0, 1, 0, 0, 0, 1, 0],
];

const SNARE_PATTERNS = [
  [0, 0, 1, 0, 0, 0, 1, 0],
  [0, 0, 1, 0, 0, 0, 1, 1],
  [0, 0, 1, 0, 0, 1, 1, 0],
];

type HatMode = 'offbeat' | 'quarter' | 'eighth';

const PRESET_HAT: Record<ChiptunePresetId, HatMode> = {
  famicom: 'offbeat',
  gameboy: 'quarter',
  arcade: 'eighth',
  msx: 'offbeat',
  scc: 'quarter',
};

function hatOnSlot(mode: HatMode, slot: number): boolean {
  if (mode === 'eighth') return true;
  if (mode === 'quarter') return slot % 2 === 0;
  return slot % 2 === 1;
}

function drumsForPreset(
  bpm: number,
  durationSec: number,
  preset: ChiptunePresetId,
  plan: SongPlan,
): DrumHit[] {
  const beat = 60 / bpm;
  const barSec = beat * 4;
  const eighth = beat / 2;
  const rand = makeRandom(plan.seed ^ 0x2c1b3c6d);
  const kick = KICK_PATTERNS[Math.floor(rand() * KICK_PATTERNS.length) % KICK_PATTERNS.length];
  const snare = SNARE_PATTERNS[Math.floor(rand() * SNARE_PATTERNS.length) % SNARE_PATTERNS.length];
  const hatMode: HatMode =
    plan.features.density > 1.8 ? 'eighth' : rand() < 0.35 ? 'quarter' : PRESET_HAT[preset];

  const hits: DrumHit[] = [];
  const bars = Math.ceil(durationSec / barSec);

  for (let bar = 0; bar < bars; bar++) {
    const isFillBar = bar > 0 && bar % 4 === 3;

    for (let slot = 0; slot < 8; slot++) {
      const t = bar * barSec + slot * eighth;
      if (t >= durationSec - 0.01) break;
      const swung = slot % 2 === 1 ? t + eighth * plan.swing : t;

      if (kick[slot] === 1) hits.push({ startSec: t, kind: 'kick' });
      // Every other bar picks up an extra kick so the groove does not loop flat.
      else if (bar % 2 === 1 && slot === 5 && rand() < 0.45) {
        hits.push({ startSec: swung, kind: 'kick' });
      }
      if (snare[slot] === 1) hits.push({ startSec: swung, kind: 'snare' });
      if (hatOnSlot(hatMode, slot)) hits.push({ startSec: swung, kind: 'hat' });
    }

    if (isFillBar) {
      const fillStart = (bar + 1) * barSec - beat;
      if (fillStart < durationSec) {
        hits.push({ startSec: fillStart, kind: 'snare' });
        hits.push({ startSec: fillStart + beat / 4, kind: 'snare' });
        hits.push({ startSec: fillStart + beat / 2, kind: 'snare' });
        hits.push({ startSec: fillStart + (beat * 3) / 4, kind: 'hat' });
      }
    }
  }
  return hits.sort((a, b) => a.startSec - b.startSec);
}

export function arrangeFromMelody(
  melody: NoteEvent[],
  bpm: number,
  loopDurationSec: number,
  preset: ChiptunePresetId,
  plan: SongPlan = buildSongPlan(melody, bpm),
): Arrangement {
  const lead = melody
    .filter((n) => n.startSec < loopDurationSec)
    .map((n) => ({
      ...n,
      durationSec: Math.min(n.durationSec * 0.88, loopDurationSec - n.startSec),
    }));

  // Keep the chord bed just under the lead instead of down in the bass.
  const arpOctave = Math.max(4, Math.floor((plan.leadCenter - 14) / 12));
  const arp = chordArpeggio(plan, bpm, loopDurationSec, arpOctave, lead);
  const color = mergeVoice([arp, sparkle(lead, bpm, plan)]);

  return {
    bpm,
    melody: lead,
    melody2: presetUsesHarmony(preset) ? [] : color,
    harmony: presetUsesHarmony(preset) ? color : [],
    bass: bassLine(plan, bpm, loopDurationSec, preset),
    drumHits: drumsForPreset(bpm, loopDurationSec, preset, plan),
  };
}

import { chordById, transposeChord } from './chords';
import { makeRandom, seedFromMelody, type SongPlan } from './musicTheory';
import {
  presetUsesHarmony,
  type Arrangement,
  type ChiptunePresetId,
  type ChordEvent,
  type DrumHit,
  type NoteEvent,
} from './types';

export function tileChords(
  chords: ChordEvent[],
  bpm: number,
  loopDurationSec: number,
): ChordEvent[] {
  if (chords.length === 0) return [];
  const beatSec = 60 / bpm;
  const loopBeats = Math.max(chords.length, Math.floor(loopDurationSec / beatSec + 1e-6));
  // Keep every chord of the phrase inside the 10s loop: 8 chords get 2 beats each at 120 BPM.
  const beatsPerChord = Math.max(1, Math.floor(loopBeats / chords.length));
  const out: ChordEvent[] = [];
  let beat = 0;
  let i = 0;
  while (beat < loopBeats) {
    const beats = Math.min(beatsPerChord, loopBeats - beat);
    const startSec = beat * beatSec;
    out.push({
      id: chords[i % chords.length].id,
      startSec,
      durationSec: Math.min(beats * beatSec, loopDurationSec - startSec),
    });
    beat += beats;
    i += 1;
  }
  return out;
}

function chordPlan(chords: ChordEvent[], octaveOffset: number): SongPlan {
  const asNotes = chords.map((c, i) => ({
    midi: chordById(c.id).tones[0],
    startSec: i,
    durationSec: 1,
  }));
  return {
    key: { tonicPc: 0, mode: 'major', tonicMidi: 60 },
    progression: [0, 7, 9, 5],
    features: { density: 1.2, range: 12, register: 72, drift: 0 },
    leadCenter: 76 + octaveOffset * 12,
    seed: seedFromMelody(asNotes),
    swing: 0.05,
  };
}

function leadFromChords(slots: ChordEvent[], octaveOffset: number): NoteEvent[] {
  return slots.map((slot) => {
    const chord = transposeChord(chordById(slot.id), octaveOffset);
    const top = Math.max(...chord.tones) + 12;
    return {
      midi: top,
      startSec: slot.startSec,
      durationSec: slot.durationSec * 0.9,
    };
  });
}

function arpFromChords(slots: ChordEvent[], bpm: number, octaveOffset: number): NoteEvent[] {
  const eighth = 60 / bpm / 2;
  const out: NoteEvent[] = [];
  for (const slot of slots) {
    const chord = transposeChord(chordById(slot.id), octaveOffset);
    const tones = chord.tones.map((m) => m + 12);
    const steps = Math.max(1, Math.round(slot.durationSec / eighth));
    for (let i = 0; i < steps; i++) {
      const t = slot.startSec + i * eighth;
      if (t >= slot.startSec + slot.durationSec - 0.01) break;
      out.push({
        midi: tones[i % tones.length],
        startSec: t,
        durationSec: eighth * 0.65,
      });
    }
  }
  return out;
}

function bassFromChords(
  slots: ChordEvent[],
  bpm: number,
  octaveOffset: number,
  preset: ChiptunePresetId,
): NoteEvent[] {
  const beat = 60 / bpm;
  const out: NoteEvent[] = [];
  for (const slot of slots) {
    const chord = transposeChord(chordById(slot.id), octaveOffset);
    const root = chord.bass;
    const fifth = root + 7;
    const beats = Math.max(1, Math.round(slot.durationSec / beat));
    for (let i = 0; i < beats; i++) {
      const t = slot.startSec + i * beat;
      if (t >= slot.startSec + slot.durationSec - 0.01) break;
      const midi =
        preset === 'gameboy'
          ? i === 2
            ? fifth
            : root
          : [root, fifth, root + 12, fifth][i % 4];
      out.push({
        midi,
        startSec: t,
        durationSec: beat * (preset === 'famicom' ? 0.9 : 0.7),
      });
    }
  }
  return out;
}

function drumsForChords(
  bpm: number,
  durationSec: number,
  preset: ChiptunePresetId,
  plan: SongPlan,
): DrumHit[] {
  const beat = 60 / bpm;
  const barSec = beat * 4;
  const eighth = beat / 2;
  const rand = makeRandom(plan.seed ^ 0x51ed);
  const hits: DrumHit[] = [];
  const bars = Math.ceil(durationSec / barSec);
  const busyHat = preset === 'arcade';

  for (let bar = 0; bar < bars; bar++) {
    for (let slot = 0; slot < 8; slot++) {
      const t = bar * barSec + slot * eighth;
      if (t >= durationSec - 0.01) break;
      if (slot === 0 || slot === 4) hits.push({ startSec: t, kind: 'kick' });
      if (slot === 2 || slot === 6) hits.push({ startSec: t, kind: 'snare' });
      if (busyHat || slot % 2 === 1) hits.push({ startSec: t, kind: 'hat' });
      if (bar % 2 === 1 && slot === 5 && rand() < 0.4) {
        hits.push({ startSec: t, kind: 'kick' });
      }
    }
  }
  return hits;
}

export function arrangeFromChords(
  chords: ChordEvent[],
  bpm: number,
  loopDurationSec: number,
  preset: ChiptunePresetId,
  octaveOffset = 0,
): Arrangement {
  const slots = tileChords(chords, bpm, loopDurationSec);
  const plan = chordPlan(chords, octaveOffset);
  const color = arpFromChords(slots, bpm, octaveOffset);
  return {
    bpm,
    melody: leadFromChords(slots, octaveOffset),
    melody2: presetUsesHarmony(preset) ? [] : color,
    harmony: presetUsesHarmony(preset) ? color : [],
    bass: bassFromChords(slots, bpm, octaveOffset, preset),
    drumHits: drumsForChords(bpm, loopDurationSec, preset, plan),
  };
}

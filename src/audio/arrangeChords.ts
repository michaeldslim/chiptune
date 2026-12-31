import { chordById, transposeChord, type ChordDef } from './chords';
import { liftBassMidi, pitchClass } from './musicTheory';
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

function midiNear(pc: number, around: number): number {
  let midi = Math.round(around / 12) * 12 + pc;
  if (midi - around > 6) midi -= 12;
  if (around - midi > 6) midi += 12;
  return midi;
}

function chordIntervals(chord: ChordDef): { third: number; color: number } {
  const minorThird = chord.quality === 'min' || chord.quality === 'min7';
  const third = minorThird ? 3 : 4;
  if (chord.quality === '7' || chord.quality === 'min7') return { third, color: 10 };
  if (chord.quality === 'maj7') return { third, color: 11 };
  return { third, color: 7 };
}

function heldVoice(
  slots: ChordEvent[],
  octaveOffset: number,
  pickMidi: (chord: ChordDef) => number,
): NoteEvent[] {
  return slots.map((slot) => {
    const chord = transposeChord(chordById(slot.id), octaveOffset);
    return {
      midi: pickMidi(chord),
      startSec: slot.startSec,
      durationSec: slot.durationSec * 0.92,
    };
  });
}

/** Quiet arpeggio on the support channel so the held chord stays in front. */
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
        durationSec: eighth * 0.5,
      });
    }
  }
  return out;
}

/** Hold the 5th, or the 7th on seventh chords, on the lead. */
function leadFromChords(slots: ChordEvent[], octaveOffset: number): NoteEvent[] {
  return heldVoice(slots, octaveOffset, (chord) => {
    const { color } = chordIntervals(chord);
    const pc = (pitchClass(chord.bass) + color) % 12;
    return midiNear(pc, 71);
  });
}

function bassFromChords(slots: ChordEvent[], octaveOffset: number): NoteEvent[] {
  return slots.map((slot) => {
    const chord = transposeChord(chordById(slot.id), octaveOffset);
    return {
      midi: liftBassMidi(chord.bass),
      startSec: slot.startSec,
      durationSec: slot.durationSec * 0.94,
    };
  });
}

function drumsForChords(bpm: number, durationSec: number, preset: ChiptunePresetId): DrumHit[] {
  const beat = 60 / bpm;
  const barSec = beat * 4;
  const eighth = beat / 2;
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
  const color = arpFromChords(slots, bpm, octaveOffset);
  return {
    bpm,
    melody: leadFromChords(slots, octaveOffset),
    melody2: presetUsesHarmony(preset) ? [] : color,
    harmony: presetUsesHarmony(preset) ? color : [],
    bass: bassFromChords(slots, octaveOffset),
    drumHits: drumsForChords(bpm, loopDurationSec, preset),
  };
}

import type { NoteEvent } from './types';
import type { PitchFrame } from './pitchYin';

const MIN_NOTE_SEC = 0.09;
const PITCH_CHANGE_SEMITONES = 0.7;
const GAP_SEC = 0.16;

function medianMidi(midis: number[]): number {
  const sorted = [...midis].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Collapse pitch contour into note events (hum → melody). */
export function melodyFromPitchFrames(frames: PitchFrame[]): NoteEvent[] {
  const voiced = frames.filter((f) => f.midi != null) as { timeSec: number; midi: number }[];
  if (voiced.length === 0) return [];

  const notes: NoteEvent[] = [];
  let groupStart = voiced[0].timeSec;
  let groupMidis: number[] = [voiced[0].midi];

  const flush = (endSec: number) => {
    const dur = endSec - groupStart;
    if (dur >= MIN_NOTE_SEC && groupMidis.length > 0) {
      notes.push({
        midi: Math.round(medianMidi(groupMidis)),
        startSec: groupStart,
        durationSec: dur,
      });
    }
  };

  for (let i = 1; i < voiced.length; i++) {
    const prev = voiced[i - 1];
    const cur = voiced[i];
    const gap = cur.timeSec - prev.timeSec;
    const samePitch =
      Math.abs(cur.midi - medianMidi(groupMidis)) <= PITCH_CHANGE_SEMITONES;

    if (gap > GAP_SEC || !samePitch) {
      flush(prev.timeSec + Math.min(0.08, gap));
      groupStart = cur.timeSec;
      groupMidis = [cur.midi];
    } else {
      groupMidis.push(cur.midi);
    }
  }
  flush(voiced[voiced.length - 1].timeSec + 0.08);

  return notes;
}

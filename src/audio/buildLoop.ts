import { arrangeFromMelody } from './arrange';
import { arrangeFromChords } from './arrangeChords';
import { musicalizePhrase } from './musicalizeMelody';
import { renderChiptuneToPcm } from './chiptuneRenderer';
import { AppError } from '../i18n/AppError';
import type { Arrangement, ChiptunePresetId, ChordEvent, NoteEvent } from './types';

export type BuiltLoop = {
  musicalMelody: NoteEvent[];
  arrangement: Arrangement;
  pcm: Float32Array;
};

export function buildChiptuneLoop(
  rawMelody: NoteEvent[],
  bpm: number,
  loopDurationSec: number,
  presetId: ChiptunePresetId,
  sampleRate = 44100,
  octaveOffset = 0,
): BuiltLoop {
  const phrase = musicalizePhrase(rawMelody, bpm, loopDurationSec, octaveOffset);
  const musicalMelody = phrase.notes;
  if (musicalMelody.length === 0) {
    throw new AppError('no_melody_notes');
  }
  const arrangement = arrangeFromMelody(
    musicalMelody,
    bpm,
    loopDurationSec,
    presetId,
    phrase.plan,
  );
  const pcm = renderChiptuneToPcm(arrangement, {
    presetId,
    durationSec: loopDurationSec,
    sampleRate,
  });
  return { musicalMelody, arrangement, pcm };
}

export function buildChiptuneLoopFromChords(
  chords: ChordEvent[],
  bpm: number,
  loopDurationSec: number,
  presetId: ChiptunePresetId,
  sampleRate = 44100,
  octaveOffset = 0,
): BuiltLoop {
  if (chords.length === 0) {
    throw new AppError('no_chords');
  }
  const arrangement = arrangeFromChords(chords, bpm, loopDurationSec, presetId, octaveOffset);
  const pcm = renderChiptuneToPcm(arrangement, {
    presetId,
    durationSec: loopDurationSec,
    sampleRate,
  });
  return { musicalMelody: arrangement.melody, arrangement, pcm };
}
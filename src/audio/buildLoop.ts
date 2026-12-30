import { arrangeFromMelody } from './arrange';
import { arrangeFromChords } from './arrangeChords';
import { musicalizePhrase } from './musicalizeMelody';
import { renderChiptuneToPcm } from './chiptuneRenderer';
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
    throw new Error('유효한 멜로디 노트가 없습니다. 조금 더 길게 흥얼해 보세요.');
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
    throw new Error('코드를 하나 이상 눌러 주세요.');
  }
  const arrangement = arrangeFromChords(chords, bpm, loopDurationSec, presetId, octaveOffset);
  const pcm = renderChiptuneToPcm(arrangement, {
    presetId,
    durationSec: loopDurationSec,
    sampleRate,
  });
  return { musicalMelody: arrangement.melody, arrangement, pcm };
}
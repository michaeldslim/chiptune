export type ChordQuality = 'maj' | 'min' | '7' | 'maj7' | 'min7';

export type ChordDef = {
  id: string;
  label: string;
  quality: ChordQuality;
  /** Close-position chord tones around C4. */
  tones: number[];
  bass: number;
};

/**
 * Pop / short-form staples: diatonic triads in C, the usual borrowed majors,
 * dominant 7ths, and the soft maj7/min7 colors.
 */
export const POP_CHORDS: ChordDef[] = [
  { id: 'C', label: 'C', quality: 'maj', tones: [60, 64, 67], bass: 48 },
  { id: 'G', label: 'G', quality: 'maj', tones: [59, 62, 67], bass: 43 },
  { id: 'Am', label: 'Am', quality: 'min', tones: [57, 60, 64], bass: 45 },
  { id: 'F', label: 'F', quality: 'maj', tones: [57, 60, 65], bass: 41 },
  { id: 'Dm', label: 'Dm', quality: 'min', tones: [57, 62, 65], bass: 38 },
  { id: 'Em', label: 'Em', quality: 'min', tones: [55, 59, 64], bass: 40 },
  { id: 'D', label: 'D', quality: 'maj', tones: [57, 62, 66], bass: 38 },
  { id: 'E', label: 'E', quality: 'maj', tones: [56, 59, 64], bass: 40 },
  { id: 'A', label: 'A', quality: 'maj', tones: [57, 61, 64], bass: 45 },
  { id: 'Bb', label: 'B♭', quality: 'maj', tones: [58, 62, 65], bass: 46 },
  { id: 'Bm', label: 'Bm', quality: 'min', tones: [59, 62, 66], bass: 47 },
  { id: 'G7', label: 'G7', quality: '7', tones: [55, 59, 62, 65], bass: 43 },
  { id: 'C7', label: 'C7', quality: '7', tones: [55, 58, 60, 64], bass: 48 },
  { id: 'D7', label: 'D7', quality: '7', tones: [57, 60, 62, 66], bass: 38 },
  { id: 'E7', label: 'E7', quality: '7', tones: [56, 59, 62, 64], bass: 40 },
  { id: 'A7', label: 'A7', quality: '7', tones: [55, 57, 61, 64], bass: 45 },
  { id: 'Cmaj7', label: 'Cmaj7', quality: 'maj7', tones: [55, 59, 60, 64], bass: 48 },
  { id: 'Fmaj7', label: 'Fmaj7', quality: 'maj7', tones: [57, 60, 64, 65], bass: 41 },
  { id: 'Am7', label: 'Am7', quality: 'min7', tones: [55, 57, 60, 64], bass: 45 },
  { id: 'Dm7', label: 'Dm7', quality: 'min7', tones: [57, 60, 62, 65], bass: 38 },
  { id: 'Em7', label: 'Em7', quality: 'min7', tones: [55, 59, 62, 64], bass: 40 },
];

const BY_ID = new Map(POP_CHORDS.map((c) => [c.id, c]));

export type ChordProgression = {
  id: string;
  title: string;
  subtitle: string;
  chordIds: string[];
};

export const POP_PROGRESSIONS: ChordProgression[] = [
  {
    id: 'canon',
    title: '캐논 in C',
    subtitle: 'C – G – Am – Em – F – C – F – G',
    chordIds: ['C', 'G', 'Am', 'Em', 'F', 'C', 'F', 'G'],
  },
  {
    id: 'axis',
    title: '팝 진행',
    subtitle: 'C – G – Am – F – C – G – F – G',
    chordIds: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'],
  },
  {
    id: 'fifties',
    title: '50s 진행',
    subtitle: 'C – Am – F – G – C – Am – Dm – G',
    chordIds: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'],
  },
  {
    id: 'sensitive',
    title: '감성 진행',
    subtitle: 'Am – F – C – G – Am – F – Dm – E',
    chordIds: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'],
  },
  {
    id: 'royal',
    title: '왕도 진행',
    subtitle: 'F – G – Em – Am – Dm – G – C – C',
    chordIds: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C'],
  },
  {
    id: 'two-five',
    title: '투 파이브 원',
    subtitle: 'Dm7 – G7 – Em7 – A7 – Dm7 – G7 – Cmaj7 – Cmaj7',
    chordIds: ['Dm7', 'G7', 'Em7', 'A7', 'Dm7', 'G7', 'Cmaj7', 'Cmaj7'],
  },
];

export function progressionToEvents(chordIds: string[]) {
  return chordIds.map((id, i) => ({ id, startSec: i, durationSec: 1 }));
}

export function chordById(id: string): ChordDef {
  const chord = BY_ID.get(id);
  if (!chord) throw new Error(`알 수 없는 코드: ${id}`);
  return chord;
}

export function transposeChord(chord: ChordDef, octaveOffset: number): ChordDef {
  const shift = octaveOffset * 12;
  return {
    ...chord,
    tones: chord.tones.map((m) => m + shift),
    bass: chord.bass + shift,
  };
}

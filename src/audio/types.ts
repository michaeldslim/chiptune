export type ChiptunePresetId = 'famicom' | 'gameboy' | 'arcade' | 'msx' | 'scc' | 'piano';

export function presetUsesHarmony(preset: ChiptunePresetId): boolean {
  return preset === 'msx' || preset === 'scc' || preset === 'piano';
}

export type NoteEvent = {
  midi: number;
  startSec: number;
  durationSec: number;
};

export type ChordEvent = {
  id: string;
  startSec: number;
  durationSec: number;
};

export type DrumKind = 'kick' | 'snare' | 'hat';

export type DrumHit = {
  startSec: number;
  kind: DrumKind;
};

export type Arrangement = {
  bpm: number;
  melody: NoteEvent[];
  melody2: NoteEvent[];
  harmony: NoteEvent[];
  bass: NoteEvent[];
  drumHits: DrumHit[];
};

export type RenderOptions = {
  presetId: ChiptunePresetId;
  durationSec: number;
  sampleRate?: number;
};
import { renderChiptuneToPcm } from './chiptuneRenderer';
import type { Arrangement, ChiptunePresetId, DrumHit, NoteEvent } from './types';

export const MSX_DEMO_BPM = 100;
export const MSX_DEMO_BARS = 8;

type DemoTrack = {
  id: 'psg' | 'scc';
  title: string;
  preset: ChiptunePresetId;
  chords: { tones: number[]; bass: number }[];
  melody: number[];
};

/** Original A-minor loop. Not based on any commercial game theme. */
const PSG_TRACK: DemoTrack = {
  id: 'psg',
  title: 'Night Relay',
  preset: 'msx',
  chords: [
    { tones: [57, 60, 64], bass: 45 },
    { tones: [57, 60, 65], bass: 41 },
    { tones: [55, 60, 64], bass: 48 },
    { tones: [55, 59, 62], bass: 43 },
    { tones: [57, 60, 64], bass: 45 },
    { tones: [57, 62, 65], bass: 38 },
    { tones: [56, 59, 64], bass: 40 },
    { tones: [57, 60, 64], bass: 45 },
  ],
  melody: [69, 72, 76, 74, 72, 71, 69, 67, 69, 72, 74, 76, 74, 72, 71, 69],
};

/** Original D-minor loop for the wavetable voice. */
const SCC_TRACK: DemoTrack = {
  id: 'scc',
  title: 'Glass Harbor',
  preset: 'scc',
  chords: [
    { tones: [57, 62, 65], bass: 38 },
    { tones: [58, 62, 65], bass: 46 },
    { tones: [57, 60, 65], bass: 41 },
    { tones: [55, 60, 64], bass: 48 },
    { tones: [57, 62, 65], bass: 38 },
    { tones: [55, 58, 62], bass: 43 },
    { tones: [57, 61, 64], bass: 45 },
    { tones: [57, 62, 65], bass: 38 },
  ],
  melody: [74, 77, 74, 72, 70, 69, 70, 72, 74, 72, 69, 67, 69, 70, 72, 74],
};

export const MSX_DEMOS = [PSG_TRACK, SCC_TRACK] as const;

export function msxDemoDurationSec(bpm = MSX_DEMO_BPM): number {
  return MSX_DEMO_BARS * 4 * (60 / bpm);
}

function buildTrack(track: DemoTrack, bpm: number): Arrangement {
  const beat = 60 / bpm;
  const barSec = beat * 4;
  const half = beat * 2;
  const eighth = beat / 2;
  const melody: NoteEvent[] = track.melody.map((midi, i) => ({
    midi,
    startSec: i * half,
    durationSec: half * 0.9,
  }));
  const harmony: NoteEvent[] = [];
  const bass: NoteEvent[] = [];
  const drumHits: DrumHit[] = [];

  for (let bar = 0; bar < MSX_DEMO_BARS; bar++) {
    const chord = track.chords[bar];
    for (let slot = 0; slot < 8; slot++) {
      harmony.push({
        midi: chord.tones[slot % chord.tones.length] + 12,
        startSec: bar * barSec + slot * eighth,
        durationSec: eighth * 0.65,
      });
    }
    for (let b = 0; b < 4; b++) {
      const t = bar * barSec + b * beat;
      bass.push({
        midi: b % 2 === 0 ? chord.bass : chord.bass + 7,
        startSec: t,
        durationSec: beat * 0.75,
      });
      if (b === 0 || b === 2) drumHits.push({ startSec: t, kind: 'kick' });
      if (b === 1 || b === 3) drumHits.push({ startSec: t, kind: 'snare' });
      drumHits.push({ startSec: t, kind: 'hat' });
      drumHits.push({ startSec: t + eighth, kind: 'hat' });
    }
  }

  return { bpm, melody, melody2: [], harmony, bass, drumHits };
}

export function renderMsxDemoPcm(
  demoId: 'psg' | 'scc',
  sampleRate = 44100,
): Float32Array {
  const track = demoId === 'scc' ? SCC_TRACK : PSG_TRACK;
  return renderChiptuneToPcm(buildTrack(track, MSX_DEMO_BPM), {
    presetId: track.preset,
    durationSec: msxDemoDurationSec(),
    sampleRate,
  });
}

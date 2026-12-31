import { presetUsesHarmony, type Arrangement, type ChiptunePresetId, type DrumHit, type NoteEvent } from './types';
import {
  buildSongPlan,
  chordRootMidi,
  chordToneMidis,
  liftBassMidi,
  type SongPlan,
} from './musicTheory';

function barIndexAt(timeSec: number, barSec: number): number {
  return Math.max(0, Math.floor(timeSec / barSec + 1e-6));
}

function bassLine(plan: SongPlan, bpm: number, durationSec: number): NoteEvent[] {
  const beat = 60 / bpm;
  const barSec = beat * 4;
  const out: NoteEvent[] = [];
  const bars = Math.ceil(durationSec / barSec);

  for (let bar = 0; bar < bars; bar++) {
    const root = liftBassMidi(chordRootMidi(plan, bar, 3));
    const fifth = root + 7;
    const t0 = bar * barSec;
    const t2 = t0 + beat * 2;
    if (t0 < durationSec - 0.01) {
      out.push({
        midi: root,
        startSec: t0,
        durationSec: Math.min(beat * 1.85, durationSec - t0),
      });
    }
    if (t2 < durationSec - 0.01) {
      out.push({
        midi: fifth,
        startSec: t2,
        durationSec: Math.min(beat * 1.85, durationSec - t2),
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
  const shape = [0, 1, 2, 1];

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

type HatMode = 'offbeat' | 'quarter' | 'eighth';

const PRESET_HAT: Record<ChiptunePresetId, HatMode> = {
  famicom: 'offbeat',
  gameboy: 'quarter',
  arcade: 'eighth',
  msx: 'offbeat',
  scc: 'quarter',
  piano: 'quarter',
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
): DrumHit[] {
  const beat = 60 / bpm;
  const barSec = beat * 4;
  const eighth = beat / 2;
  const hatMode = PRESET_HAT[preset];
  const hits: DrumHit[] = [];
  const bars = Math.ceil(durationSec / barSec);

  for (let bar = 0; bar < bars; bar++) {
    for (let slot = 0; slot < 8; slot++) {
      const t = bar * barSec + slot * eighth;
      if (t >= durationSec - 0.01) break;
      if (slot === 0 || slot === 4) hits.push({ startSec: t, kind: 'kick' });
      if (slot === 2 || slot === 6) hits.push({ startSec: t, kind: 'snare' });
      if (hatOnSlot(hatMode, slot)) hits.push({ startSec: t, kind: 'hat' });
    }
  }
  return hits;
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
      durationSec: Math.min(n.durationSec * 0.92, loopDurationSec - n.startSec),
    }));

  const arpOctave = Math.max(4, Math.floor((plan.leadCenter - 14) / 12));
  const color = chordArpeggio(plan, bpm, loopDurationSec, arpOctave, lead);

  return {
    bpm,
    melody: lead,
    melody2: presetUsesHarmony(preset) ? [] : color,
    harmony: presetUsesHarmony(preset) ? color : [],
    bass: bassLine(plan, bpm, loopDurationSec),
    drumHits: drumsForPreset(bpm, loopDurationSec, preset),
  };
}

import type { ChiptunePresetId } from '../audio/types';

export type PresetWave = 'square' | 'triangle' | 'pulse' | 'wavetable';

export type PresetVoice = {
  wave: PresetWave;
  pulseDuty?: number;
  gain: number;
  attackSec: number;
  releaseSec: number;
  detuneCents: number;
  vibratoHz?: number;
  vibratoDepthCents?: number;
};

export type DrumEngine = 'nes' | 'gameboy' | 'arcade' | 'msx' | 'scc';

export type ChiptunePreset = {
  id: ChiptunePresetId;
  label: string;
  subtitle: string;
  melody: PresetVoice;
  melody2?: PresetVoice;
  harmony?: PresetVoice;
  bass: PresetVoice;
  drums: DrumEngine;
  drumGain: number;
  ayClockHz?: number;
  /** Post-mix bit crush (0 = off). */
  bitCrush?: number;
  masterGain: number;
};

export const CHIP_PRESETS: Record<ChiptunePresetId, ChiptunePreset> = {
  famicom: {
    id: 'famicom',
    label: 'Famicom',
    subtitle: '2A03 pulse + triangle',
    melody: {
      wave: 'pulse',
      pulseDuty: 0.125,
      gain: 0.30,
      attackSec: 0.002,
      releaseSec: 0.018,
      detuneCents: 0,
      vibratoHz: 5.5,
      vibratoDepthCents: 12,
    },
    melody2: {
      wave: 'pulse',
      pulseDuty: 0.25,
      gain: 0.16,
      attackSec: 0.001,
      releaseSec: 0.02,
      detuneCents: 4,
    },
    bass: {
      wave: 'triangle',
      gain: 0.55,
      attackSec: 0.001,
      releaseSec: 0.08,
      detuneCents: 0,
    },
    drums: 'nes',
    drumGain: 0.45,
    bitCrush: 6,
    masterGain: 0.85,
  },
  gameboy: {
    id: 'gameboy',
    label: 'Game Boy',
    subtitle: 'DMG CH1/CH2 pulse',
    melody: {
      wave: 'pulse',
      pulseDuty: 0.25,
      gain: 0.28,
      attackSec: 0.0005,
      releaseSec: 0.012,
      detuneCents: 0,
    },
    melody2: {
      wave: 'pulse',
      pulseDuty: 0.5,
      gain: 0.16,
      attackSec: 0.0005,
      releaseSec: 0.016,
      detuneCents: -6,
    },
    bass: {
      wave: 'pulse',
      pulseDuty: 0.5,
      gain: 0.38,
      attackSec: 0.0005,
      releaseSec: 0.04,
      detuneCents: 0,
    },
    drums: 'gameboy',
    drumGain: 0.42,
    bitCrush: 5,
    masterGain: 0.9,
  },
  arcade: {
    id: 'arcade',
    label: 'Arcade',
    subtitle: 'Dual square stack',
    melody: {
      wave: 'square',
      gain: 0.26,
      attackSec: 0.001,
      releaseSec: 0.02,
      detuneCents: 11,
      vibratoHz: 6,
      vibratoDepthCents: 18,
    },
    melody2: {
      wave: 'square',
      gain: 0.16,
      attackSec: 0.001,
      releaseSec: 0.016,
      detuneCents: -7,
    },
    bass: {
      wave: 'square',
      gain: 0.44,
      attackSec: 0.001,
      releaseSec: 0.06,
      detuneCents: 0,
    },
    drums: 'arcade',
    drumGain: 0.5,
    bitCrush: 7,
    masterGain: 0.88,
  },
  msx: {
    id: 'msx',
    label: 'MSX PSG',
    subtitle: 'AY-3-8910 3ch PSG',
    melody: {
      wave: 'square',
      gain: 0.24,
      attackSec: 0.001,
      releaseSec: 0.016,
      detuneCents: 0,
    },
    harmony: {
      wave: 'square',
      gain: 0.16,
      attackSec: 0.001,
      releaseSec: 0.016,
      detuneCents: 3,
    },
    bass: {
      wave: 'square',
      gain: 0.36,
      attackSec: 0.001,
      releaseSec: 0.14,
      detuneCents: 0,
    },
    drums: 'msx',
    drumGain: 0.4,
    ayClockHz: 1_789_772.5,
    bitCrush: 6,
    masterGain: 0.82,
  },
  scc: {
    id: 'scc',
    label: 'MSX SCC',
    subtitle: 'Original wavetable voice',
    melody: {
      wave: 'wavetable',
      gain: 0.26,
      attackSec: 0.002,
      releaseSec: 0.03,
      detuneCents: 0,
      vibratoHz: 5,
      vibratoDepthCents: 10,
    },
    harmony: {
      wave: 'wavetable',
      gain: 0.17,
      attackSec: 0.002,
      releaseSec: 0.024,
      detuneCents: 4,
    },
    bass: {
      wave: 'square',
      gain: 0.34,
      attackSec: 0.001,
      releaseSec: 0.1,
      detuneCents: 0,
    },
    drums: 'scc',
    drumGain: 0.38,
    bitCrush: 5,
    masterGain: 0.84,
  },
};
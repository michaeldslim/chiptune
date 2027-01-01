import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Asset, requestPermissionsAsync } from 'expo-media-library';

import { buildChiptuneLoop, buildChiptuneLoopFromChords } from '../audio/buildLoop';
import { renderKssWavFile } from '../audio/kssEngine';
import type { KssMixMode } from '../audio/kssFormat';
import { renderMsxDemoPcm } from '../audio/originalMsxDemo';
import { floatTo16BitPcm, encodeWav } from '../audio/wav';
import { AppError } from '../i18n/AppError';
import type { ChiptunePresetId, ChordEvent, NoteEvent } from '../audio/types';
import type { KssTrack } from '../kss/kssLibrary';

export const LOOP_DURATION_SEC = 10;
const SAMPLE_RATE = 44100;

export type ExportResult = { uri: string; bytes: number };

export async function renderLoopWav(
  melody: NoteEvent[],
  bpm: number,
  presetId: ChiptunePresetId,
  octaveOffset = 0,
): Promise<ExportResult> {
  const { pcm } = buildChiptuneLoop(
    melody,
    bpm,
    LOOP_DURATION_SEC,
    presetId,
    SAMPLE_RATE,
    octaveOffset,
  );
  return writeWavFile(pcm, `chiptune-loop-${Date.now()}.wav`);
}

export async function renderChordLoopWav(
  chords: ChordEvent[],
  bpm: number,
  presetId: ChiptunePresetId,
  octaveOffset = 0,
): Promise<ExportResult> {
  const { pcm } = buildChiptuneLoopFromChords(
    chords,
    bpm,
    LOOP_DURATION_SEC,
    presetId,
    SAMPLE_RATE,
    octaveOffset,
  );
  return writeWavFile(pcm, `chiptune-chords-${Date.now()}.wav`);
}

export async function renderMsxDemoWav(demoId: 'psg' | 'scc'): Promise<ExportResult> {
  const pcm = renderMsxDemoPcm(demoId, SAMPLE_RATE);
  return writeWavFile(pcm, `msx-demo-${demoId}.wav`);
}

export async function renderKssWav(track: KssTrack, mode: KssMixMode): Promise<ExportResult> {
  return renderKssWavFile(track, mode);
}

async function writeWavFile(pcm: Float32Array, name: string): Promise<ExportResult> {
  const wav = encodeWav(floatTo16BitPcm(pcm), SAMPLE_RATE);
  const file = new File(Paths.document, name);
  await file.write(new Uint8Array(wav));
  return { uri: file.uri, bytes: wav.byteLength };
}

export async function shareWav(uri: string, dialogTitle: string): Promise<void> {
  const can = await Sharing.isAvailableAsync();
  if (!can) throw new AppError('sharing_unavailable');
  await Sharing.shareAsync(uri, {
    mimeType: 'audio/wav',
    dialogTitle,
  });
}

export async function saveWavToLibrary(uri: string): Promise<void> {
  const { status } = await requestPermissionsAsync(true);
  if (status !== 'granted') {
    throw new AppError('media_permission');
  }
  await Asset.create(uri);
}
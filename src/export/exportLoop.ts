import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Asset, requestPermissionsAsync } from 'expo-media-library';

import { buildChiptuneLoop, buildChiptuneLoopFromChords } from '../audio/buildLoop';
import { renderMsxDemoPcm } from '../audio/originalMsxDemo';
import { floatTo16BitPcm, encodeWav } from '../audio/wav';
import type { ChiptunePresetId, ChordEvent, NoteEvent } from '../audio/types';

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

async function writeWavFile(pcm: Float32Array, name: string): Promise<ExportResult> {
  const wav = encodeWav(floatTo16BitPcm(pcm), SAMPLE_RATE);
  const file = new File(Paths.document, name);
  await file.write(new Uint8Array(wav));
  return { uri: file.uri, bytes: wav.byteLength };
}

export async function shareWav(uri: string): Promise<void> {
  const can = await Sharing.isAvailableAsync();
  if (!can) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(uri, {
    mimeType: 'audio/wav',
    dialogTitle: '10초 칩튠 루프 내보내기',
  });
}

export async function saveWavToLibrary(uri: string): Promise<void> {
  const { status } = await requestPermissionsAsync(true);
  if (status !== 'granted') {
    throw new Error('미디어 라이브러리 권한이 필요합니다');
  }
  await Asset.create(uri);
}
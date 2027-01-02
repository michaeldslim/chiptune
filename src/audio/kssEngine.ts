import { File, Paths } from 'expo-file-system';

import KssPlayer from '../../modules/kss-player';
import { AppError, type ErrorCode } from '../i18n/AppError';
import type { KssTrack } from '../kss/kssLibrary';
import type { KssPlaylistEntry } from '../kss/kssPlaylist';
import type { KssMixMode } from './kssFormat';

const KSS_ERROR_CODES: ErrorCode[] = [
  'kss_invalid',
  'kss_unsupported',
  'kss_missing',
  'kss_engine_failed',
  'kss_render_failed',
  'kss_silent',
];

function fsPath(uri: string): string {
  if (!uri.startsWith('file://')) return uri;
  return decodeURIComponent(uri.replace('file://', ''));
}

function errorCodeFromUnknown(error: unknown): ErrorCode | null {
  if (!error || typeof error !== 'object') return null;
  const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
  const message = error instanceof Error ? error.message : '';
  for (const candidate of KSS_ERROR_CODES) {
    if (code === candidate || code.endsWith(candidate) || message.includes(candidate)) {
      return candidate;
    }
  }
  return null;
}

export type KssSongInfo = {
  song: number;
  long: boolean;
  title?: string;
  duration?: string;
  durationMs?: number;
};

export function kssSongsFromPlaylist(playlist: KssPlaylistEntry[]): KssSongInfo[] {
  return playlist.map((entry) => ({
    song: entry.song,
    long: true,
    title: entry.title,
    duration: entry.duration,
    durationMs: entry.durationMs,
  }));
}

export async function playKssLive(
  track: KssTrack,
  mode: KssMixMode,
  song: number,
  durationMs: number,
  volume: number,
  loop: boolean,
): Promise<void> {
  const source = new File(track.uri);
  if (!source.exists) throw new AppError('kss_missing');
  try {
    await KssPlayer.play(fsPath(source.uri), mode, song, durationMs, volume, loop);
  } catch (error) {
    const code = errorCodeFromUnknown(error);
    throw new AppError(code ?? 'kss_engine_failed');
  }
}

export function pauseKssLive(): void {
  KssPlayer.pause();
}

export function resumeKssLive(): void {
  KssPlayer.resume();
}

export function stopKssLive(): void {
  KssPlayer.stop();
}

export function setKssLiveVolume(volume: number): void {
  KssPlayer.setVolume(Math.min(1, Math.max(0, volume)));
}

export function setKssLiveLoop(loop: boolean): void {
  KssPlayer.setLoop(loop);
}

export function addKssPlaybackFinishedListener(listener: () => void): { remove: () => void } {
  return KssPlayer.addListener('onPlaybackFinished', listener);
}

export async function scanKssSongs(track: KssTrack): Promise<KssSongInfo[]> {
  const source = new File(track.uri);
  if (!source.exists) throw new AppError('kss_missing');
  try {
    return await KssPlayer.scanSongs(fsPath(source.uri));
  } catch (error) {
    const code = errorCodeFromUnknown(error);
    throw new AppError(code ?? 'kss_engine_failed');
  }
}

export async function renderKssWavFile(
  track: KssTrack,
  mode: KssMixMode,
  song: number,
): Promise<{ uri: string; bytes: number }> {
  const source = new File(track.uri);
  if (!source.exists) throw new AppError('kss_missing');

  const dest = new File(Paths.document, `kss-${track.id}-${mode}-${song}.wav`);
  try {
    await KssPlayer.renderWav(fsPath(source.uri), fsPath(dest.uri), mode, song);
  } catch (error) {
    const code = errorCodeFromUnknown(error);
    throw new AppError(code ?? 'kss_engine_failed');
  }

  if (!dest.exists || dest.size <= 44) throw new AppError('kss_render_failed');
  return { uri: dest.uri, bytes: dest.size };
}

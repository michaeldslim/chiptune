import { File, Paths } from 'expo-file-system';

import KssPlayer from '../../modules/kss-player';
import { AppError, type ErrorCode } from '../i18n/AppError';
import type { KssTrack } from '../kss/kssLibrary';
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

export async function renderKssWavFile(
  track: KssTrack,
  mode: KssMixMode,
): Promise<{ uri: string; bytes: number }> {
  const source = new File(track.uri);
  if (!source.exists) throw new AppError('kss_missing');

  const dest = new File(Paths.document, `kss-${track.id}-${mode}.wav`);
  try {
    await KssPlayer.renderWav(fsPath(source.uri), fsPath(dest.uri), mode, 0);
  } catch (error) {
    const code = errorCodeFromUnknown(error);
    throw new AppError(code ?? 'kss_engine_failed');
  }

  if (!dest.exists || dest.size <= 44) throw new AppError('kss_render_failed');
  return { uri: dest.uri, bytes: dest.size };
}

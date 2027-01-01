import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

import {
  isKssFileName,
  isKssMagic,
  isM3uFileName,
  kssFileNameFromUri,
  kssTitleFromFileName,
} from '../audio/kssFormat';
import { AppError } from '../i18n/AppError';
import KssPlayer from '../../modules/kss-player';
import {
  decodePlaylistBytes,
  parseKssPlaylist,
  playlistBaseName,
  playlistKssFileName,
  type KssPlaylistEntry,
} from './kssPlaylist';

const STORAGE_KEY = '@chiptune/kss-library';

export type KssTrack = {
  id: string;
  name: string;
  fileName: string;
  uri: string;
  playlist?: KssPlaylistEntry[];
};

export type KssPickResult = {
  tracks: KssTrack[];
  added: number;
  playlists: number;
};

function libraryDir(): Directory {
  return new Directory(Paths.document, 'kss');
}

function ensureLibraryDir(): Directory {
  const dir = libraryDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function trackFromStoredFile(file: File): KssTrack | null {
  const fileName = file.name;
  if (!isKssFileName(fileName) || !file.exists) return null;
  const id = fileName.replace(/\.kssx?$/i, '');
  const track = {
    id,
    name: kssTitleFromFileName(fileName),
    fileName,
    uri: file.uri,
  };
  return { ...track, playlist: playlistFromDisk(track) };
}

function playlistFileForTrack(track: KssTrack): File {
  return new File(ensureLibraryDir(), `${track.id}.m3u`);
}

function playlistFromDisk(track: KssTrack): KssPlaylistEntry[] | undefined {
  const file = playlistFileForTrack(track);
  if (!file.exists) return track.playlist;
  try {
    const parsed = parseKssPlaylist(decodePlaylistBytes(file.bytesSync()));
    return parsed.length > 0 ? parsed : track.playlist;
  } catch {
    return track.playlist;
  }
}

export async function loadKssLibrary(): Promise<KssTrack[]> {
  const dir = libraryDir();
  const fromDisk = dir.exists
    ? dir
        .list()
        .filter((item): item is File => item instanceof File)
        .map(trackFromStoredFile)
        .filter((track): track is KssTrack => track !== null)
    : [];

  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return fromDisk;

  try {
    const parsed = JSON.parse(raw) as KssTrack[];
    if (!Array.isArray(parsed)) return fromDisk;
    const catalog = parsed
      .filter((track) => track?.id && track.uri && new File(track.uri).exists)
      .map((track) => ({ ...track, playlist: playlistFromDisk(track) ?? track.playlist }));
    if (catalog.length > 0) return catalog;

    return fromDisk;
  } catch {
    return fromDisk;
  }
}

async function saveKssLibrary(tracks: KssTrack[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tracks));
}

function nextId(): string {
  return `kss-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function looksLikeDocumentId(name: string): boolean {
  return /^\d+$/.test(name.trim()) || /^msf:\d+$/i.test(name.trim());
}

function usableFileName(name: string): string | null {
  const cleaned = kssFileNameFromUri(name);
  if (!cleaned || looksLikeDocumentId(cleaned)) return null;
  return cleaned;
}

function pickedDisplayName(source: File): string {
  try {
    const nativeName = KssPlayer.displayName(source.uri);
    const fromNative = nativeName ? usableFileName(nativeName) : null;
    if (fromNative) return fromNative;
  } catch {
    // Fall back to URI parsing when the native display name is unavailable.
  }

  const fromName = usableFileName(source.name || '');
  if (fromName) return fromName;
  const fromUri = usableFileName(source.uri || '');
  if (fromUri) return fromUri;
  return 'track.kss';
}

function pickedAnyFileName(source: File, fallback: string): string {
  try {
    const nativeName = KssPlayer.displayName(source.uri);
    const fromNative = nativeName ? usableFileName(nativeName) : null;
    if (fromNative) return fromNative;
  } catch {
    // Fall back to URI parsing when the native display name is unavailable.
  }

  const fromName = usableFileName(source.name || '');
  if (fromName) return fromName;
  const fromUri = usableFileName(source.uri || '');
  if (fromUri) return fromUri;
  return fallback;
}

function trackMatchesName(track: KssTrack, name: string): boolean {
  const base = playlistBaseName(name);
  return playlistBaseName(track.fileName) === base || playlistBaseName(track.name) === base;
}

async function savePlaylist(track: KssTrack, bytes: Uint8Array, playlist: KssPlaylistEntry[]) {
  const dest = playlistFileForTrack(track);
  if (dest.exists) dest.delete();
  dest.create();
  await dest.write(bytes);
  track.playlist = playlist;
}

async function importPickedFile(source: File): Promise<KssTrack> {
  const bytes = await source.bytes();
  if (!isKssMagic(bytes)) throw new AppError('kss_invalid');

  const fileName = pickedDisplayName(source);
  const id = nextId();
  const dest = new File(ensureLibraryDir(), `${id}.kss`);
  if (dest.exists) dest.delete();
  dest.create();
  await dest.write(bytes);

  return {
    id,
    name: kssTitleFromFileName(fileName),
    fileName,
    uri: dest.uri,
  };
}

export async function pickKssFiles(existing: KssTrack[]): Promise<KssPickResult> {
  const picked = await File.pickFileAsync({
    multipleFiles: true,
    mimeTypes: ['*/*'],
  });
  if (picked.canceled || !picked.result?.length) {
    return { tracks: existing, added: 0, playlists: 0 };
  }

  const next = existing.map((track) => ({ ...track }));
  const kssFiles: File[] = [];
  const m3uFiles: File[] = [];
  let lastError: unknown = null;

  for (const file of picked.result) {
    const name = pickedAnyFileName(file, file.name || '');
    if (isM3uFileName(name) || isM3uFileName(file.name || '')) {
      m3uFiles.push(file);
      continue;
    }
    kssFiles.push(file);
  }

  let added = 0;
  for (const file of kssFiles) {
    try {
      next.push(await importPickedFile(file));
      added += 1;
    } catch (error) {
      lastError = error;
    }
  }

  let playlists = 0;
  let unmatched = 0;
  for (const file of m3uFiles) {
    try {
      const bytes = await file.bytes();
      const text = decodePlaylistBytes(bytes);
      const playlist = parseKssPlaylist(text);
      if (playlist.length === 0) throw new AppError('kss_unsupported');

      const pickedName = pickedAnyFileName(file, 'playlist.m3u');
      const referenced = playlistKssFileName(text);
      const target =
        next.find((track) => trackMatchesName(track, pickedName)) ??
        (referenced ? next.find((track) => trackMatchesName(track, referenced)) : undefined);
      if (!target) {
        unmatched += 1;
        continue;
      }
      await savePlaylist(target, bytes, playlist);
      playlists += 1;
    } catch (error) {
      lastError = error;
    }
  }

  if (added === 0 && playlists === 0) {
    if (unmatched > 0) throw new AppError('kss_playlist_unmatched');
    if (lastError instanceof AppError) throw lastError;
    throw new AppError('kss_pick_failed');
  }

  await saveKssLibrary(next);
  return { tracks: next, added, playlists };
}

export async function removeKssTrack(existing: KssTrack[], id: string): Promise<KssTrack[]> {
  const target = existing.find((track) => track.id === id);
  if (target) {
    const file = new File(target.uri);
    if (file.exists) file.delete();
    const playlist = playlistFileForTrack(target);
    if (playlist.exists) playlist.delete();
  }
  const next = existing.filter((track) => track.id !== id);
  await saveKssLibrary(next);
  return next;
}

export async function readKssTrackBytes(track: KssTrack): Promise<Uint8Array> {
  const file = new File(track.uri);
  if (!file.exists) throw new AppError('kss_missing');
  return file.bytes();
}

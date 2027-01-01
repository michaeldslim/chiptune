import { decodeShiftJisBytes } from './shiftJis';

export type KssPlaylistEntry = {
  song: number;
  title: string;
  duration?: string;
  durationMs?: number;
};

function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function decodeShiftJis(bytes: Uint8Array): string | null {
  for (const label of ['shift-jis', 'shift_jis', 'csshiftjis']) {
    try {
      return new TextDecoder(label).decode(bytes);
    } catch {
      // Hermes TextDecoder does not include Shift-JIS, so fall through to the table.
    }
  }
  try {
    return decodeShiftJisBytes(bytes);
  } catch {
    return null;
  }
}

export function decodePlaylistBytes(bytes: Uint8Array): string {
  return decodeUtf8(bytes) ?? decodeShiftJis(bytes) ?? new TextDecoder('utf-8').decode(bytes);
}

export function playlistBaseName(name: string): string {
  return name
    .trim()
    .replace(/\.m3u8?$/i, '')
    .replace(/\.kssx?$/i, '')
    .toLowerCase();
}

export function parsePlaylistDurationMs(raw: string): number | undefined {
  const value = raw.trim();
  if (!value || value === '-') return undefined;

  const clock = value.match(/^(\d+):(\d{1,2})(?:\.(\d+))?$/);
  if (clock) {
    const minutes = Number.parseInt(clock[1], 10);
    const seconds = Number.parseInt(clock[2], 10);
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds > 59) return undefined;
    const fraction = clock[3] ? Number.parseFloat(`0.${clock[3]}`) : 0;
    const totalMs = Math.round((minutes * 60 + seconds + fraction) * 1000);
    return totalMs > 0 ? totalMs : undefined;
  }

  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const total = Number.parseFloat(value);
    if (!Number.isFinite(total) || total <= 0) return undefined;
    return Math.round(total * 1000);
  }

  return undefined;
}

export function formatPlaylistDuration(raw: string): string | undefined {
  const value = raw.trim();
  if (!value) return undefined;

  const durationMs = parsePlaylistDurationMs(value);
  if (durationMs) {
    const totalSeconds = Math.round(durationMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  const clock = value.match(/^(\d+):(\d{1,2})$/);
  if (clock) {
    const minutes = Number.parseInt(clock[1], 10);
    const seconds = Number.parseInt(clock[2], 10);
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds > 59) return value;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  return value;
}

function parseSongNumber(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith('$')) {
    const hex = Number.parseInt(value.slice(1), 16);
    return Number.isFinite(hex) ? hex : null;
  }
  const song = Number.parseInt(value, 10);
  return Number.isFinite(song) ? song : null;
}

export function parseKssPlaylist(text: string): KssPlaylistEntry[] {
  const entries: KssPlaylistEntry[] = [];
  const seen = new Set<number>();

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const marker = line.search(/::\s*kss\s*,/i);
    if (marker < 0) continue;

    const payload = line.slice(marker).replace(/^::\s*kss\s*,/i, '');
    const comma = payload.indexOf(',');
    const song = parseSongNumber(comma < 0 ? payload : payload.slice(0, comma));
    if (song === null || seen.has(song)) continue;

    const rest = comma < 0 ? '' : payload.slice(comma + 1);
    const fields = rest.split(',');
    const title = fields[0]?.trim() || `Song ${song}`;
    const durationRaw = fields[1] ?? '';
    const duration = formatPlaylistDuration(durationRaw);
    const durationMs = parsePlaylistDurationMs(durationRaw);
    seen.add(song);
    entries.push({
      song,
      title,
      ...(duration ? { duration } : {}),
      ...(durationMs ? { durationMs } : {}),
    });
  }

  return entries;
}

export function playlistKssFileName(text: string): string | null {
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const marker = line.search(/::\s*kss\s*,/i);
    if (marker < 0) continue;
    const fileName = line.slice(0, marker).split(/[/\\]/).pop()?.trim();
    if (fileName) return fileName;
  }
  return null;
}

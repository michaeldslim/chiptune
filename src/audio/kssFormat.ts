export type KssMixMode = 'all' | 'psg' | 'scc';

export function isKssFileName(name: string): boolean {
  return /\.kssx?$/i.test(name.trim());
}

export function isM3uFileName(name: string): boolean {
  return /\.m3u8?$/i.test(name.trim());
}

export function kssTitleFromFileName(name: string): string {
  return name.replace(/\.kssx?$/i, '').trim() || name;
}

export function kssFileNameFromUri(uriOrName: string): string {
  let decoded = uriOrName.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep the original string when it is not URI-encoded.
  }
  const lastSegment = decoded.split(/[/\\]/).pop() ?? decoded;
  const afterColon = lastSegment.includes(':')
    ? (lastSegment.slice(lastSegment.lastIndexOf(':') + 1).split('/').pop() ?? lastSegment)
    : lastSegment;
  return afterColon.trim();
}

export function isKssMagic(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false;
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  return magic === 'KSCC' || magic === 'KSSX';
}

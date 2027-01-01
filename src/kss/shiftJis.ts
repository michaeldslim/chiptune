import { SHIFT_JIS_TABLE_BASE64 } from './shiftJisTable';

let table: Uint16Array | null = null;

function shiftJisTable(): Uint16Array {
  if (table) return table;
  const binary = globalThis.atob(SHIFT_JIS_TABLE_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  table = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
  return table;
}

function mappedChar(lead: number, trail: number): string {
  const code = shiftJisTable()[(lead << 8) | trail] ?? 0;
  return code ? String.fromCharCode(code) : '\uFFFD';
}

export function decodeShiftJisBytes(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const lead = bytes[i];
    if (lead <= 0x7f) {
      out += String.fromCharCode(lead);
      continue;
    }
    if (lead >= 0xa1 && lead <= 0xdf) {
      out += mappedChar(lead, 0);
      continue;
    }
    const trail = bytes[i + 1];
    if (trail === undefined) {
      out += '\uFFFD';
      break;
    }
    i += 1;
    out += mappedChar(lead, trail);
  }
  return out;
}

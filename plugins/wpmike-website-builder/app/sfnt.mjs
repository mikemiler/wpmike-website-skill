// Reads what a font file says about itself: format, family, weight, italic and kind of letters. woff2, woff, ttf and otf, no dependencies.
import { brotliDecompressSync, inflateSync } from 'node:zlib';

const MAX = { maxOutputLength: 60 * 1024 * 1024 };
const WANTED = ['name', 'OS/2', 'fvar'];
const SHORT = { 5: 'name', 6: 'OS/2', 10: 'glyf', 11: 'loca', 47: 'fvar' }; // the tables that woff2 writes as a number, only those that matter here

const READ = {
  sfnt: (b) => Object.fromEntries(Array.from({ length: b.readUInt16BE(4) }, (_, i) => 12 + i * 16).map((at) => [b.toString('latin1', at, at + 4), b.subarray(b.readUInt32BE(at + 8), b.readUInt32BE(at + 8) + b.readUInt32BE(at + 12))])),
  woff: (b) => Object.fromEntries(Array.from({ length: b.readUInt16BE(12) }, (_, i) => 44 + i * 20).map((at) => {
    const [tag, start, packed, full] = [b.toString('latin1', at, at + 4), ...[4, 8, 12].map((n) => b.readUInt32BE(at + n))], data = b.subarray(start, start + packed);
    return [tag, WANTED.includes(tag) && packed < full ? inflateSync(data, MAX) : data];
  })),
  woff2: (b) => {
    let at = 48, from = 0;
    const number = () => { let n = 0; for (let i = 0; i < 5; i++) { const byte = b[at++]; n = n * 128 + (byte & 127); if (byte < 128) return n; } throw new Error('bad number'); };
    const list = Array.from({ length: b.readUInt16BE(12) }, () => {
      const flags = b[at++], known = flags & 63, version = flags >> 6, tag = known === 63 ? b.toString('latin1', at, at += 4) : SHORT[known], size = number(), outline = tag === 'glyf' || tag === 'loca';
      return [tag, (outline ? version === 0 : version !== 0) ? number() : size]; // the length after a transformation
    });
    const all = brotliDecompressSync(b.subarray(at, at + b.readUInt32BE(20)), MAX);
    return Object.fromEntries(list.map(([tag, size]) => [tag, all.subarray(from, from += size)]));
  },
};

function familyName(table) {
  const strings = table.readUInt16BE(4), found = {};
  for (let at = 6; at < 6 + table.readUInt16BE(2) * 12; at += 12) {
    const [platform, , , id, length, offset] = [0, 2, 4, 6, 8, 10].map((n) => table.readUInt16BE(at + n));
    if (id !== 1 && id !== 16) continue;
    const text = Buffer.from(table.subarray(strings + offset, strings + offset + length));
    found[id] ??= platform === 1 ? text.toString('latin1') : text.swap16().toString('utf16le');
  }
  return found[16] ?? found[1] ?? null; // 16 is the family without the weight in it
}

/** null: not a font. What the file does not say is null or left out. range: lightest and boldest weight of a variable font. */
export function readFont(bytes) {
  const start = bytes.toString('latin1', 0, 4), type = { wOF2: 'woff2', wOFF: 'woff', OTTO: 'opentype', '\0\x01\0\0': 'truetype', true: 'truetype' }[start];
  if (!type || (type.startsWith('woff') && bytes.length > 12 && bytes.readUInt32BE(8) !== bytes.length)) return null;
  try {
    const tables = READ[type.startsWith('woff') ? type : 'sfnt'](bytes), os = tables['OS/2'], font = { type, family: tables.name ? familyName(tables.name) : null, weight: null, italic: false, range: null, kind: 'sans-serif' };
    if (os?.length >= 64) {
      const weight = Math.round(os.readUInt16BE(4) / 100) * 100, look = os[30], [letters, serif, , width] = os.subarray(32, 36);
      font.weight = weight >= 100 && weight <= 1000 ? weight : null;
      font.italic = (os.readUInt16BE(62) & 1) === 1;
      font.kind = letters === 3 || look === 10 ? 'cursive' : letters === 2 && width === 9 ? 'monospace' : (letters === 2 && serif >= 2 && serif <= 10) || [1, 2, 3, 4, 5, 7].includes(look) ? 'serif' : 'sans-serif';
    }
    const { fvar } = tables;
    if (fvar) for (let i = 0, at = fvar.readUInt16BE(4); i < fvar.readUInt16BE(8); i++, at += fvar.readUInt16BE(10)) {
      if (fvar.toString('latin1', at, at + 4) === 'wght') font.range = [fvar.readInt32BE(at + 4), fvar.readInt32BE(at + 12)].map((n) => Math.round(n / 65536));
    }
    return font;
  } catch { return null; }
}

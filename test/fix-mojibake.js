'use strict';
// Repairs UTF-8 text that was once read as Windows-1252 and saved again (a padlock icon showing as 4 odd characters).
// Dry run:  node test/fix-mojibake.js <file> ...
// Write:    node test/fix-mojibake.js --write <file> ...

const fs = require('fs');

// Code points that Windows-1252 puts in bytes 0x80-0x9F. The five unused bytes decode to the same C1 code point.
const HIGH = {
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88,
  0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93,
  0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B,
  0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F,
};

function byteOf(ch) {
  const c = ch.charCodeAt(0);
  if (c >= 0x80 && c <= 0xFF) return c;
  return HIGH[c] !== undefined ? HIGH[c] : -1;
}

const strict = new TextDecoder('utf-8', { fatal: true });

// Returns { text, count, found }. Only a complete, valid UTF-8 byte sequence is replaced; anything else is left alone.
function repair(src) {
  let out = '', count = 0;
  const found = new Map();
  for (let i = 0; i < src.length; i++) {
    const lead = byteOf(src[i]);
    const len = lead >= 0xC2 && lead <= 0xDF ? 2 : lead >= 0xE0 && lead <= 0xEF ? 3 : lead >= 0xF0 && lead <= 0xF4 ? 4 : 0;
    if (len && i + len <= src.length) {
      const bytes = [lead];
      for (let j = 1; j < len; j++) {
        const b = byteOf(src[i + j]);
        if (b < 0x80 || b > 0xBF) break;
        bytes.push(b);
      }
      if (bytes.length === len) {
        let good = null;
        try { good = strict.decode(Uint8Array.from(bytes)); } catch (_) { good = null; }
        if (good !== null) {
          out += good; count++; found.set(good, (found.get(good) || 0) + 1);
          i += len - 1;
          continue;
        }
      }
    }
    out += src[i];
  }
  return { text: out, count, found };
}

// Lines that still hold characters typical of damage after a repair (bytes were lost, so they need a hand edit).
function leftovers(text) {
  const bad = /[\u0080-\u009F\uFFFD]|\u00E2[\u0160\u0161\u20AC\u0153]|\u00F0\u0178|\u00C3[\u0080-\u00BF\u2018-\u201E]/;
  return text.split('\n').map((l, i) => ({ line: i + 1, text: l.trim() })).filter((x) => bad.test(x.text));
}

module.exports = { repair, leftovers };

if (require.main === module) {
  const write = process.argv.includes('--write');
  for (const file of process.argv.slice(2).filter((a) => a !== '--write')) {
    const r = repair(fs.readFileSync(file, 'utf8'));
    if (write && r.count) fs.writeFileSync(file, r.text, 'utf8');
    const kinds = [...r.found].map(([ch, n]) => 'U+' + ch.codePointAt(0).toString(16).toUpperCase() + ' x' + n).join(', ');
    console.log(file + ': ' + r.count + (write ? ' repaired' : ' would be repaired') + (kinds ? ' (' + kinds + ')' : ''));
    for (const x of leftovers(r.text)) console.log('  left, line ' + x.line + ': ' + JSON.stringify(x.text.slice(0, 120)));
  }
}

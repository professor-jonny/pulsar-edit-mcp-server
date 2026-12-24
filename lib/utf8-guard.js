'use strict';
// TODO R2h: Pulsar's buffer decodes a file that is not valid UTF-8 lossily (each bad byte becomes U+FFFD),
// so saving after any edit destroys those bytes. The edit tools check the bytes on disk first.

const fs = require('fs');

// Tools that write one file (args.filePath). replace-across-files checks each file itself.
const WRITE_TOOLS = new Set(['write-file', 'insert', 'delete', 'replace', 'replace-function-body', 'replace-all',
  'sed', 'apply-patch', 'insert-function-doc', 'add-comment',
  'normalize-line-endings']);

// Offset of the first byte that is not valid UTF-8, or -1.
function firstInvalidUtf8(buf) {
  let i = 0;
  while (i < buf.length) {
    const b = buf[i];
    if (b < 0x80) { i++; continue; }
    let need, lo = 0x80, hi = 0xBF;
    if (b >= 0xC2 && b <= 0xDF) need = 1;
    else if (b >= 0xE0 && b <= 0xEF) { need = 2; if (b === 0xE0) lo = 0xA0; if (b === 0xED) hi = 0x9F; }
    else if (b >= 0xF0 && b <= 0xF4) { need = 3; if (b === 0xF0) lo = 0x90; if (b === 0xF4) hi = 0x8F; }
    else return i;
    for (let k = 1; k <= need; k++) {
      const c = buf[i + k];
      if (c === undefined || c < (k === 1 ? lo : 0x80) || c > (k === 1 ? hi : 0xBF)) return i;
    }
    i += need + 1;
  }
  return -1;
}

// Refusal text for a file an edit would damage, else null. A buffer the user opened in another
// encoding is decoded and saved with that encoding, so it is left alone.
function checkFile(filePath, buffer) {
  const encoding = buffer && buffer.getEncoding ? buffer.getEncoding() : 'utf8';
  if (encoding && encoding !== 'utf8') return null;
  let bytes;
  try { bytes = fs.readFileSync(filePath); } catch (_) { return null; } // missing or unreadable: the tool reports that
  const at = firstInvalidUtf8(bytes);
  if (at === -1) return null;
  let line = 1;
  for (let i = 0; i < at; i++) if (bytes[i] === 0x0A) line++;
  const hex = '0x' + bytes[at].toString(16).toUpperCase().padStart(2, '0');
  return `Not edited: ${filePath} is not valid UTF-8 (byte ${hex} at offset ${at}, line ${line}). `
    + 'Saving would replace every such byte with U+FFFD. Either change the encoding in Pulsar '
    + '(the encoding shown in the status bar) and retry, or pass allowInvalidUtf8:true to accept that loss.';
}

module.exports = { WRITE_TOOLS, firstInvalidUtf8, checkFile };

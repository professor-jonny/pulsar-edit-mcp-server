'use strict';
// lib/line-endings.js (XW3, 2026-12-24): rewrite every line ending of a text to LF or CRLF. Pure.

// -> { binary: true } for text holding a NUL, else
//    { text, changed, before: { lf, crlf, cr } }   changed = endings that differ from the target
function planLineEndings(source, to) {
  const s = String(source);
  if (s.includes('\0')) return { binary: true };
  const target = to === 'crlf' ? '\r\n' : '\n';
  const before = { lf: 0, crlf: 0, cr: 0 };
  let changed = 0;
  const text = s.replace(/\r\n|\n|\r/g, (end) => {
    before[end === '\r\n' ? 'crlf' : end === '\n' ? 'lf' : 'cr']++;
    if (end !== target) changed++;
    return target;
  });
  return { text, changed, before };
}

module.exports = { planLineEndings };

'use strict';
// ---------------------------------------------------------------------------
// scan-reader.js - reads the files of a project search quickly (2027-01-01).
// The general reader (readTextFromFile) looks at the disk three times more for every file and decodes everything as
// UTF-8, ROMs and DLLs too: 8 seconds for 9,236 files. Here the paths come straight from the walk, and for a literal
// query the bytes show which files cannot match; those are not decoded. The results are the same.
// Tests: test/grep-project-speed.test.js.
// ---------------------------------------------------------------------------
const fs = require('fs');

// eslint-disable-next-line no-control-regex
const ASCII = /^[\x00-\x7f]+$/;
const REGEX_CHARS = /[.*+?^${}()|[\]\\]/g;

// search: the arguments of the search. isOpen(filePath): Pulsar has a buffer of it, so readOpen (the general reader)
// must give its text. Returns read(filePath) -> { text } or { noMatch: true }.
function makeScanReader(search, { isOpen = () => false, readOpen } = {}) {
  const { query, regex = false, caseSensitive = true, wordRegexp = false, invertMatch = false } = search;
  const literal = !regex && !invertMatch && typeof query === 'string' && query.length > 0;
  const ascii = literal && ASCII.test(query);
  const needle = literal && caseSensitive ? Buffer.from(query, 'utf8') : null;
  // U+FFFD stands for any damaged byte after decoding, and half a surrogate pair has no bytes
  const byBytes = needle && !query.includes('\uFFFD') && needle.toString('utf8') === query;
  const folded = ascii && !caseSensitive ? new RegExp(query.replace(REGEX_CHARS, '\\$&'), 'i') : null;

  return async function read(filePath) {
    if (isOpen(filePath)) return readOpen(filePath);
    const bytes = await fs.promises.readFile(filePath);
    if (byBytes && !bytes.includes(needle)) return { noMatch: true };
    const plain = folded ? bytes.toString('latin1') : null;
    if (folded && !folded.test(plain)) return { noMatch: true };
    // A binary file is only named or counted. One byte per character is much faster and gives the same answer for an
    // ASCII query, but not for whole words, where the characters beside the match count.
    if (ascii && !wordRegexp && bytes.includes(0)) return { text: plain === null ? bytes.toString('latin1') : plain };
    const text = bytes.toString('utf8');
    return { text: text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text };
  };
}

module.exports = { makeScanReader };

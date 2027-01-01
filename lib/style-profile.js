'use strict';
// ---------------------------------------------------------------------------
// style-profile.js - does the kernel style check after an edit make sense for this C file? (XW6, 2026-12-26)
// The kernel indents with tabs. When the C files of a folder are clearly indented with spaces, every edit there was
// reported as wrong, which is noise and spoils the counts. The text that the edit wrote is not evidence, so spaces
// written into a project with tabs are still reported. checkpatch and verify-file do not use this.
// Tests: test/style-profile.test.js.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');

const C_FILE = /\.(c|h)$/i;
const MAX_FILES = 20;
const MAX_BYTES = 128 * 1024;
const MIN_LINES = 20;        // fewer lines with spaces than this prove nothing
const KEEP_MS = 60 * 1000;
const folders = new Map();   // folder -> { at, files: Map(name -> counts) }

function countIndent(lines) {
  let tabs = 0, spaces = 0;
  for (const line of lines) {
    if (line[0] === '\t') tabs++;
    else if (/^ {2,}[^\s*]/.test(line)) spaces++; // not the ' * ' of a block comment
  }
  return { tabs, spaces };
}

function folderCounts(dir) {
  const known = folders.get(dir);
  if (known && Date.now() - known.at < KEEP_MS) return known.files;
  const files = new Map();
  try {
    for (const name of fs.readdirSync(dir).filter((n) => C_FILE.test(n)).slice(0, MAX_FILES)) {
      try {
        const full = path.join(dir, name);
        if (fs.statSync(full).size <= MAX_BYTES) files.set(name, countIndent(fs.readFileSync(full, 'utf8').split(/\r?\n/)));
      } catch (_) { /* unreadable: no evidence */ }
    }
  } catch (_) { /* no folder yet */ }
  folders.set(dir, { at: Date.now(), files });
  return files;
}

// written: the text of the edit. current: the whole file after the edit.
function indentsWithSpaces(filePath, written, current) {
  const mine = new Set(String(written).split(/\r?\n/));
  const total = countIndent(String(current).split(/\r?\n/).filter((line) => !mine.has(line)));
  const self = path.basename(filePath);
  for (const [name, counts] of folderCounts(path.dirname(filePath))) {
    if (name === self) continue;
    total.tabs += counts.tabs;
    total.spaces += counts.spaces;
  }
  return total.spaces >= MIN_LINES && total.spaces > total.tabs * 3;
}

module.exports = { indentsWithSpaces };

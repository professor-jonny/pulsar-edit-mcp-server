'use strict';
// H11 (2026-12-25): run-command and non-ASCII text. Windows PowerShell 5.1 prints in the console code page (850 on a
// Western Windows), which loses characters, so it is told to print UTF-8. When it writes files it uses ANSI or UTF-16
// and reads UTF-8 without a BOM as ANSI; changing those defaults would change what a command means, so the files a
// command wrote are checked instead. Plain Node, no Atom dependency.
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 2 * 1024 * 1024;
const UTF8_OUTPUT = 'try{[Console]::OutputEncoding=$OutputEncoding=[Text.UTF8Encoding]::new($false)}catch{}\n';
const FIX = 'PowerShell 5.1 damages non-ASCII text when it writes files. Compare the file with its version before the command, and edit with replace, sed or write-file instead.';

// `using` and `param` must stay the first statement of a script, so those run without the prefix.
function withUtf8Output(command, isWindows = process.platform === 'win32') {
  return isWindows && !/^\s*(#|using\s|param\b)/i.test(command) ? UTF8_OUTPUT + command : command;
}

// Does the command write text files itself? Not `2>&1`, `2>$null`, `=>` or `->`.
function writesFiles(command) {
  return /\b(Set-Content|Add-Content|Out-File|Tee-Object|Export-Csv|WriteAllText|WriteAllLines|AppendAllText)\b/i.test(command)
    || /(^|[^-=0-9&>])>{1,2}(?![&>=])/.test(command);
}

// What is wrong with the bytes of a text file, or null.
function damage(bytes) {
  if (bytes.length >= 2 && ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff))) return 'is UTF-16';
  if (bytes.includes(0)) return null; // binary
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch (_) { return 'is not valid UTF-8 (ANSI bytes)'; }
  // UTF-8 read as Windows-1252 and saved again: an em dash starts with \u00e2\u20ac, an accented letter with \u00c3
  if (/\u00e2\u20ac|\u00c3[\u0080-\u00bf]|\ufffd/.test(text)) return 'has garbled characters (UTF-8 read as ANSI)';
  if (text.charCodeAt(0) === 0xfeff) return 'starts with a UTF-8 BOM';
  return null;
}

// For the files a command changed: { files: ['a.txt is UTF-16', ...], fix } or undefined.
function encodingWarning(command, root, files) {
  if (!root || !files || !files.length || !writesFiles(command)) return undefined;
  const found = [];
  for (const file of files) {
    try {
      const full = path.join(root, file);
      if (fs.statSync(full).size > MAX_BYTES) continue;
      const problem = damage(fs.readFileSync(full));
      if (problem) found.push(file + ' ' + problem);
    } catch (_) { /* removed by the command */ }
  }
  return found.length ? { files: found, fix: FIX } : undefined;
}

module.exports = { withUtf8Output, writesFiles, damage, encodingWarning };

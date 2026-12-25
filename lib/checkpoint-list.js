'use strict';
// checkpoint-list.js (XW26, 2026-12-25) - the in-memory checkpoints: Map of name -> { text, filePath, savedAt }. Every
// run-command adds one per open file, named _run-command-<ms>:<path>, so a plain list was 65,000 characters after 6
// commands. A command is listed as one entry; its files are listed when its name is asked for.

const AUTOMATIC = /^(_run-command-\d+):/;
const NEWEST = 10;

const full = ([name, cp]) => ({ name, filePath: cp.filePath, savedAt: cp.savedAt, lineCount: cp.text.split(/\r?\n/).length });

// Every call hands over a new copy of the text; an unchanged file keeps the copy that is already stored.
const lastText = new Map(); // path -> text
function addAutomatic(store, command, filePath, text) {
  const known = lastText.get(filePath);
  if (known === text) text = known;
  else lastText.set(filePath, text);
  store.set(`${command}:${filePath}`, { text, filePath, savedAt: new Date().toISOString() });
}

// -> { named, automatic (newest first), olderAutomatic }
function summary(store) {
  const named = [];
  const commands = new Map();
  for (const entry of store) {
    const m = entry[0].match(AUTOMATIC);
    if (!m) { named.push(full(entry)); continue; }
    const c = commands.get(m[1]);
    if (c) c.files++;
    else commands.set(m[1], { name: m[1], savedAt: entry[1].savedAt, files: 1 });
  }
  const all = [...commands.values()].sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
  return {
    named,
    automatic: all.length ? all.slice(0, NEWEST) : undefined,
    olderAutomatic: all.length > NEWEST ? all.length - NEWEST : undefined,
  };
}

// The checkpoints of one command, or the one with this exact name.
function details(store, name) {
  return [...store].filter(([k]) => k === name || (k.match(AUTOMATIC) || [])[1] === name).map(full);
}

// For a refusal: the names worth telling.
function namesHint(store) {
  const { named, automatic } = summary(store);
  const names = named.slice(-NEWEST).map((c) => c.name).join(', ') || 'none';
  return names + (automatic ? '; list-checkpoints also shows the automatic ones' : '');
}

module.exports = { addAutomatic, summary, details, namesHint };

'use strict';
// S7: a new client connection reloads a few modules (mcp-registration and friends). The rest stay cached, so
// after an edit to one of those a reload would run new code against old. These helpers detect that.
const fs = require('fs');
const path = require('path');

// Content, not modification time: a save that changes nothing must not block, and a restored time is not exact.
function content(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (_) { return null; }
}

// name -> content of every .js file in dir.
function snapshot(dir) {
  const out = new Map();
  for (const name of fs.readdirSync(dir)) {
    if (name.endsWith('.js')) out.set(name, content(path.join(dir, name)));
  }
  return out;
}

// The files of the snapshot that have changed (or gone) and that a reload would NOT refresh.
// reloaded: modules the reload re-reads. ignored: files the server modules do not load.
function staleModules(dir, snap, reloaded, ignored = []) {
  const skip = new Set([...reloaded, ...ignored]);
  return [...snap.keys()].filter((name) => !skip.has(name) && content(path.join(dir, name)) !== snap.get(name)).sort();
}

module.exports = { snapshot, staleModules };

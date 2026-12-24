'use strict';
// XW4 (2026-12-24): which files of a project did a shell command change? The edit stats only see the edit tools,
// so run-command takes a snapshot (size and modification time) before the command and compares after it.
// Ignored files (.mcp-ignore, node_modules, .git) are not looked at. A tree too big for the limits gives no
// answer (null) instead of a wrong one. A change made by anything else while the command runs is counted too.
const fs = require('fs');
const path = require('path');
const { walkDir } = require('./buffer-helpers');

const MAX_FILES = 5000;
const BUDGET_MS = 2000;
const LIST_CAP = 10;

// The open project folder that holds dir (the longest match), or null.
function projectRootOf(dir, roots) {
  const inside = (root) => {
    const rel = path.relative(root, dir);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  };
  return (roots || []).filter(inside).sort((a, b) => b.length - a.length)[0] || null;
}

async function _signatures(root) {
  const opts = { deadline: Date.now() + BUDGET_MS, maxFiles: MAX_FILES };
  const files = await walkDir(root, [], opts);
  if (opts.hit) return null;
  const out = new Map();
  for (let i = 0; i < files.length; i += 100) {
    if (Date.now() > opts.deadline) return null;
    await Promise.all(files.slice(i, i + 100).map(async (file) => {
      try {
        const s = await fs.promises.stat(file);
        out.set(file, s.mtimeMs + ':' + s.size);
      } catch (_) { /* gone between the walk and the stat */ }
    }));
  }
  return out;
}

// skip: folders whose files are never counted (the server's own session folder, which it writes itself).
async function snapshot(root, skip = []) {
  if (!root) return null;
  try {
    const files = await _signatures(root);
    if (files) {
      for (const file of [...files.keys()]) {
        if (skip.some(dir => dir && !path.relative(dir, file).startsWith('..') && !path.isAbsolute(path.relative(dir, file)))) files.delete(file);
      }
    }
    return files && { root, files, skip };
  } catch (_) { return null; }
}

// { count, files: first LIST_CAP paths relative to the root } of changed, added and removed files; null if unknown.
async function changedSince(before) {
  if (!before) return null;
  const after = await snapshot(before.root, before.skip);
  if (!after) return null;
  const changed = [];
  for (const [file, sig] of after.files) if (before.files.get(file) !== sig) changed.push(file);
  for (const file of before.files.keys()) if (!after.files.has(file)) changed.push(file);
  return {
    count: changed.length,
    files: changed.slice(0, LIST_CAP).map(f => path.relative(before.root, f).replace(/\\/g, '/')),
  };
}

module.exports = { snapshot, changedSince, projectRootOf };

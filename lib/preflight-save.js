'use strict';
const path = require('path');
const { saveTab } = require('./tab-sync');
// ---------------------------------------------------------------------------
// preflight-save.js - the "save every modified buffer" step of run-command's pre-flight (R3p, 2026-11-09).
// Pure: it only needs objects with getPath(), isModified() and save(), so it is unit-tested without Pulsar
// (test/preflight-save.test.js). The handler in lib/mcp-registration.js only wires it in.
// ---------------------------------------------------------------------------

// Saves every modified editor, one by one, so the shell sees current content. A save that fails (a read-only file, a
// full disk) is recorded and the loop carries on: it used to be a bare loop, so ONE failing save threw out of the
// handler, the command never ran and the caller got a bare 'EACCES, open <path>' that did not name the buffer.
//   saved:    [filePath]                      buffers that really reached the disk
//   notSaved: [{ filePath, reason }]          buffers that are still modified; the command runs on their disk copy
// Never throws.
async function saveModifiedEditors(editors) {
  const saved = [];
  const notSaved = [];
  for (const ed of editors || []) {
    const { state, reason } = await saveTab(ed); // not over a file that is newer or gone
    if (state === 'saved') saved.push(ed.getPath());
    else if (state === 'notSaved') notSaved.push({ filePath: ed.getPath(), reason });
  }
  return { saved, notSaved };
}

// XW10 (2026-12-24): only the buffers of the project the command runs in are saved. The scope is the deepest project
// root that holds workDir, or workDir itself when no root does.
//   inScope:      [editor]    pass these to saveModifiedEditors
//   leftUnsaved:  [filePath]  modified buffers outside the scope; never save them and never reload over them
function isInside(dir, target) {
  const rel = path.relative(dir, target);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel));
}

function splitByProject(editors, workDir, roots) {
  const holding = (roots || []).filter((r) => isInside(r, workDir)).sort((x, y) => y.length - x.length);
  const scope = holding[0] || workDir;
  const inScope = [];
  const left = new Set();
  for (const ed of editors || []) {
    if (isInside(scope, ed.getPath())) inScope.push(ed);
    else if (ed.isModified()) left.add(ed.getPath());
  }
  return { inScope, leftUnsaved: [...left] };
}

// The warning lines for the pre-flight summary (plain ASCII), or [] when every save worked.
function notSavedWarningLines(notSaved) {
  if (!notSaved || notSaved.length === 0) return [];
  const lines = [
    '  WARNING: ' + notSaved.length + ' modified buffer(s) were NOT saved; the command runs on the disk copy of:',
  ];
  notSaved.forEach((f) => lines.push('    - ' + f.filePath + ' (' + f.reason + ')'));
  return lines;
}

module.exports = { saveModifiedEditors, notSavedWarningLines, splitByProject };

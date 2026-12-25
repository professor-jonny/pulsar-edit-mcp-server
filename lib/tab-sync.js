'use strict';
// ---------------------------------------------------------------------------
// tab-sync.js - keeps an open tab and its file in step (2026-12-26).
// saveTab: saves a modified tab, but never over a file that is newer than the tab or that is gone.
// refreshTab: brings a tab up to date with its file and leaves it unmodified. setTextViaDiff alone leaves the tab
// marked as unsaved: Pulsar then stops following the file, and the next save puts the old text over newer text.
// Tests: test/tab-sync.test.js.
// ---------------------------------------------------------------------------
const fs = require('fs');

const bufferOf = (ed) => (typeof ed.getBuffer === 'function' ? ed.getBuffer() : null);

async function refreshTab(ed, io = fs) {
  const buffer = bufferOf(ed);
  if (typeof buffer.reload !== 'function') { buffer.setTextViaDiff(io.readFileSync(ed.getPath(), 'utf8')); return; }
  await buffer.reload(); // keeps the undo history
  // Pulsar does not tell the tab title when the text was already the same
  if (typeof buffer.emitModifiedStatusChanged === 'function') buffer.emitModifiedStatusChanged(buffer.isModified());
}

// Is the file on disk not the text that this tab was last loaded from or saved to?
async function changedOnDisk(buffer, filePath) {
  if (!fs.existsSync(filePath)) return false; // a new file
  const native = buffer.buffer;
  if (native && typeof native.baseTextMatchesFile === 'function') {
    return !(await native.baseTextMatchesFile(filePath, buffer.getEncoding()));
  }
  return typeof buffer.isInConflict === 'function' && buffer.isInConflict();
}

function sameAsDisk(buffer, filePath) {
  try { return fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '') === buffer.getText(); } catch (_) { return false; }
}

// Returns { state: 'saved' | 'unchanged' | 'notSaved', reason? }. Never throws.
// recreate: write the file again when it is gone (restore-checkpoint).
async function saveTab(ed, { recreate = false } = {}) {
  try {
    const buffer = bufferOf(ed);
    const filePath = ed.getPath();
    const gone = !!buffer && !!filePath && typeof buffer.isDeleted === 'function' && buffer.isDeleted();
    if (!ed.isModified() && !(gone && recreate)) return { state: 'unchanged' };
    if (buffer && filePath) {
      if (gone && !recreate) return { state: 'notSaved', reason: 'the file is no longer on disk (deleted, moved or renamed); close the tab, or save it in Pulsar to bring the file back' };
      if (!gone && await changedOnDisk(buffer, filePath)) {
        if (!sameAsDisk(buffer, filePath)) return { state: 'notSaved', reason: 'the file was changed on disk after this tab last loaded or saved it; saving would overwrite the newer text. Compare them, then save the tab in Pulsar or close it without saving' };
        await refreshTab(ed);
        return { state: 'unchanged' };
      }
    }
    await ed.save();
    return { state: 'saved' };
  } catch (e) {
    return { state: 'notSaved', reason: e && e.message ? e.message : String(e) };
  }
}

// For undo, redo and restore-checkpoint: save, and the line to add to the reply ('' when the file is up to date).
async function saveNote(ed, options) {
  if (!ed.getPath()) return ''; // untitled: nothing to save to
  const { state, reason } = await saveTab(ed, options);
  return state === 'notSaved' ? `\nWARNING: NOT SAVED - the change is in the tab only: ${reason}.` : '';
}

module.exports = { refreshTab, saveTab, saveNote };

'use strict';
// TODO G8 Tier 2: call a registered MCP tool in process, with a mock editor. No HTTP, no Pulsar.
//
//   const h = require('./harness').createHarness();           // own temp project folder: h.root
//   const ed = h.openEditor(path.join(h.root, 'a.c'), 'text');
//   const result = await h.callTool('replace', { filePath: ed.getPath(), old_str, new_str }, ed);
//   h.close();                                                // removes the temp folder
//
// The tools are the real ones from lib/mcp-registration.js, reached through the same wrapped handler
// (and the same argument check) as `batch`. The editor and buffer are stand-ins: no grammar, so symbols
// come from the regex finder, and no linter. A tool that runs a command or writes files really does so.
// One harness per process: the lib modules keep state.
const fs = require('fs');
const os = require('os');
const path = require('path');
const shim = require('./atom-shim');

const EOL = /\r\n|\r|\n/;
const disposable = () => new shim.Disposable(() => {});

class MockBuffer {
  constructor(filePath, text) {
    this._path = filePath;
    this._text = text;
    this._saved = text; // the base text: what was last loaded or saved
    this._hadFile = fs.existsSync(filePath);
    this.buffer = { baseTextMatchesFile: async (p) => fs.existsSync(p) && fs.readFileSync(p, 'utf8') === this._saved };
    this._undo = [];
    this._redo = [];
    this._listeners = new Set();
  }
  getPath() { return this._path; }
  setPath(p) { this._path = p; }
  getText() { return this._text; }
  getLines() { return this._text.split(EOL); }
  getLineCount() { return this.getLines().length; }
  getLastRow() { return this.getLineCount() - 1; }
  lineForRow(row) { return this.getLines()[row]; }
  lineEndingForRow(row) { return (this._text.match(/\r\n|\r|\n/g) || [])[row] || ''; }
  getEncoding() { return 'utf8'; }
  getLanguageMode() { return {}; } // no tree-sitter tree: symbols come from the regex finder
  isModified() { return this._text !== this._saved; }
  isDestroyed() { return false; }
  isDeleted() { return this._hadFile && !fs.existsSync(this._path); }
  async reload() { // as TextBuffer: undo is kept and the buffer is not modified after it
    const text = fs.readFileSync(this._path, 'utf8');
    this._saved = text;
    this._change(text);
  }
  save() {
    fs.mkdirSync(path.dirname(this._path), { recursive: true });
    fs.writeFileSync(this._path, this._text, 'utf8');
    this._saved = this._text;
    this._hadFile = true;
    return Promise.resolve();
  }

  _offset(pos) {
    const [row, column] = Array.isArray(pos) ? pos : [pos.row, pos.column];
    const parts = this._text.split(/(\r\n|\r|\n)/); // line, ending, line, ending, ..., line
    if (row < 0) return 0;
    if (row * 2 >= parts.length) return this._text.length;
    const before = parts.slice(0, row * 2).join('').length;
    return before + Math.max(0, Math.min(column, parts[row * 2].length));
  }
  _range(range) {
    return Array.isArray(range) ? range : [range.start, range.end];
  }
  _change(text) {
    if (text === this._text) return;
    this._undo.push(this._text);
    this._redo = [];
    this._set(text);
  }
  _set(text) {
    this._text = text;
    for (const fn of [...this._listeners]) fn();
  }
  setText(text) { this._change(String(text)); }
  setTextViaDiff(text) { this.setText(text); }
  setTextInRange(range, text) {
    const [start, end] = this._range(range);
    const ending = this.lineEndingForRow(0);
    const insert = ending ? String(text).split(EOL).join(ending) : String(text); // as TextBuffer does
    this._change(this._text.slice(0, this._offset(start)) + insert + this._text.slice(this._offset(end)));
  }
  insert(position, text) { this.setTextInRange([position, position], text); }
  getTextInRange(range) {
    const [start, end] = this._range(range);
    return this._text.slice(this._offset(start), this._offset(end));
  }
  deleteRows(first, last) {
    const lastRow = this.getLastRow();
    if (last < lastRow) this.setTextInRange([[first, 0], [last + 1, 0]], '');
    else if (first > 0) this.setTextInRange([[first - 1, Infinity], [last, Infinity]], '');
    else this.setText('');
  }
  undo() {
    if (!this._undo.length) return false;
    this._redo.push(this._text);
    this._set(this._undo.pop());
    return true;
  }
  redo() {
    if (!this._redo.length) return false;
    this._undo.push(this._text);
    this._set(this._redo.pop());
    return true;
  }
  onDidChange(fn) {
    this._listeners.add(fn);
    return new shim.Disposable(() => this._listeners.delete(fn));
  }
  markRange() { return { destroy() {} }; }
}

class MockEditor {
  constructor(buffer) {
    this._buffer = buffer;
    this._selection = { start: { row: 0, column: 0 }, end: { row: 0, column: 0 } };
  }
  getBuffer() { return this._buffer; }
  getPath() { return this._buffer.getPath(); }
  getText() { return this._buffer.getText(); }
  getGrammar() { return { name: 'Null Grammar', scopeName: 'text.plain.null-grammar' }; }
  getCursorBufferPosition() { return this._selection.end; }
  setCursorBufferPosition(pos) {
    const [row, column] = Array.isArray(pos) ? pos : [pos.row, pos.column];
    this._selection = { start: { row, column }, end: { row, column } };
  }
  getSelectedBufferRange() { return this._selection; }
  setSelectedBufferRanges(ranges) {
    const [start, end] = this._buffer._range(ranges[0]);
    const point = (p) => (Array.isArray(p) ? { row: p[0], column: p[1] } : p);
    this._selection = { start: point(start), end: point(end) };
  }
  getSelectedText() { return this._buffer.getTextInRange(this._selection); }
  isModified() { return this._buffer.isModified(); }
  isDestroyed() { return false; }
  save() { return this._buffer.save(); }
  undo() { this._buffer.undo(); }
  redo() { this._buffer.redo(); }
  destroy() {}
  decorateMarker() { return { destroy() {} }; }
}

function createHarness({ groups = {} } = {}) {
  shim.install();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-harness-'));
  // Stands in for the installed package folder: stats, fault log and notes go to <it>/session, never the real one.
  const packageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-harness-pkg-'));
  const editors = [];
  const buffers = new Map();
  let active = null;

  const key = (p) => path.resolve(p);
  const bufferFor = (filePath) => {
    const p = key(filePath);
    if (!buffers.has(p)) buffers.set(p, new MockBuffer(p, fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''));
    return buffers.get(p);
  };
  const editorFor = (filePath) => {
    let ed = editors.find(e => key(e.getPath()) === key(filePath));
    if (!ed) editors.push(ed = new MockEditor(bufferFor(filePath)));
    return ed;
  };

  const previousAtom = global.atom;
  let loaded = false;
  global.atom = {
    workspace: {
      getTextEditors: () => editors.slice(),
      getActiveTextEditor: () => active,
      getPaneItems: () => editors.slice(),
      open: async (p) => (active = editorFor(p)),
      paneForItem: () => null,
    },
    project: {
      // Empty until the lib has loaded: lib/mcp-ignore.js would otherwise start a folder watcher it never closes.
      getPaths: () => (loaded ? [root] : []),
      getBuffers: () => [...buffers.values()],
      bufferForPath: async (p) => bufferFor(p),
      addPath: () => {},
      onDidChangePaths: disposable,
    },
    config: { get: () => undefined, set: () => {}, getSchema: () => undefined },
    notifications: { addError() {}, addInfo() {}, addSuccess() {}, addWarning() {} },
    packages: { getLoadedPackage: () => ({ path: packageDir }), getActivePackage: () => undefined },
    beep() {},
  };

  const registration = require('../lib/mcp-registration');
  const sessionDir = require('../lib/edit-stats').SESSION_DIR;
  if (sessionDir !== path.join(packageDir, 'session')) {
    throw new Error('harness: the lib was loaded before createHarness(), stats would go to ' + sessionDir);
  }
  // No counting and no fault log for harness calls. The temp folder above is still needed: the exit and
  // deactivate flushes write the stats file whether or not counting is paused.
  require('../lib/edit-stats').setStatsPaused(true);
  // edit-stats flushes once more on exit and was registered first, so its folder is removed after that.
  process.on('exit', () => fs.rmSync(packageDir, { recursive: true, force: true }));
  const { callOne } = require('../lib/batch');
  const server = {
    _registeredTools: {},
    registerTool(name, meta) { return (this._registeredTools[name] = meta); },
  };
  loaded = true;
  registration.mcpRegistration(server, null, null, groups);

  return {
    root,
    toolNames: () => Object.keys(server.__batchTools),

    // A tab for filePath. With `text` the file is written first, so buffer and disk agree.
    openEditor(filePath, text) {
      if (text !== undefined) {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, text, 'utf8');
      }
      return editorFor(filePath);
    },

    // Returns the tool's own result object. `mockEditor` is the active editor for this call.
    // `extra` is what the SDK passes beside the arguments, e.g. { signal } for a cancel.
    async callTool(name, args = {}, mockEditor = null, extra = undefined) {
      const previous = active;
      if (mockEditor) {
        if (!editors.includes(mockEditor)) editors.push(mockEditor);
        active = mockEditor;
      }
      try {
        // caller null: a direct call, so `batch` and `execute` themselves can be tested.
        return await callOne(server.__batchTools, name, args, null, extra);
      } finally {
        if (mockEditor) active = previous;
      }
    },

    close() {
      for (const b of buffers.values()) for (const fn of [...b._listeners]) fn(); // ends the highlight timers
      registration.deactivate();
      global.atom = previousAtom;
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

module.exports = { createHarness, MockBuffer, MockEditor };

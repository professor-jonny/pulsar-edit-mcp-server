'use strict';
// panel-text.js (G2 stage 1, 2026-12-25) - what the panels of this package show, as text, for the view-panel tool: a client
// can check a change of a panel itself. Only the panels in PANELS can be read, so not the settings page with the API key.
// Typed text and file editors are never included, and anything that looks like a key is blanked.

const DIALOGS = { 'edit-stats': 'pulsar-edit-mcp-server:show-edit-stats', 'fault-log': 'pulsar-edit-mcp-server:show-fault-log' };
// How a dialog that is already open is known (Edit Stats has no title).
const MARKS = { 'edit-stats': /\bedit ops\b/, 'fault-log': /Fault Log/ };
const DOCKED = { chat: 'atom://pulsar-edit-mcp-server/chat', 'command-output': 'atom://pulsar-edit-mcp-server/command-terminal' };
const PANELS = [...Object.keys(DIALOGS), ...Object.keys(DOCKED), 'dialog', 'notifications'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'SVG']);
const MAX = 4000;

const redact = (t) => t.replace(/\bsk-[\w-]{16,}/g, 'sk-\u2026').replace(/\b(Bearer\s+)[\w.~+/=-]{12,}/gi, '$1\u2026');

function field(e) {
  if (e.tagName === 'SELECT') { const o = e.options && e.options[e.selectedIndex]; return `<${o ? o.textContent.trim() : ''}>`; }
  if (e.type === 'checkbox' || e.type === 'radio') return e.checked ? '[x]' : '[ ]';
  return e.type === 'password' ? '(password field)' : `(field${e.placeholder ? ': ' + e.placeholder : ''})`;
}

// The visible text of an element: blocks as lines, a table row or a flex row as one line.
function panelText(root, styleOf) {
  const read = (e) => {
    if (SKIP.has(e.tagName.toUpperCase())) return '';
    if (e.tagName === 'ATOM-TEXT-EDITOR') return '(editor)';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName)) return field(e);
    const s = styleOf(e);
    const flexRow = /flex/.test(s.display) && !/column/.test(s.flexDirection);
    const asRow = flexRow || s.display === 'table-row';
    const cells = [];
    let run = '';
    for (const c of e.childNodes) {
      if (c.nodeType === 3) { run += /^pre/.test(s.whiteSpace) ? c.textContent : c.textContent.replace(/\s+/g, ' '); continue; }
      if (c.nodeType !== 1) continue;
      const cs = styleOf(c);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (c.tagName === 'BR') { run += '\n'; continue; }
      const t = read(c);
      if (!asRow && !/column/.test(/flex/.test(s.display) ? s.flexDirection : '') && /^inline/.test(cs.display)) { run += t; continue; }
      cells.push(run, t);
      run = '';
    }
    cells.push(run);
    const parts = cells.map((x) => (/^pre/.test(s.whiteSpace) ? x : x.trim())).filter((x) => x.trim());
    const one = asRow && parts.every((p) => !p.includes('\n'));
    const out = parts.join(one ? '  ' : '\n');
    return e.tagName === 'BUTTON' ? `[${out}]` : out;
  };
  return read(root);
}

// Content that is drawn past the right edge of its box, two levels deep (a dialog wider than its frame).
function sticksOut(root) {
  const edge = root.getBoundingClientRect().right;
  const near = [...root.children].flatMap((c) => [c, ...c.children]);
  const most = Math.max(0, ...near.map((e) => e.getBoundingClientRect().right - edge));
  return most > 1 ? Math.round(most) : 0;
}

function page(text, { maxChars = MAX, offset = 0, find }) {
  let t = redact(text);
  if (find) {
    t = t.split('\n').filter((l) => l.toLowerCase().includes(find.toLowerCase())).join('\n');
    if (!t) return `(no line with "${find}")`;
  }
  let end = Math.min(t.length, offset + maxChars);
  if (end < t.length) { const nl = t.lastIndexOf('\n', end); if (nl > offset) end = nl + 1; }
  return t.slice(offset, end) + (end < t.length ? `\n(${t.length - end} more characters: offset:${end})` : '');
}

const refuse = (text) => ({ refused: true, text });

/**
 * viewPanel({ panel, find, maxChars, offset }, { atom, styleOf, wait }) -> { text, refused }
 * A dialog that is not open is opened, read and closed; one that the user has open stays. Docked panels are never opened.
 */
async function viewPanel(args, { atom, styleOf, wait }) {
  const { panel } = args;
  const dialogs = () => atom.workspace.getModalPanels().filter((p) => p.isVisible());
  const view = (x) => atom.views.getView(x);
  const docked = (name) => atom.workspace.getPaneItems().find((i) => i && typeof i.getURI === 'function' && i.getURI() === DOCKED[name]);
  const dialogOf = (name) => dialogs().find((p) => MARKS[name].test(view(p).textContent.slice(0, 300)));
  if (panel === undefined) {
    const state = (n) => (DIALOGS[n] ? (dialogOf(n) ? 'open' : 'closed (it is opened for a moment to read it)') : DOCKED[n] ? (docked(n) ? 'open' : 'not open') : n === 'dialog' ? (dialogs().length ? 'open' : 'none open') : 'the last 10');
    return { text: 'The panels that can be read:\n' + PANELS.map((n) => `${n}: ${state(n)}`).join('\n') };
  }
  if (!PANELS.includes(panel)) return refuse(`No panel "${panel}". One of: ${PANELS.join(', ')}.`);
  if (panel === 'notifications') {
    const list = atom.notifications.getNotifications().slice(-10).reverse();
    const line = (n) => `${n.getTimestamp().toISOString()} ${n.getType()}${n.isDismissed() ? '' : ' (showing)'}: ${n.getMessage()}` + (n.getDetail() ? '\n  ' + String(n.getDetail()).slice(0, 600).split('\n').join('\n  ') : '');
    return { text: page(list.map(line).join('\n') || '(none)', args) };
  }
  let root = null;
  let close = null;
  if (DOCKED[panel]) {
    const item = docked(panel);
    if (!item) return refuse(`The ${panel} panel is not open. The user can open it: Packages > MCP Server.`);
    root = view(item);
  } else {
    let p = panel === 'dialog' ? dialogs().pop() : dialogOf(panel);
    if (!p && panel === 'dialog') return refuse('No dialog is open.');
    if (!p) {
      if (dialogs().length) return refuse('Another dialog is open; it was left alone. Read it with panel:"dialog".');
      atom.commands.dispatch(atom.workspace.getElement(), DIALOGS[panel]);
      await wait(300);
      p = dialogs().pop(); // none was open before, so this is the one
      if (!p) return refuse(`The ${panel} dialog did not open.`);
      const button = [...view(p).querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Close').pop();
      close = () => (button ? button.click() : p.destroy()); // the button also stops the refresh
    }
    root = view(p);
  }
  try {
    const box = root.getBoundingClientRect();
    const out = sticksOut(root);
    const layout = box.width ? `(${Math.round(box.width)} x ${Math.round(box.height)} px${out ? `; PROBLEM: content is drawn ${out} px past the right edge` : ''})` : '(not visible now)';
    return { text: `${panel} ${layout}\n${page(panelText(root, styleOf), args)}` };
  } finally {
    if (close) close();
  }
}

module.exports = { PANELS, panelText, viewPanel, redact };

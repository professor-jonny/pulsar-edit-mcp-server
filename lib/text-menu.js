'use strict';
// U7 (2027-01-02): Cut, Copy, Paste and Select All in the right-click menu of the boxes of a panel. Pulsar shows its own
// menu there, and that has no Paste for a plain box, so only Ctrl+V worked.

const isBox = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && !el.disabled && !el.readOnly;

function paste(el) {
  let text = atom.clipboard.read();
  el.focus();
  if (!text) { // maybe a picture: the real paste, which the chat panel listens to
    try { atom.getCurrentWindow().webContents.paste(); } catch (e) { console.warn('pulsar-edit-mcp-server: paste:', e.message); }
    return;
  }
  if (el.tagName === 'INPUT') text = text.replace(/[\r\n]+$/, '').replace(/[\r\n]+/g, ' ');
  // insertText keeps Ctrl+Z working and tells the box that it changed
  if (document.execCommand('insertText', false, text)) return;
  el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

// root: the element of the panel; selector: its class. Returns a disposable.
function addTextMenu(root, selector) {
  const on = (fn) => (event) => {
    const el = [event.target, document.activeElement].find((e) => isBox(e) && root.contains(e));
    if (el) fn(el);
  };
  const commands = atom.commands.add(root, {
    'mcp-text:cut': on((el) => { el.focus(); document.execCommand('cut'); }),
    'mcp-text:copy': on((el) => { el.focus(); document.execCommand('copy'); }),
    'mcp-text:paste': on(paste),
    'mcp-text:select-all': on((el) => { el.focus(); el.select(); }),
  });
  const items = () => [
    { label: 'Cut', command: 'mcp-text:cut' },
    { label: 'Copy', command: 'mcp-text:copy' },
    { label: 'Paste', command: 'mcp-text:paste' },
    { label: 'Select All', command: 'mcp-text:select-all' },
  ];
  const menu = atom.contextMenu.add({ [selector + ' input']: items(), [selector + ' textarea']: items() });
  return { dispose() { commands.dispose(); menu.dispose(); } };
}

module.exports = { addTextMenu };

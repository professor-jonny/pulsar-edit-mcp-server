'use strict';
// U7 (2027-01-02): the boxes of the panels have a right-click menu with Paste. Run: node test/text-menu.test.js
let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}

const commands = {}, menus = {}, gone = [];
let clipboard = '', insertWorks = true, nativePastes = 0;
const did = [];
const box = (tagName, value, extra) => ({ tagName, value, selectionStart: value.length, selectionEnd: value.length, events: [], focus() { global.document.activeElement = this; }, select() { this.selected = true; },
  dispatchEvent(e) { this.events.push(e.type); },
  setRangeText(t, a, b) { this.value = this.value.slice(0, a) + t + this.value.slice(b); }, ...extra });
global.Event = class { constructor(type) { this.type = type; } };
global.document = {
  activeElement: null,
  execCommand(name, ui, text) {
    did.push(name);
    if (name !== 'insertText') return true;
    if (!insertWorks) return false;
    const el = this.activeElement;
    el.value = el.value.slice(0, el.selectionStart) + text + el.value.slice(el.selectionEnd);
    return true;
  },
};
global.atom = {
  clipboard: { read: () => clipboard },
  getCurrentWindow: () => ({ webContents: { paste: () => { nativePastes++; } } }),
  commands: { add: (root, map) => { Object.assign(commands, map); return { dispose: () => gone.push('commands') }; } },
  contextMenu: { add: (map) => { Object.assign(menus, map); return { dispose: () => gone.push('menu') }; } },
};
const { addTextMenu } = require('../lib/text-menu');
const inside = new Set();
const root = { contains: (el) => inside.has(el) };
const menu = addTextMenu(root, '.chat-panel');
const run = (name, target) => commands['mcp-text:' + name]({ target });

const labels = (menus['.chat-panel input'] || []).map((i) => i.label);
ok('1 every input and the message box have Cut, Copy, Paste and Select All', labels.join() === 'Cut,Copy,Paste,Select All' && menus['.chat-panel textarea'] && menus['.chat-panel textarea'].length === 4, labels.join());
ok('2 each item has a command', [...menus['.chat-panel input'], ...menus['.chat-panel textarea']].every((i) => typeof commands[i.command] === 'function'));

const url = box('INPUT', 'http://old', { selectionStart: 0 });
inside.add(url);
clipboard = 'http://127.0.0.1:8123/mcp\r\n';
run('paste', url);
ok('3 Paste replaces the selection, without the line end that was copied too', url.value === 'http://127.0.0.1:8123/mcp', JSON.stringify(url.value));
const area = box('TEXTAREA', 'a');
inside.add(area);
clipboard = 'one\ntwo\n';
run('paste', area);
ok('4 the message box keeps the lines', area.value === 'aone\ntwo\n', JSON.stringify(area.value));
insertWorks = false;
const model = box('INPUT', 'qw');
inside.add(model);
clipboard = 'en';
run('paste', model);
ok('5 also where the browser command does not work, and the box hears of it', model.value === 'qwen' && model.events.includes('input'), model.value + model.events);
insertWorks = true;
clipboard = '';
run('paste', area);
ok('6 a picture in the clipboard goes through the real paste', nativePastes === 1 && area.value === 'aone\ntwo\n');
const off = box('INPUT', 'x', { disabled: true });
inside.add(off);
clipboard = 'y';
global.document.activeElement = null;
run('paste', off);
ok('7 a box that is switched off stays as it is', off.value === 'x');
const stranger = box('INPUT', 'x');
global.document.activeElement = stranger;
run('paste', {});
ok('8 a box of another panel is not touched', stranger.value === 'x');
did.length = 0;
run('cut', url); run('copy', url); run('select-all', url);
ok('9 Cut, Copy and Select All', did.join() === 'cut,copy' && url.selected === true, did.join());
menu.dispose();
ok('10 it goes away with the panel', gone.sort().join() === 'commands,menu');

const fs = require('fs'), path = require('path');
const lib = (f) => fs.readFileSync(path.join(__dirname, '..', 'lib', f), 'utf8');
ok('11 both panels use it', /addTextMenu\(this\.element, '\.chat-panel'\)/.test(lib('chat-panel.js')) && /addTextMenu\(this\.element, '\.command-terminal-panel'\)/.test(lib('command-terminal-panel.js')));
ok('12 and a change of it waits for a restart', require('../lib/reload-guard').WINDOW.includes('text-menu.js'));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

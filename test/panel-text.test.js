'use strict';
// G2 stage 1 (2026-12-25): view-panel reads what this package's panels show. Built on a fake page.
// Run from the package root:   node test/panel-text.test.js
let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}
const { panelText, viewPanel, redact, PANELS } = require('../lib/panel-text');

// -- a page small enough for the reader: elements with a display, a rectangle and children
const BLOCK = new Set(['DIV', 'UL', 'LI', 'TABLE', 'ATOM-PANEL']);
function el(tag, attrs = {}, ...children) {
  const e = { nodeType: 1, tagName: tag.toUpperCase(), childNodes: [], style: {}, clicks: 0, rect: [0, 0, 700, 400], type: '', value: '', placeholder: '', ...attrs };
  e.childNodes = children.map((c) => (typeof c === 'string' ? { nodeType: 3, textContent: c } : c));
  Object.defineProperty(e, 'children', { get: () => e.childNodes.filter((c) => c.nodeType === 1) });
  Object.defineProperty(e, 'textContent', { get: () => e.childNodes.map((c) => c.textContent).join('') });
  e.getBoundingClientRect = () => ({ left: e.rect[0], top: e.rect[1], right: e.rect[2], bottom: e.rect[3], width: e.rect[2] - e.rect[0], height: e.rect[3] - e.rect[1] });
  e.click = () => { e.clicks++; if (e.onclick) e.onclick(); };
  const all = () => e.children.flatMap((c) => [c, ...c.all()]);
  e.all = all;
  e.querySelectorAll = (t) => all().filter((c) => c.tagName === t.toUpperCase());
  return e;
}
const styleOf = (e) => ({ display: e.display || (BLOCK.has(e.tagName) ? 'block' : 'inline'), visibility: e.visibility || 'visible', flexDirection: e.dir || 'row', whiteSpace: e.ws || 'normal' });
const text = (e) => panelText(e, styleOf);
const row = (...c) => el('div', { display: 'flex' }, ...c);

(async () => {
  ok('1 blocks are lines, inline text runs on', text(el('div', {}, el('div', {}, 'a ', el('span', {}, 'b'), ' c'), el('div', {}, 'd'))) === 'a b c\nd', JSON.stringify(text(el('div', {}, el('div', {}, 'a ', el('span', {}, 'b'), ' c'), el('div', {}, 'd')))));
  ok('2 a row stays one line', text(row(el('div', {}, 'move-file'), el('div', {}, '0 hits'))) === 'move-file  0 hits');
  ok('3 a column does not', text(el('div', { display: 'flex', dir: 'column' }, el('span', {}, 'a'), el('span', {}, 'b'))) === 'a\nb');
  ok('4 hidden parts are left out', text(el('div', {}, el('div', { display: 'none' }, 'x'), el('div', { visibility: 'hidden' }, 'y'), el('div', {}, 'z'))) === 'z');
  const form = el('div', {}, el('button', {}, 'Close'), el('input', { type: 'password', value: 'secret1' }), el('input', { type: 'text', value: 'secret2', placeholder: 'Search' }), el('textarea', { value: 'secret3' }, 'secret4'), el('atom-text-editor', {}, 'secret5'), el('input', { type: 'checkbox', checked: true }));
  const t = text(form);
  ok('5 what was typed, and editors, are never shown', !/secret/.test(t) && /\[Close\]/.test(t) && /Search/.test(t) && /\[x\]/.test(t), t);
  ok('6 keys are blanked', !/abcdef/.test(redact('k sk-or-v1-abcdefabcdefabcdefabcdef x')) && /Bearer \S*\u2026/.test(redact('Authorization: Bearer abcdefabcdefabcdef')) && redact('sk-1 task-list ask-me') === 'sk-1 task-list ask-me', redact('k sk-or-v1-abcdefabcdefabcdefabcdef x'));
  ok('7 white-space:pre is kept', text(el('div', { ws: 'pre-wrap' }, 'a\n  b')) === 'a\n  b');

  // -- the tool
  const modals = [];
  const views = new Map();
  const commands = [];
  const openStats = () => {
    const close = el('button', {}, 'Close');
    const item = el('div', { rect: [0, 0, 760, 300] }, el('div', {}, '\u{1F4CA} Session'), el('div', {}, '3 edit ops: 3 hits (100%)'), row(el('div', {}, 'Other tools'), el('div', {}, '3 hits')), el('div', {}, 'line 3'), close);
    const panel = { isVisible: () => true, getItem: () => item, destroy: () => modals.splice(modals.indexOf(panel), 1) };
    close.onclick = () => modals.splice(modals.indexOf(panel), 1);
    views.set(panel, el('atom-panel', { rect: [0, 0, 700, 300] }, item));
    modals.push(panel);
    return close;
  };
  const chatItem = { getURI: () => 'atom://pulsar-edit-mcp-server/chat' };
  views.set(chatItem, el('div', {}, 'User: hello'));
  const items = [chatItem];
  const atom = {
    workspace: { getModalPanels: () => modals.slice(), getPaneItems: () => items, getElement: () => 'ws' },
    views: { getView: (x) => views.get(x) },
    commands: { dispatch: (where, c) => { commands.push(c); if (/show-edit-stats/.test(c)) openStats(); } },
    notifications: { getNotifications: () => [{ getType: () => 'success', getMessage: () => 'code reloaded', getDetail: () => 'a.js', getTimestamp: () => new Date(0), isDismissed: () => true }, { getType: () => 'error', getMessage: () => 'key sk-or-v1-abcdefabcdefabcdefabcdef', getDetail: () => undefined, getTimestamp: () => new Date(0), isDismissed: () => false }] },
  };
  const env = { atom, styleOf, wait: async () => {} };
  let r = await viewPanel({}, env);
  ok('8 without a name: what there is and what is open', PANELS.every((p) => r.text.includes(p)) && /chat: open/.test(r.text) && /command-output: not open/.test(r.text), r.text);
  r = await viewPanel({ panel: 'edit-stats' }, env);
  ok('9 a closed dialog is opened, read and closed again', /Other tools  3 hits/.test(r.text) && commands.join() === 'pulsar-edit-mcp-server:show-edit-stats' && modals.length === 0, r.text);
  ok('10 what sticks out is reported', /60 px/.test(r.text) && /right/.test(r.text), r.text);
  openStats();
  commands.length = 0;
  r = await viewPanel({ panel: 'edit-stats' }, env);
  ok('11 one that the user has open stays open', /Other tools/.test(r.text) && commands.length === 0 && modals.length === 1, r.text);
  r = await viewPanel({ panel: 'dialog' }, env);
  ok('12 the open dialog, whatever it is', /3 edit ops/.test(r.text));
  modals.length = 0;
  // the real dialog has no title, and its text may change: what the command opened is ours, and is closed
  const say = atom.commands.dispatch;
  atom.commands.dispatch = (where, c) => { say(where, c); views.get(modals[0]).children[0].childNodes.splice(0, 2); };
  r = await viewPanel({ panel: 'edit-stats' }, env);
  atom.commands.dispatch = say;
  ok('12b also when its text is not recognised', /Other tools/.test(r.text) && modals.length === 0, r.text);
  atom.commands.dispatch = (where, c) => { say(where, c); views.get(modals[0]).children[0].childNodes.pop(); };
  r = await viewPanel({ panel: 'edit-stats' }, env);
  atom.commands.dispatch = say;
  ok('12c without a Close button the dialog is destroyed', modals.length === 0, r.text);
  modals.length = 0;
  commands.length = 0;
  r = await viewPanel({ panel: 'dialog' }, env);
  ok('13 none open', r.refused && /no dialog/i.test(r.text), r.text);
  r = await viewPanel({ panel: 'chat' }, env);
  ok('14 a panel in a dock is read where it is, nothing is opened', /User: hello/.test(r.text) && commands.length === 0, r.text);
  r = await viewPanel({ panel: 'command-output' }, env);
  ok('15 not open: says so', r.refused && /not open/.test(r.text) && commands.length === 0, r.text);
  r = await viewPanel({ panel: 'notifications' }, env);
  ok('16 notifications, newest first, without keys', /error.*\n[\s\S]*success.*code reloaded/.test(r.text) && /a\.js/.test(r.text) && !/abcdef/.test(r.text), r.text);
  views.set(chatItem, el('div', {}, ...Array.from({ length: 300 }, (_, i) => el('div', {}, 'message number ' + i))));
  r = await viewPanel({ panel: 'chat', maxChars: 200 }, env);
  ok('17 cut, with the way to go on', r.text.length < 420 && /offset:\d+/.test(r.text) && /message number 0\n/.test(r.text), r.text);
  const next = Number(r.text.match(/offset:(\d+)/)[1]);
  r = await viewPanel({ panel: 'chat', maxChars: 200, offset: next }, env);
  ok('18 and it goes on there', !/message number 0\n/.test(r.text) && /message number 1\d\n/.test(r.text), r.text);
  r = await viewPanel({ panel: 'chat', find: 'NUMBER 250' }, env);
  ok('19 find: only lines with this text', /message number 250/.test(r.text) && !/message number 12\n/.test(r.text), r.text);
  r = await viewPanel({ panel: 'settings' }, env);
  ok('20 nothing else can be read', r.refused && !/hello/.test(r.text), r.text);

  // -- as a tool
  const h = require('./harness').createHarness();
  try {
    const t2 = await h.callTool('view-panel', {});
    ok('21 the tool answers outside Pulsar too', /only.*Pulsar|panels/i.test(t2.content[0].text), JSON.stringify(t2));
    const { TOOL_CATALOGUE } = require('../lib/tool-catalogue');
    ok('22 in the debugging group', (TOOL_CATALOGUE.find((x) => x.name === 'view-panel') || {}).group === 'debugging');
  } finally { h.close(); }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

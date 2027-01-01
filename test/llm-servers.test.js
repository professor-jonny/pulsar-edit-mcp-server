'use strict';
// U4: the list of LLM servers of the chat panel, with a key and a model per server (2026-12-24).
// Run from the package root:   node test/llm-servers.test.js
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}
const errorOf = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };

function makeEl(tag) {
  const on = {};
  let kids = [];
  return {
    tag, style: { setProperty(k, v) { this[k] = v; } }, setAttribute() {}, contains: () => false, remove() {}, value: '', textContent: '', disabled: false, className: '',
    classList: { add() {}, remove() {} },
    get children() { return kids; },
    set innerHTML(v) { kids = []; }, get innerHTML() { return ''; },
    appendChild(c) { kids.push(c); return c; },
    addEventListener(type, fn) { on[type] = fn; },
    fire(type) { return on[type]({ preventDefault() {} }); },
    querySelectorAll: () => [], scrollIntoView() {}, focus() {},
  };
}
const find = (el, id) => (el.id === id ? el : el.children.map((c) => find(c, id)).find(Boolean));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-llm-'));
  const config = { 'pulsar-edit-mcp-server.apiEndpointPrefix': 'https://api.example.com', 'pulsar-edit-mcp-server.apiKey': 'settings-key', 'pulsar-edit-mcp-server.lastSelectedModel': 'sm' };
  let confirmAnswer = 0;
  global.atom = { config: { get: (k) => config[k], set: (k, v) => { config[k] = v; } }, getConfigDirPath: () => dir, confirm: () => confirmAnswer };
  global.document = { createElement: makeEl };
  const s = require('../lib/llm-servers');
  const file = s.filePath();
  const onDisk = () => JSON.parse(fs.readFileSync(file, 'utf8'));

  try {
    // ---- the store
    ok('1 the file is in the Pulsar folder', path.dirname(file) === dir, file);
    let l = s.load();
    ok('2 without a file there is one server, from the settings', l.servers.length === 1 && l.selected === 'Settings' && l.servers[0].url === 'https://api.example.com' && l.servers[0].apiKey === 'settings-key' && l.servers[0].model === 'sm', JSON.stringify(l));
    ok('3 looking does not write the file', !fs.existsSync(file));
    s.save({ name: 'Local', url: 'http://localhost:8080/v1/', apiKey: 'k1' });
    l = s.load();
    ok('4 a server is added after the settings, its address cleaned', l.servers.map((x) => x.name).join() === 'Settings,Local' && l.servers[1].url === 'http://localhost:8080', JSON.stringify(l));
    ok('5 the settings key is not copied to the file', !/settings-key/.test(fs.readFileSync(file, 'utf8')));
    s.setModel('Local', 'm1');
    s.select('Local');
    s.save({ name: 'Local', url: 'http://localhost:9090', apiKey: 'k2' }, 'Local');
    l = s.load();
    ok('6 an edit keeps the model and the selection', l.selected === 'Local' && l.servers[1].model === 'm1' && l.servers[1].apiKey === 'k2' && l.servers[1].url === 'http://localhost:9090', JSON.stringify(l));
    s.save({ name: 'Renamed', url: 'http://localhost:9090', apiKey: 'k2' }, 'Local');
    l = s.load();
    ok('7 a rename keeps one entry, selected', l.selected === 'Renamed' && l.servers.map((x) => x.name).join() === 'Settings,Renamed', JSON.stringify(l));
    s.setModel('Settings', 'sm2');
    ok('8 the model of the settings server stays in the settings', config['pulsar-edit-mcp-server.lastSelectedModel'] === 'sm2');
    ok('9 bad input is refused', /name/i.test(errorOf(() => s.save({ name: ' ', url: 'http://x' }))) && /address/i.test(errorOf(() => s.save({ name: 'x', url: 'localhost' }))) && /already/i.test(errorOf(() => s.save({ name: 'Renamed', url: 'http://x' }))) && /already/i.test(errorOf(() => s.save({ name: 'Settings', url: 'http://x' }))));
    s.remove('Renamed');
    l = s.load();
    ok('10 removing the selected server goes back to the settings', l.selected === 'Settings' && l.servers.length === 1 && onDisk().servers.length === 0);
    fs.writeFileSync(file, '{ broken');
    ok('11 a damaged file is reported and never overwritten', /not valid/.test(errorOf(() => s.load())) && /not valid/.test(errorOf(() => s.save({ name: 'x', url: 'http://x' }))) && fs.readFileSync(file, 'utf8') === '{ broken');
    fs.unlinkSync(file);

    // ---- the picker
    const { createServerPicker } = require('../lib/server-picker');
    const changes = [], errors = [];
    const picker = createServerPicker({ onChange: (x) => changes.push(x.name), onError: (m) => errors.push(m) });
    const el = (id) => find(picker.element, id);
    ok('12 it starts on the settings server, which cannot be edited or removed', picker.current().name === 'Settings' && el('server-edit').disabled && el('server-remove').disabled);
    config['pulsar-edit-mcp-server.apiKey'] = 'new-key';
    ok('13 a changed setting is used at once', picker.current().apiKey === 'new-key');
    const fill = (name, url, key) => { el('server-name').value = name; el('server-url').value = url; el('server-key').value = key; };
    el('server-add').fire('click');
    fill('Two', 'http://localhost:1234', 'k');
    el('server-save').fire('click');
    ok('14 adding a server selects it', picker.current().name === 'Two' && changes.join() === 'Two' && s.load().selected === 'Two' && !el('server-remove').disabled, JSON.stringify([changes, errors]));
    el('server-edit').fire('click');
    ok('15 the edit form does not show the saved key', el('server-key').value === '' && el('server-url').value === 'http://localhost:1234');
    el('server-url').value = 'http://localhost:4321';
    el('server-save').fire('click');
    ok('16 an empty key field keeps the saved key', picker.current().apiKey === 'k' && picker.current().url === 'http://localhost:4321', JSON.stringify(picker.current()));
    el('server-add').fire('click');
    fill('Bad', 'nonsense', '');
    el('server-save').fire('click');
    ok('17 a mistake is reported and the form stays open', errors.length === 1 && el('server-form').style.display !== 'none' && picker.current().name === 'Two');
    el('server-cancel').fire('click');
    el('server-select').value = 'Settings';
    el('server-select').fire('change');
    ok('18 choosing another server is remembered', picker.current().name === 'Settings' && s.load().selected === 'Settings');
    el('server-select').value = 'Two';
    el('server-select').fire('change');
    confirmAnswer = 1;
    el('server-remove').fire('click');
    ok('19 remove asks first', s.load().servers.length === 2);
    confirmAnswer = 0;
    el('server-remove').fire('click');
    ok('20 remove, when confirmed', s.load().servers.length === 1 && picker.current().name === 'Settings');

    // ---- the requests go to the chosen server
    const seen = [];
    let modelList = [{ id: 'a' }];
    const srv = http.createServer((req, res) => {
      seen.push(req.url + ' ' + (req.headers.authorization || 'no key'));
      if (/models/.test(req.url)) return res.end(JSON.stringify({ data: modelList }));
      res.end('data: {"choices":[{"delta":{"content":"hi"}}]}\n\ndata: [DONE]\n\n');
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const chat = require('../lib/chat-functions');
    const url = 'http://127.0.0.1:' + srv.address().port;
    const models = await chat.fetchModels({ name: 'n', url, apiKey: 'abc' });
    await chat.handleSendMessage({ thinkingOnOff() {} }, makeEl('div'), { parse: (t) => t }, { sanitize: (t) => t }, 'x', 'a', null, [], { name: 'n', url, apiKey: '' });
    ok('21 models and messages use the address and key of the server; no key, no header', models.join() === 'a' && seen.join('|') === '/v1/models Bearer abc|/v1/chat/completions no key', seen.join('|'));

    // ---- the real panel, built on the fake page
    const nothing = { dispose() {} };
    Object.assign(global.atom, { project: { getPaths: () => [] }, commands: { add: () => nothing }, contextMenu: { add: () => nothing } });
    Object.assign(global.document, { addEventListener() {}, removeEventListener() {} });
    const until = async (cond) => { for (let i = 0; i < 100 && !cond(); i++) await new Promise((r) => setTimeout(r, 20)); };
    config['pulsar-edit-mcp-server.apiKey'] = '';
    require('dompurify').sanitize = (t) => t; // it exists only with a real window
    const ChatPanel = require('../lib/chat-panel');
    const p = new ChatPanel();
    const q = (sel) => find(p.element, sel.replace('#', ''));
    p.element.querySelector = q;
    p.thinkingOnOff = () => {};
    ok('23 the panel builds, and asks for a key when the settings have none', q('#model-combo-input').value === 'No API key set' && q('#model-combo-input').disabled === true);
    q('#server-add').fire('click');
    q('#server-name').value = 'Mine';
    q('#server-url').value = url;
    q('#server-save').fire('click');
    await until(() => q('#model-combo-input').value === 'a');
    ok('24 a new server loads its models and remembers the first one', q('#model-combo-input').value === 'a' && !q('#model-combo-input').disabled && s.load().servers[1].model === 'a', q('#model-combo-input').value);
    seen.length = 0;
    q('#chat-input').value = 'hello';
    q('#send-button').fire('click');
    ok('25 Cancel takes the place of Send while it runs', q('#send-button').style.display === 'none' && q('#cancel-button').style.display === '');
    await until(() => !p._busy);
    ok('26 the message went to that server, and Send is back', seen.join() === '/v1/chat/completions no key' && q('#send-button').style.display === '' && q('#cancel-button').style.display === 'none', seen.join());
    ok('28 nothing is said about tools when the server does not say', q('#model-tools-note').style.display === 'none');
    modelList = [{ id: 'a', supported_parameters: ['temperature'] }, { id: 'b', supported_parameters: ['tools'] }];
    q('#server-select').fire('change');
    await until(() => q('#model-tools-note').style.display === '');
    ok('29 a model that cannot use tools gets a note', q('#model-tools-note').style.display === '' && /cannot use tools/.test(q('#model-tools-note').textContent));
    q('#model-combo-input').value = '';
    q('#model-combo-input').fire('input');
    const items = q('#model-combo-list').children.map((c) => c.textContent);
    ok('30 and a mark in the list', items.length === 2 && /^a +\(no tools\)$/.test(items[0]) && items[1] === 'b', items.join('|'));
    q('#model-combo-list').children[1].fire('mousedown', { preventDefault() {} });
    ok('31 choosing another model takes the note away', q('#model-tools-note').style.display === 'none' && q('#model-combo-input').value === 'b');
    ok('32 the list closes when a model is chosen (it covered Send)', q('#model-combo-list').style.display === 'none', q('#model-combo-list').style.display);
    q('#model-combo-input').fire('click');
    ok('33 a click in the box opens it again', q('#model-combo-list').style.display === 'block');
    q('#model-combo-input').value = 'no tools';
    q('#model-combo-input').fire('input');
    ok('34 a search for no tools finds those models', q('#model-combo-list').children.map((c) => c.textContent).join('|') === items[0], q('#model-combo-list').children.length);
    q('#server-select').value = 'Settings';
    q('#server-select').fire('change');
    ok('27 back on the settings server', q('#model-combo-input').value === 'No API key set' && p._serverPicker.current().name === 'Settings');
    p.destroy();
    srv.closeAllConnections();
    srv.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const panel = fs.readFileSync(path.join(__dirname, '..', 'lib', 'chat-panel.js'), 'utf8');
  ok('22 the panel uses the picker and sends the chosen server along', /createServerPicker\(/.test(panel) && /pendingImages, server\)/.test(panel));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exitCode = 1; });

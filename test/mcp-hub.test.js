'use strict';
// U6 (2027-01-02): other MCP servers in the chat panel: the list, the connections, the permission question, the panel.
// The servers here are real ones (the SDK's) on a free port. Run from the package root:   node test/mcp-hub.test.js
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { SSEServerTransport } = require('@modelcontextprotocol/sdk/server/sse.js');
const { z } = require('zod');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const errorOf = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
const J = JSON.stringify;
const until = async (cond) => { for (let i = 0; i < 150 && !cond(); i++) await new Promise((r) => setTimeout(r, 20)); };

// ---- a small page
function makeEl(tag) {
  const on = {};
  let kids = [], text = '';
  const el = {
    tag, style: { setProperty(k, v) { this[k] = v; } }, setAttribute() {}, contains: () => false, value: '', disabled: false, checked: false, className: '',
    classList: { add() {}, remove() {} },
    get children() { return kids; },
    set innerHTML(v) { kids = []; }, get innerHTML() { return ''; },
    set textContent(v) { text = v; kids = []; }, get textContent() { return text + kids.map((k) => k.textContent).join(' '); },
    appendChild(c) { kids.push(c); c.parent = el; return c; },
    remove() { if (el.parent) el.parent.drop(el); },
    drop(c) { kids = kids.filter((k) => k !== c); },
    addEventListener(type, fn) { on[type] = fn; },
    fire(type) { return on[type]({ preventDefault() {} }); },
    querySelectorAll: () => [], scrollIntoView() {}, focus() {},
  };
  return el;
}
const all = (el) => [el, ...el.children.flatMap(all)];
const find = (el, id) => all(el).find((e) => e.id === id);
const button = (el, label) => all(el).find((e) => e.tag === 'button' && e.textContent === label);

// ---- a real MCP server
const calls = [], headers = [];
function makeServer() {
  const s = new McpServer({ name: 't', version: '1' });
  s.registerTool('echo', { description: 'Says it back', inputSchema: { text: z.string() } }, async ({ text }) => { calls.push('echo ' + text); return { content: [{ type: 'text', text: 'echo: ' + text }] }; });
  s.registerTool('replace', { description: 'Same name as a tool of Pulsar', inputSchema: {} }, async () => { calls.push('replace'); return { content: [{ type: 'text', text: 'theirs' }] }; });
  s.registerTool('fails', { inputSchema: {} }, async () => { throw new Error('inside the tool'); });
  s.registerTool('slow', { inputSchema: {} }, async () => { calls.push('slow'); await new Promise((r) => setTimeout(r, 3000)); return { content: [] }; });
  return s;
}
function startServer(port = 0) {
  const sessions = {};
  const srv = http.createServer(async (req, res) => {
    headers.push(req.headers);
    if (req.url === '/locked' && req.headers.authorization !== 'Bearer secret') { res.writeHead(401).end('{}'); return; }
    if (req.url === '/sse') { const t = new SSEServerTransport('/messages', res); sessions[t.sessionId] = t; await makeServer().connect(t); return; }
    if (req.url.startsWith('/messages')) { await sessions[new URL(req.url, 'http://x').searchParams.get('sessionId')].handlePostMessage(req, res); return; }
    if (req.url === '/old') { res.writeHead(405).end(); return; }
    // U9: addresses where something answers that is no MCP server
    const other = { '/missing': [404, 'text/html', '<!DOCTYPE html><pre>Cannot POST</pre>'], '/paid': [402, 'application/json', '{"error":"pay"}'], '/page': [200, 'text/html', '<!DOCTYPE html>hello'], '/json': [200, 'application/json', '{"ok":true}'], '/broken': [500, 'text/plain', 'it crashed'] }[req.url];
    if (other) { res.writeHead(other[0], { 'Content-Type': other[1] }).end(other[2]); return; }
    const id = req.headers['mcp-session-id'];
    let t = id && sessions[id];
    if (!t) {
      t = new StreamableHTTPServerTransport({ sessionIdGenerator: () => Math.random().toString(36).slice(2), onsessioninitialized: (sid) => { sessions[sid] = t; } });
      await makeServer().connect(t);
    }
    await t.handleRequest(req, res);
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r(srv)));
}
const stop = (srv) => new Promise((r) => { srv.close(r); srv.closeAllConnections(); });

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-hub-'));
  const config = { 'pulsar-edit-mcp-server.apiEndpointPrefix': 'http://x', 'pulsar-edit-mcp-server.apiKey': 'k', 'pulsar-edit-mcp-server.lastSelectedModel': 'm' };
  const nothing = { dispose() {} };
  global.atom = { config: { get: (k) => config[k], set: (k, v) => { config[k] = v; } }, getConfigDirPath: () => dir, confirm: () => 0, project: { getPaths: () => [] }, commands: { add: () => nothing }, contextMenu: { add: () => nothing } };
  global.document = { createElement: makeEl, addEventListener() {}, removeEventListener() {} };
  let srv = await startServer();
  const port = srv.address().port, base = 'http://127.0.0.1:' + port;
  let hub;
  try {
    // ---- the list
    const store = require('../lib/mcp-servers');
    ok('1 empty at first, and nothing is written', J(store.load()) === '[]' && !fs.existsSync(store.filePath()) && path.dirname(store.filePath()) === dir);
    store.save({ name: 'Ghidra', url: base + '/mcp/ ', apiKey: '' });
    let l = store.load();
    ok('2 a server is added, turned on, with nothing allowed', l.length === 1 && l[0].on === true && l[0].url === base + '/mcp/' && J(l[0].allow) === '[]', J(l));
    store.allow('Ghidra', 'echo'); store.allow('Ghidra', 'echo');
    ok('3 a permission is kept once', J(store.load()[0].allow) === '["echo"]');
    store.save({ name: 'Ghidra', url: base + '/mcp/', apiKey: 'n' }, 'Ghidra');
    ok('4 another key keeps the permissions', J(store.load()[0].allow) === '["echo"]' && store.load()[0].apiKey === 'n');
    store.save({ name: 'Ghidra', url: base + '/other', apiKey: '' }, 'Ghidra');
    ok('5 another address forgets them: it may be another program', J(store.load()[0].allow) === '[]');
    ok('6 bad input is refused', /name/i.test(errorOf(() => store.save({ name: ' ', url: base }))) && /http/.test(errorOf(() => store.save({ name: 'a', url: 'localhost' }))) && /already/.test(errorOf(() => store.save({ name: 'Ghidra', url: base }))) && /already/.test(errorOf(() => store.save({ name: 'ghidra', url: base }))));
    store.setOn('Ghidra', false);
    ok('7 on and off', store.load()[0].on === false);
    store.remove('Ghidra');
    ok('8 removed', store.load().length === 0);
    fs.writeFileSync(store.filePath(), '{ broken');
    ok('9 a damaged file is reported and not overwritten', /not valid/.test(errorOf(() => store.save({ name: 'x', url: base }))) && fs.readFileSync(store.filePath(), 'utf8') === '{ broken');
    fs.unlinkSync(store.filePath());

    // ---- the hub
    const { createHub } = require('../lib/mcp-hub');
    const notes = [], asked = [];
    let answer = 'once';
    hub = createHub({ ask: async (q) => { asked.push(q); return typeof answer === 'function' ? answer(q) : answer; }, onNote: (m) => notes.push(m) });
    const own = { calls: [], async listTools() { return { tools: [{ name: 'replace', description: 'ours', inputSchema: {} }] }; }, async callTool(c) { this.calls.push(c.name); return { content: [{ type: 'text', text: 'ours' }] }; } };
    ok('10 no client and no servers: no tools', (await hub.listTools()).tools.length === 0);
    hub.setOwn(own);
    const names = async () => (await hub.listTools()).tools.map((t) => t.name);
    ok('11 only our own', (await names()).join() === 'replace');
    store.save({ name: 'My Ghidra', url: base + '/mcp', apiKey: '' });
    let n = await names();
    ok('12 the tools of another server get its name in front', n.join() === 'replace,My_Ghidra__echo,My_Ghidra__replace,My_Ghidra__fails,My_Ghidra__slow', n.join());
    ok('13 with their description and parameters', (await hub.listTools()).tools[1].description.includes('Says it back') && !!(await hub.listTools()).tools[1].inputSchema.properties.text);
    ok('14 no Origin header: servers refuse the one of an editor', headers.length > 0 && headers.every((h) => !('origin' in h)));
    const text = (r) => r.content.map((c) => c.text).join();
    ok('15 our own tool goes to us, without a question', text(await hub.callTool({ name: 'replace', arguments: {} })) === 'ours' && asked.length === 0 && !calls.includes('replace'));
    let r = await hub.callTool({ name: 'My_Ghidra__echo', arguments: { text: 'hi' } });
    ok('16 theirs goes to them, after a question', text(r) === 'echo: hi' && asked.length === 1 && asked[0].server === 'My Ghidra' && asked[0].tool === 'echo' && asked[0].args.text === 'hi', J([text(r), asked]));
    await hub.callTool({ name: 'My_Ghidra__echo', arguments: { text: 'hi' } });
    ok('17 once means once', asked.length === 2);
    answer = 'no'; calls.length = 0;
    r = await hub.callTool({ name: 'My_Ghidra__echo', arguments: { text: 'never' } });
    ok('18 no means no, and the model is told', r.isError && /did not allow/.test(text(r)) && calls.length === 0, text(r));
    answer = 'always';
    await hub.callTool({ name: 'My_Ghidra__echo', arguments: { text: 'a' } });
    asked.length = 0;
    await hub.callTool({ name: 'My_Ghidra__echo', arguments: { text: 'b' } });
    ok('19 always is remembered, for that tool only', asked.length === 0 && J(store.load()[0].allow) === '["echo"]');
    answer = 'once';
    r = await hub.callTool({ name: 'My_Ghidra__fails', arguments: {} });
    ok('20 a failing tool is a result, not a crash', r.isError && /inside the tool/.test(text(r)), text(r));
    const c = new AbortController();
    calls.length = 0;
    const running = hub.callTool({ name: 'My_Ghidra__slow', arguments: {} }, undefined, { signal: c.signal }).then(() => 'finished', () => 'stopped');
    await until(() => calls.includes('slow'));
    c.abort();
    ok('21 Cancel stops a running call', await Promise.race([running, new Promise((res) => setTimeout(() => res('hangs'), 1500))]) === 'stopped');
    const c2 = new AbortController();
    answer = () => new Promise(() => {});
    const waiting = hub.callTool({ name: 'My_Ghidra__slow', arguments: {} }, undefined, { signal: c2.signal }).then(() => 'finished', () => 'stopped');
    setTimeout(() => c2.abort(), 50);
    ok('22 and an open question', await Promise.race([waiting, new Promise((res) => setTimeout(() => res('hangs'), 1500))]) === 'stopped');
    answer = 'once';
    ok('23 an unknown name is an error for the model', (await hub.callTool({ name: 'Other__x', arguments: {} })).isError === true || own.calls.pop() === 'Other__x');

    store.setOn('My Ghidra', false);
    ok('24 turned off: its tools are gone, and cannot be called', (await names()).join() === 'replace' && (calls.length = 0, (await hub.callTool({ name: 'My_Ghidra__echo', arguments: { text: 'x' } })).isError === true) && calls.length === 0);
    store.setOn('My Ghidra', true);
    await names();
    await stop(srv);
    notes.length = 0;
    await until(() => false || hub.status('My Ghidra') !== 'connected');
    r = await hub.callTool({ name: 'My_Ghidra__echo', arguments: { text: 'x' } });
    ok('25 a server that stopped: an error for the model, no crash', r.isError === true, J(r));
    n = await names();
    await names();
    ok('26 the chat goes on without it, and says so once', n.join() === 'replace' && notes.length === 1 && /My Ghidra/.test(notes[0]), J(notes));
    srv = await startServer(port);
    hub.retry('My Ghidra');
    ok('27 and it is back when the server is', (await names()).length === 5, J([await names(), notes]));

    store.save({ name: 'Locked', url: base + '/locked', apiKey: 'wrong' });
    notes.length = 0;
    await names();
    ok('28 a wrong key is named as the reason', notes.length === 1 && /key/i.test(notes[0]) && !/wrong/.test(notes[0]), J(notes));
    store.save({ name: 'Locked', url: base + '/locked', apiKey: 'secret' }, 'Locked');
    ok('29 the right key works at once', (await names()).includes('Locked__echo'));
    store.remove('Locked');
    store.save({ name: 'Old', url: base + '/sse', apiKey: '' });
    ok('30 the older kind of server (SSE)', (await names()).includes('Old__echo') && text(await hub.callTool({ name: 'Old__echo', arguments: { text: 'sse' } })) === 'echo: sse');
    store.remove('Old');
    store.save({ name: 'x'.repeat(70), url: base + '/mcp', apiKey: '' });
    n = await names();
    ok('31 names fit the limit of the models (64) and stay different', n.every((x) => x.length <= 64 && /^[\w-]+$/.test(x)) && new Set(n).size === n.length && n.length === 9, n.join());
    store.remove('x'.repeat(70));
    const noteFor = async (where) => {
      notes.length = 0;
      store.save({ name: where, url: base + '/' + where, apiKey: '' });
      await names();
      store.remove(where);
      return notes.join('|');
    };
    for (const [where, label] of [['missing', '31b a 404'], ['paid', '31c another refusal'], ['page', '31d a web page'], ['json', '31e other JSON']]) {
      const note = await noteFor(where);
      ok(label + ': says that no MCP server answers there, without the raw reply', /no MCP server answers at that address/.test(note) && /ends in \/mcp/.test(note) && !/DOCTYPE|[{<]/.test(note), note);
    }
    const broken = await noteFor('broken');
    ok('31f a server error keeps its own text', /it crashed|500/.test(broken) && !/no MCP server/.test(broken), broken);
    await hub.close();

    // ---- the real panel
    const replies = [];
    const llm = http.createServer((req, res) => {
      let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => {
        if (/models/.test(req.url)) return res.end(J({ data: [{ id: 'm' }] }));
        const q = JSON.parse(body); replies.push(q);
        const last = q.messages[q.messages.length - 1];
        const delta = last.role === 'tool' ? { content: 'done' } : { tool_calls: [{ index: 0, id: 'c1', function: { name: 'My_Ghidra__echo', arguments: '{"text":"<b>from the model</b>"}' } }] };
        res.end('data: ' + J({ choices: [{ delta }] }) + '\n\ndata: [DONE]\n\n');
      });
    });
    await new Promise((res) => llm.listen(0, '127.0.0.1', res));
    config['pulsar-edit-mcp-server.apiEndpointPrefix'] = 'http://127.0.0.1:' + llm.address().port;
    store.remove('My Ghidra');
    require('dompurify').sanitize = (t) => t;
    const ChatPanel = require('../lib/chat-panel');
    const p = new ChatPanel();
    const q = (sel) => find(p.element, sel.replace('#', ''));
    p.element.querySelector = (sel) => (sel.startsWith('#') ? q(sel) : null);
    p.setMcpClient(own);
    q('#mcp-add').fire('click');
    q('#mcp-name').value = 'My Ghidra'; q('#mcp-url').value = base + '/mcp'; q('#mcp-save').fire('click');
    await until(() => /4 tools/.test(q('#mcp-list').textContent));
    ok('32 a server is added in the panel, and its state shows', /My Ghidra/.test(q('#mcp-list').textContent) && /4 tools/.test(q('#mcp-list').textContent) && store.load().length === 1, q('#mcp-list').textContent);
    const send = (t) => { q('#chat-input').value = t; p.handleSend(); };
    calls.length = 0;
    send('go');
    await until(() => button(q('#chat-display'), 'Allow once'));
    const box = q('#chat-display').textContent;
    ok('33 the question names the server, the tool and what it gets, as plain text', /My Ghidra/.test(box) && /echo/.test(box) && box.includes('<b>from the model</b>') && calls.length === 0, box);
    ok('34 the model got our tools and theirs', replies[0].tools.map((t) => t.function.name).slice(0, 2).join() === 'replace,My_Ghidra__echo');
    button(q('#chat-display'), 'Always allow').fire('click');
    await until(() => !p._busy);
    ok('35 Always allow: it ran, and the buttons are gone', calls.join() === 'echo <b>from the model</b>' && !button(q('#chat-display'), 'Allow once') && J(store.load()[0].allow) === '["echo"]', calls.join());
    send('again');
    await until(() => !p._busy);
    ok('36 the next time it does not ask', calls.length === 2);
    button(q('#mcp-list'), 'Edit').fire('click');
    q('#mcp-ask-again').fire('click');
    ok('37 permissions can be taken back', J(store.load()[0].allow) === '[]');
    send('third');
    await until(() => button(q('#chat-display'), 'Allow once'));
    q('#cancel-button').fire('click');
    await until(() => !p._busy);
    ok('38 Cancel closes the question and nothing ran', calls.length === 2 && !button(q('#chat-display'), 'Allow once') && !p._busy);
    button(q('#mcp-list'), 'On').fire('click');
    ok('38b the button says Off, and so does the state', !!button(q('#mcp-list'), 'Off') && /off/.test(q('#mcp-list').textContent) && store.load()[0].on === false);
    replies.length = 0;
    send('without');
    await until(() => replies.length > 0);
    ok('39 turned off in the panel: the model does not get its tools', replies[0].tools.length === 1);
    await until(() => !p._busy);
    button(q('#mcp-list'), 'Off').fire('click');
    await until(() => /4 tools/.test(q('#mcp-list').textContent));
    ok('39b and on again', !!button(q('#mcp-list'), 'On') && /4 tools/.test(q('#mcp-list').textContent));
    button(q('#mcp-list'), 'Remove').fire('click');
    ok('40 removed in the panel', store.load().length === 0 && !/My Ghidra/.test(q('#mcp-list').textContent));
    // 2027-01-02: PJ put the address of an MCP server in the row of the LLM servers, and the model box then did nothing
    ok('42 both rows say what they are', /LLM server/.test(q('#server-picker').textContent) && /MCP servers/.test(q('#mcp-picker').textContent));
    const errors = () => q('#chat-display').textContent;
    q('#server-add').fire('click');
    q('#server-name').value = 'dice'; q('#server-url').value = base + '/mcp'; q('#server-save').fire('click');
    await until(() => /MCP servers/.test(errors()));
    ok('43 the address of an MCP server is refused there, and the message says where it goes', require('../lib/llm-servers').load().servers.length === 1 && /MCP servers/.test(errors()), errors());
    q('#server-url').value = base + '/nothing-here'; q('#server-save').fire('click');
    await until(() => /Could not load/.test(errors()));
    q('#model-combo-input').fire('focus');
    await until(() => q('#model-combo-list').style.display === 'block');
    ok('44 a server without models: the box says so instead of doing nothing', q('#model-combo-list').style.display === 'block' && /No models from dice/.test(q('#model-combo-list').textContent) && /Settings/.test(q('#model-combo-list').textContent), q('#model-combo-list').textContent);
    q('#model-combo-list').children[0].fire('mousedown');
    ok('45 and that line cannot be chosen as a model', q('#model-combo-input').value === '');
    q('#server-select').value = 'Settings'; q('#server-select').fire('change');
    await until(() => q('#model-combo-input').value === 'm');
    q('#model-combo-input').fire('click');
    await until(() => q('#model-combo-list').textContent.trim() === 'm');
    ok('46 back on a server with models it lists them', q('#model-combo-list').textContent.trim() === 'm', q('#model-combo-list').textContent);
    p.destroy();
    await stop(llm);
    ok('41 a change of these files waits for a restart', ['mcp-servers.js', 'mcp-hub.js', 'mcp-picker.js', 'node-fetch.js'].every((f) => require('../lib/reload-guard').WINDOW.includes(f)));
  } finally {
    if (hub) await hub.close().catch(() => {});
    await stop(srv);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

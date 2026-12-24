'use strict';
// Reload of the server code without a Pulsar restart (2026-12-25), on a copy of lib in a temp folder, with a real MCP
// client that stays connected. Run from the package root:   node test/reload-guard.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}

const PKG = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-reload-'));
const LIB = path.join(tmp, 'lib');
fs.cpSync(path.join(PKG, 'lib'), LIB, { recursive: true });
fs.copyFileSync(path.join(PKG, 'package.json'), path.join(tmp, 'package.json'));
fs.symlinkSync(path.join(PKG, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
require('./atom-shim').install();
// Statistics and logs go to the temp folder, never to the real package.
global.atom = {
  workspace: { getTextEditors: () => [], getActiveTextEditor: () => null, getPaneItems: () => [] },
  project: { getPaths: () => [], getBuffers: () => [], bufferForPath: async (p) => ({ getPath: () => p, getText: () => fs.readFileSync(p, 'utf8') }), onDidChangePaths: () => ({ dispose() {} }) },
  config: { get: () => undefined, set() {}, getSchema: () => undefined },
  notifications: { addError() {}, addInfo() {}, addSuccess() {}, addWarning() {} },
  packages: { getLoadedPackage: () => ({ path: tmp }), getActivePackage: () => undefined },
};
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { InMemoryTransport } = require('@modelcontextprotocol/sdk/inMemory.js');
const { ToolListChangedNotificationSchema } = require('@modelcontextprotocol/sdk/types.js');
const { snapshot, plan, swap, reloadCode } = require('../lib/reload-guard');

const file = (name) => path.join(LIB, name);
const read = (name) => fs.readFileSync(file(name), 'utf8');
const edit = (name, from, to) => { const s = read(name); if (!s.includes(from)) throw new Error('no anchor in ' + name); fs.writeFileSync(file(name), s.replace(from, () => to)); };

(async () => {
  // --- what counts as a change
  const m = (o) => new Map(Object.entries(o));
  let p = plan(m({ 'a.js': '1', 'edit-stats.js': '1', 'chat-panel.js': '1', 'same.js': '1', 'gone.js': '1' }), m({ 'a.js': '2', 'edit-stats.js': '2', 'chat-panel.js': '2', 'same.js': '1', 'new.js': '1' }));
  ok('1 server files, live data and panels are told apart', p.changed.join() === 'a.js,gone.js,new.js' && p.blocked.join() === 'edit-stats.js' && p.later.join() === 'chat-panel.js', JSON.stringify(p));

  // --- a server with a connected client
  let reg = swap(LIB).reg;
  let loaded = snapshot(LIB);
  let answer = true, asked = [];
  let duringPrompt = () => {};
  const servers = new Set();
  const attachWith = (r) => (s) => r.mcpRegistration(s, null, () => [], { debugging: true }, null, () => null, request);
  async function request() {
    const r = await reloadCode({ dir: LIB, loaded, servers, current: reg, attachWith, ask: async (q) => { asked.push(q); duringPrompt(); return answer; } });
    if (r.done) { const old = reg; reg = r.reg; loaded = r.loaded; old.deactivate(); }
    return r;
  }
  const server = new McpServer({ name: 's', version: '1' });
  attachWith(reg)(server);
  servers.add(server);
  const client = new Client({ name: 'c', version: '1' });
  let told = 0;
  client.setNotificationHandler(ToolListChangedNotificationSchema, () => { told++; });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const c = path.join(tmp, 'x.c');
  fs.writeFileSync(c, 'int a(void)\n{\n\treturn 1;\n}\n');
  const call = async (name, args = {}) => (await client.callTool({ name, arguments: args })).content.map((x) => x.text).join('\n');
  const struct = () => call('check-struct', { filePath: c });
  const count = async () => (await client.listTools()).tools.length;
  const tools = await count();

  let t = await call('reload-server');
  ok('2 nothing changed: says so and does not ask', /no server code changed/.test(t) && asked.length === 0, t);

  edit('mcp-registration.js', 'struct clean (braces', 'SECOND (braces');
  edit('struct-check.js', "'use strict';", "'use strict';\n// edited");
  answer = false;
  t = await call('reload-server');
  ok('3 Cancel: the old code stays', /pressed Cancel/.test(t) && /struct clean/.test(await struct()), t);
  ok('4 the prompt gets the changed files', asked[0].changed.join() === 'mcp-registration.js,struct-check.js', JSON.stringify(asked[0]));
  answer = null;
  t = await call('reload-server');
  ok('5 no answer: the old code stays', /nobody answered/.test(t) && /struct clean/.test(await struct()), t);

  answer = true;
  duringPrompt = () => edit('struct-check.js', '// edited', '// edited again');
  t = await call('reload-server');
  ok('6 a file changed while the prompt was open: refused', /while the prompt was open/.test(t) && /struct clean/.test(await struct()), t);
  duringPrompt = () => {};

  const stats = require(file('edit-stats.js'));
  reg.checkpoints.set('mine', { text: 'x', filePath: c });
  t = await call('reload-server');
  ok('7 Reload: the same client gets the new code', /Reloaded 2 changed/.test(t) && /SECOND/.test(await struct()), t);
  ok('8 with all its tools, told once', (await count()) === tools && told === 1, `${await count()} of ${tools}, told ${told}`);
  ok('9 statistics and checkpoints are kept', require(file('edit-stats.js')) === stats && reg.checkpoints.has('mine'));
  t = await call('reload-server');
  ok('10 a second time: nothing changed', /no server code changed/.test(t), t);
  t = await call('batch', { calls: [{ tool: 'reload-server' }, { tool: 'check-struct', args: { filePath: c } }], stopOnError: false });
  ok('11 not from a batch, and batch runs the new code', /cannot be run inside/.test(t) && /SECOND/.test(t), t);

  const good = read('mcp-registration.js');
  fs.writeFileSync(file('mcp-registration.js'), good.replace('SECOND', 'THIRD') + '\nthis is not javascript\n');
  t = await call('reload-server');
  ok('12 a syntax error: refused, the old code goes on', /does not load/.test(t) && /SECOND/.test(await struct()) && (await count()) === tools, t);
  fs.writeFileSync(file('mcp-registration.js'), good.replace('SECOND', 'THIRD').replace(/(function mcpRegistration\([^\n]*\{)/, "$1\n  if (server) throw new Error('broken on purpose');"));
  t = await call('reload-server');
  ok('13 code that cannot register its tools: the same', /does not register/.test(t) && /SECOND/.test(await struct()) && (await count()) === tools, t);
  fs.writeFileSync(file('mcp-registration.js'), good);
  edit('repo-map.js', "'use strict';", "'use strict';\nthis is not javascript");
  t = await call('reload-server');
  ok('14 a fault in a module that is only used later: refused too', /does not load/.test(t) && /SECOND/.test(await struct()), t);
  edit('repo-map.js', '\nthis is not javascript', '');

  edit('chat-panel.js', "'use strict';", "'use strict';\n// edited");
  const before = asked.length;
  t = await call('reload-server');
  ok('15 only a panel changed: needs a restart, does not ask', /chat-panel\.js/.test(t) && /restart/.test(t) && asked.length === before, t);
  edit('edit-stats.js', '// S6 (2026-12-25)', '// S6 (2026-12-25) edited');
  edit('mcp-registration.js', 'SECOND', 'FOURTH');
  t = await call('reload-server');
  ok('16 a file with live data changed: refused as a whole', /edit-stats\.js/.test(t) && /Restart Pulsar/.test(t) && /SECOND/.test(await struct()) && asked.length === before, t);

  // --- the package file
  const main = fs.readFileSync(path.join(PKG, 'lib', 'pulsar-edit-mcp-server.js'), 'utf8');
  const load = main.slice(main.indexOf('function loadMcpModules'), main.indexOf('// Emergency revert'));
  ok('17 a new connection uses the loaded code, whatever is on disk', /if \(mcpRegistration && !loadFromDisk\) return true;/.test(load), load.slice(0, 300));
  ok('18 Restart Server and Emergency Revert load from disk', /async restartServer\(\) \{[^]{0,200}loadFromDisk = true/.test(main));

  reg.deactivate();
  await client.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  try { fs.unlinkSync(path.join(tmp, 'node_modules')); } catch (_) { try { fs.rmdirSync(path.join(tmp, 'node_modules')); } catch (_e) {} }
  if (!fs.existsSync(path.join(tmp, 'node_modules'))) fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

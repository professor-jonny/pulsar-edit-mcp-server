'use strict';
// The package file end to end (2026-12-25): it starts its HTTP server, a client connects, and reload-server shows the
// prompt and brings in changed code. On a copy of the package in a temp folder, on a free port, with a small fake page.
// Run from the package root:   node test/reload-server.http.test.js
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}
const freePort = () => new Promise((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });

(async () => {
  const PKG = path.join(__dirname, '..');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-reload-http-'));
  fs.cpSync(path.join(PKG, 'lib'), path.join(tmp, 'lib'), { recursive: true });
  fs.copyFileSync(path.join(PKG, 'package.json'), path.join(tmp, 'package.json'));
  fs.symlinkSync(path.join(PKG, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
  const disk = path.join(tmp, 'session', 'session-stats.json');
  fs.mkdirSync(path.dirname(disk));
  fs.writeFileSync(disk, JSON.stringify({ check_struct: { hits: 1000 }, sessionCount: 7 }));
  const saved = () => JSON.parse(fs.readFileSync(disk, 'utf8'));
  require('./atom-shim').install();
  const port = await freePort();
  const notes = [], panels = [];
  const note = (kind) => (text, o) => { notes.push(`${kind}: ${text} ${(o && o.detail) || ''}`); };
  global.atom = {
    workspace: { getTextEditors: () => [], getActiveTextEditor: () => null, getPaneItems: () => [], addModalPanel: ({ item }) => { const p = { item, open: true, destroy() { p.open = false; } }; panels.push(p); return p; } },
    project: { getPaths: () => [], getBuffers: () => [], bufferForPath: async (p) => ({ getPath: () => p, getText: () => fs.readFileSync(p, 'utf8') }), onDidChangePaths: () => ({ dispose() {} }) },
    config: { get: (k) => (k === 'pulsar-edit-mcp-server.mcpServerPort' ? port : k === 'pulsar-edit-mcp-server.toolGroups' ? { debugging: true } : undefined), set() {}, getSchema: () => undefined },
    notifications: { addError: note('error'), addInfo: note('info'), addSuccess: note('success'), addWarning: note('warning') },
    packages: { getLoadedPackage: () => ({ path: tmp }), getActivePackage: () => undefined },
  };
  const element = () => ({ style: {}, children: [], on: {}, textContent: '', appendChild(c) { this.children.push(c); }, addEventListener(k, f) { this.on[k] = f; }, classList: { add() {}, remove() {} }, setAttribute() {} });
  global.document = { ...(global.document || {}), createElement: element };
  const texts = (p) => p.item.children.map((c) => c.textContent);
  const press = async (label) => {
    for (let i = 0; i < 200 && !(panels.length && panels[panels.length - 1].open); i++) await new Promise((r) => setTimeout(r, 25));
    const p = panels[panels.length - 1];
    p.item.children.find((c) => c.textContent === label).on.click();
    return p;
  };

  // Node's fetch reuses an idle connection that the restarting server has just closed; a browser would connect again.
  const plainFetch = global.fetch;
  global.fetch = (...a) => plainFetch(...a).catch((e) => { if (e.cause && e.cause.code === 'ECONNRESET') return plainFetch(...a); throw e; });
  const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const connect = async () => { const c = new Client({ name: 't', version: '1' }); await c.connect(new StreamableHTTPClientTransport(new URL(`http://localhost:${port}/mcp`))); return c; };
  const c1 = path.join(tmp, 'x.c');
  fs.writeFileSync(c1, 'int a(void)\n{\n\treturn 1;\n}\n');
  const struct = async (c) => (await c.callTool({ name: 'check-struct', arguments: { filePath: c1 } })).content[0].text;
  const reload = async (c) => (await c.callTool({ name: 'reload-server', arguments: {} })).content[0].text;
  const reg = path.join(tmp, 'lib', 'mcp-registration.js');
  const edit = (from, to) => { const s = fs.readFileSync(reg, 'utf8'); if (!s.includes(from)) throw new Error('no anchor'); fs.writeFileSync(reg, s.replace(from, to)); };

  const pkg = require(path.join(tmp, 'lib', 'pulsar-edit-mcp-server.js'));
  pkg.setStatusbar = () => {};
  await pkg.restartServer();
  const client = await connect();
  ok('1 the package starts and answers over HTTP', /struct clean/.test(await struct(client)), notes.join(' | '));

  edit('struct clean (braces', 'SECOND (braces');
  const other = await connect();
  ok('2 a new connection keeps the loaded code', /struct clean/.test(await struct(other)));

  let [t, p] = await Promise.all([reload(client), press('Cancel')]);
  ok('3 the prompt lists the file; Cancel changes nothing', texts(p).includes('lib/mcp-registration.js') && /pressed Cancel/.test(t) && !p.open && /struct clean/.test(await struct(client)), t + texts(p).join('|'));
  const waiting = reload(client);
  await new Promise((r) => setTimeout(r, 200));
  t = await reload(other);
  ok('4 a second request while the prompt is open is refused', /another reload is waiting/.test(t), t);
  await press('Reload');
  t = await waiting;
  ok('5 Reload: every connected client gets the new code', /Reloaded 1 changed/.test(t) && /SECOND/.test(await struct(client)) && /SECOND/.test(await struct(other)), t);
  ok('6 a later connection too', /SECOND/.test(await struct(await connect())));

  // another client is busy while the code is replaced: a command, a batch, and calls sent one after the other
  const text = (r) => r.content.map((x) => x.text).join('\n');
  const command = other.callTool({ name: 'run-command', arguments: { command: 'node -e "setTimeout(() => console.log(4711), 3000)"', cwd: tmp, showOutput: false } });
  const batch = other.callTool({ name: 'batch', arguments: { calls: [{ tool: 'run-command', args: { command: 'node -e "setTimeout(() => console.log(4712), 3000)"', cwd: tmp, showOutput: false } }, { tool: 'check-struct', args: { filePath: c1 } }] } });
  let sent = 0, good = 0, stop = false;
  const stream = (async () => { while (!stop) { sent++; if (/struct|SECOND|BUSY/.test(await struct(other))) good++; } })();
  await new Promise((r) => setTimeout(r, 1000));
  edit('SECOND (braces', 'BUSY (braces');
  [t] = await Promise.all([reload(client), press('Reload')]);
  const swappedAt = Date.now();
  const done = await command;
  ok('6a a command that was running finishes and answers its client', /Reloaded/.test(t) && /4711/.test(text(done)) && Date.now() > swappedAt, t + text(done));
  const steps = text(await batch);
  ok('6b a batch that was running does all its steps', /4712/.test(steps) && /braces balanced/.test(steps), steps);
  stop = true;
  await stream;
  ok('6c calls sent all the time: none is lost', sent > 20 && good === sent && /BUSY/.test(await struct(other)), `${good} of ${sent}`);
  edit('BUSY (braces', 'SECOND (braces');

  edit('SECOND (braces', 'THIRD (braces');
  await pkg.restartServer();
  ok('7 Restart Server from the menu loads what is on disk', /THIRD/.test(await struct(await connect())), notes.join(' | '));
  fs.appendFileSync(reg, '\nthis is not javascript\n');
  await pkg.restartServer();
  ok('8 with broken code it keeps the old code and says so', /THIRD/.test(await struct(await connect())) && notes.some((n) => /error: .*old code goes on/.test(n)), notes.join(' | '));
  const live = () => require(path.join(tmp, 'lib', 'edit-stats.js'));
  live().flushSync();
  ok('9 the saved statistics came through all of it, and grew', saved().check_struct.hits >= 1008 && saved().sessionCount === 7, JSON.stringify([saved().check_struct, saved().sessionCount]));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  try { fs.rmdirSync(path.join(tmp, 'node_modules')); } catch (_) { try { fs.unlinkSync(path.join(tmp, 'node_modules')); } catch (_e) {} }
  if (!fs.existsSync(path.join(tmp, 'node_modules'))) process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e) + (e && e.cause ? ' cause: ' + e.cause.stack : '')); process.exit(1); });

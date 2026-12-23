'use strict';
// TODO G8 tier 1 (2026-12-23): the live test runner, checked against a small real MCP server started here.
// Run from the package root:   node test/live-runner.test.js

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { z } = require('zod');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const { runScript } = require('./live/run');

  // one server and transport per session, so that several scripts can run one after another
  const sessions = new Map();
  const newSession = async () => {
    const server = new McpServer({ name: 'probe', version: '1' });
    server.registerTool('echo', { inputSchema: { msg: z.string() } }, async ({ msg }) => (
      { content: [{ type: 'text', text: msg }], matched: msg !== 'no', exitCode: 0 }));
    const t = new StreamableHTTPServerTransport({ sessionIdGenerator: () => crypto.randomUUID(), onsessioninitialized: (id) => sessions.set(id, t) });
    await server.connect(t);
    return t;
  };
  const web = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', async () => {
      const t = sessions.get(req.headers['mcp-session-id']) || await newSession();
      t.handleRequest(req, res, body ? JSON.parse(body) : undefined);
    });
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + web.address().port + '/mcp';

  const out = [];
  const res = await runScript({ steps: [
    { tool: 'echo', args: { msg: 'id: 42' }, expect: { matched: true, exitCode: 0, messageCount: 1, contains: ['id'] }, save: { id: 'id: (\\d+)' } },
    { tool: 'echo', args: { msg: 'got {{id}} in {{tmp}}' }, expect: { contains: 'got 42', notContains: '{{' } },
    { tool: 'echo', args: { msg: 'no' }, expect: { matched: true } },
    { tool: 'echo', args: { msg: 'x' }, expect: { contains: 'y' } },
    { tool: 'nothing', args: {} },
    { tool: 'echo', args: { msg: 'x' }, expect: { bogus: 1 } },
  ] }, { url, log: (s) => out.push(s) });
  const log = out.join('\n');

  ok('1 passing steps pass, including a saved value and {{tmp}}', /ok +1 /.test(log) && /ok +2 /.test(log), log);
  ok('2 a wrong matched value fails', /FAIL 3 .*matched/.test(log), log);
  ok('3 missing text fails', /FAIL 4 .*does not contain/.test(log), log);
  ok('4 an unknown tool fails', /FAIL 5 /.test(log), log);
  ok('5 an unknown expectation fails instead of passing silently', /FAIL 6 .*bogus/.test(log), log);
  ok('6 the totals are returned', res.passed === 2 && res.failed === 4, JSON.stringify(res));

  const smoke = JSON.parse(fs.readFileSync(path.join(__dirname, 'live', 'smoke.json'), 'utf8'));
  ok('7 the smoke script parses and has steps', Array.isArray(smoke.steps) && smoke.steps.length > 5 && smoke.steps.every(s => s.tool));

  // G8 tier 3 (2026-12-24): variables, on_fail and if
  const run3 = async (script, vars) => {
    const lines = [];
    const r = await runScript(script, { url, vars, log: (s) => lines.push(s) });
    return { r, log: lines.join('\n') };
  };
  const echo = (msg, more) => Object.assign({ tool: 'echo', args: { msg } }, more);

  let t = await run3({ vars: { file: 'a.c', where: '{{tmp}}/{{file}}' }, steps: [
    echo('{{where}}', { expect: { contains: '/b.c', notContains: '{{' } }),
  ] }, { file: 'b.c' });
  ok('8 script vars fill in, and a passed var overrides them', t.r.passed === 1 && t.r.failed === 0, t.log);

  t = await run3({ steps: [echo('{{file}}')] });
  ok('9 a variable with no value fails the step', t.r.failed === 1 && /no value for \{\{file\}\}/.test(t.log), t.log);

  t = await run3({ steps: [
    echo('no', { expect: { matched: true }, on_fail: [echo('cleanup', { expect: { contains: 'cleanup' } })] }),
    echo('yes', { expect: { matched: true }, on_fail: [echo('never')] }),
  ] });
  ok('10 on_fail runs only for a failed step', /ok +1\.1 /.test(t.log) && !/never|2\.1 /.test(t.log), t.log);
  ok('11 the failure still counts after on_fail', t.r.failed === 1 && t.r.passed === 2, JSON.stringify(t.r));

  t = await run3({ steps: [
    echo('no', { expect: { matched: true } }),
    echo('a', { if: 'passed' }),
    echo('b', { if: 'failed' }),
    echo('c', { if: 'passed' }),
    echo('d', { if: { var: 'mode', equals: 'full' } }),
    echo('e', { if: { var: 'mode', equals: 'quick' } }),
    echo('f', { if: 'sometimes' }),
  ] }, { mode: 'quick' });
  ok('12 if:passed / failed looks at the last step that ran', /skip 2 /.test(t.log) && /ok +3 /.test(t.log) && /ok +4 /.test(t.log), t.log);
  ok('13 if on a variable', /skip 5 /.test(t.log) && /ok +6 /.test(t.log), t.log);
  ok('14 an unknown condition fails instead of being skipped', /FAIL 7 .*sometimes/.test(t.log), t.log);
  ok('15 skipped steps are counted apart', t.r.skipped === 2 && t.r.passed === 3 && t.r.failed === 2, JSON.stringify(t.r));

  const { parseArgs, scriptPath } = require('./live/run');
  const a = parseArgs(['smoke', '3001', 'file=x=y.c']);
  ok('16 arguments: name, port and name=value', a.file === 'smoke' && a.port === '3001' && a.vars.file === 'x=y.c', JSON.stringify(a));
  ok('17 a bare name is a procedure in test/live', scriptPath('smoke') === path.join(__dirname, 'live', 'smoke.json') && scriptPath('other/x.json') === 'other/x.json', scriptPath('smoke'));

  for (const s of sessions.values()) await s.close();
  web.closeAllConnections();
  web.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0; // not process.exit: Node on Windows can abort while sockets are still closing
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// XW23 (2026-12-25): the edit tools no longer list the removed regex option, and still refuse it.
// Run from the package root:   node test/regex-unlisted.test.js
let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}

(async () => {
  // the removed regex option is not listed where unknown keys get through, and is still refused there, over the real SDK
  const { createHarness } = require('./harness');
  const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
  const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
  const { InMemoryTransport } = require('@modelcontextprotocol/sdk/inMemory.js');
  const h = createHarness();
  const server = new McpServer({ name: 's', version: '0' });
  require('../lib/mcp-registration').mcpRegistration(server, null, null, {});
  const client = new Client({ name: 'c', version: '0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const { tools } = await client.listTools();
  const file = require('path').join(h.root, 'a.txt');
  h.openEditor(file, 'one\n');
  const listed = (name) => 'regex' in tools.find((t) => t.name === name).inputSchema.properties;
  for (const [name, args] of [['replace', { old_str: 'one', new_str: 'x' }], ['insert', { new_str: 'x', endOfFile: true }], ['delete', { matchString: 'one' }], ['replace-function-body', { newBody: 'int a(void) { }' }], ['read', { startLine: 1, endLine: 1 }]]) {
    const r = await client.callTool({ name, arguments: { filePath: file, regex: true, ...args } });
    ok(name + ': regex is not listed, and refused', !listed(name) && /regex:true is no longer supported/.test(r.content[0].text), JSON.stringify([listed(name), r.content[0].text.slice(0, 200)]));
  }
  ok('replace-across-files drops unknown keys, so it still lists regex', listed('replace-across-files'));
  await client.close();
  h.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exitCode = 1; });

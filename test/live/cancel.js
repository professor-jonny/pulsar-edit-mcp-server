'use strict';
// Live check: a cancel from the client stops `execute` before its next call. Needs the running server.
//   node test/live/cancel.js [port]

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const marker = path.join(os.tmpdir(), `mcp-cancel-marker-${Date.now()}.txt`);
  const wait = 'node -e "setTimeout(() => {}, 4000)"';
  const write = `node -e "require('fs').writeFileSync('${marker.replace(/\\/g, '/')}', 'x')"`;
  const code = [wait, write].map((command) => `await call('run-command', ${JSON.stringify({ command, showOutput: false })});`).join('\n');

  const client = new Client({ name: 'mcp-cancel-check', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(`http://localhost:${process.argv[2] || 3000}/mcp`));
  await client.connect(transport);
  try {
    const stats = async () => (await client.callTool({ name: 'get-edit-stats', arguments: { tool: 'execute' } })).content.map((c) => c.text).join('\n');
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 1500);
    try {
      await client.callTool({ name: 'execute', arguments: { code } }, undefined, { signal: controller.signal });
    } catch (_) { /* expected: the client gave the request up */ }
    await sleep(8000);
    const ran = fs.existsSync(marker);
    console.log((ran ? 'FAIL' : 'ok  ') + ' the call after the cancel did not run');
    console.log(await stats());
    process.exitCode = ran ? 1 : 0;
  } finally {
    try { await transport.terminateSession(); } catch (_) {}
    await client.close();
  }
})().catch((e) => { console.error(e.message); process.exit(2); });

'use strict';
// Live check: a new client connection does NOT load code that changed on disk (that takes the reload-server prompt, the
// menu or a restart).   node test/live/reload-guard.js [port]
// It marks a tool description in lib/mcp-registration.js, connects, and puts the file back exactly (bytes and times).
const fs = require('fs');
const path = require('path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

const file = path.join(__dirname, '..', '..', 'lib', 'mcp-registration.js');
const MARK = 'RELOAD-PROBE ';
const ANCHOR = 'Run a shell command'; // the start of the run-command description

async function description() {
  const client = new Client({ name: 'mcp-reload-check', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(`http://localhost:${process.argv[2] || 3000}/mcp`));
  await client.connect(transport);
  try {
    return (await client.listTools()).tools.find((t) => t.name === 'run-command').description;
  } finally {
    try { await transport.terminateSession(); } catch (_) {}
    await client.close();
  }
}

(async () => {
  const bytes = fs.readFileSync(file);
  const { atime, mtime } = fs.statSync(file);
  if (bytes.toString('utf8').split(ANCHOR).length !== 2) throw new Error('the anchor text is not there exactly once');
  let seen;
  try {
    fs.writeFileSync(file, bytes.toString('utf8').replace(ANCHOR, MARK + ANCHOR));
    seen = await description();
  } finally {
    fs.writeFileSync(file, bytes);
    fs.utimesSync(file, atime, mtime);
  }
  const good = !seen.includes(MARK);
  console.log((good ? 'PASS' : 'FAIL') + ' a new connection keeps the loaded code');
  process.exitCode = good ? 0 : 1;
})().catch((e) => { console.log('FAIL ' + e.message); process.exitCode = 1; });

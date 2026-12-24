'use strict';
// Live check (S7): a new client connection reloads mcp-registration, except when a kept module has changed.
//   node test/live/reload-guard.js [port]
// It marks a tool description in mcp-registration.js and adds a line to naming-checker.js, then puts both back
// exactly (bytes and times). Pulsar shows one "restart to load code changes" warning; that is expected.

const fs = require('fs');
const path = require('path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

const lib = (name) => path.join(__dirname, '..', '..', 'lib', name);
const MARK = 'RELOAD-PROBE ';
const ANCHOR = 'Run a shell command; returns';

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

function keep(file) {
  const bytes = fs.readFileSync(file), stat = fs.statSync(file);
  return { bytes, restore: () => { fs.writeFileSync(file, bytes); fs.utimesSync(file, stat.atime, stat.mtime); } };
}

(async () => {
  const report = (label, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + label); if (!ok) process.exitCode = 1; };
  const reg = keep(lib('mcp-registration.js'));
  const other = keep(lib('naming-checker.js'));
  const text = reg.bytes.toString('utf8');
  if (!text.includes(ANCHOR)) throw new Error('anchor text not found');
  try {
    report('the run-command description has the XW8 note', (await description()).includes('$p.Handle'));
    fs.writeFileSync(lib('mcp-registration.js'), text.replace(ANCHOR, MARK + ANCHOR), 'utf8');
    report('control: with no other change, a new connection reloads', (await description()).startsWith(MARK));
    reg.restore();
    await description(); // load the unmarked module again
    fs.writeFileSync(lib('naming-checker.js'), Buffer.concat([other.bytes, Buffer.from('// reload probe\n')]));
    fs.writeFileSync(lib('mcp-registration.js'), text.replace(ANCHOR, MARK + ANCHOR), 'utf8');
    report('a kept module changed: a new connection does not reload', !(await description()).startsWith(MARK));
  } finally {
    reg.restore();
    other.restore();
  }
  report('both files are back as they were',
    fs.readFileSync(lib('mcp-registration.js')).equals(reg.bytes) && fs.readFileSync(lib('naming-checker.js')).equals(other.bytes));
})().catch((e) => { console.error(e.message); process.exit(2); });

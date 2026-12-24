'use strict';
// Live check (R3a): replace-function-body reports an unbalanced body and a position hint. Needs the running server.
//   node test/live/replace-function-body.js [port]
// Uses a file of its own in a new temp folder.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

(async () => {
  const report = (label, ok, text) => { console.log((ok ? 'ok   ' : 'FAIL ') + label); if (!ok) { console.log(text); process.exitCode = 1; } };
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-live-rfb-')), 'a.js');
  const filler = Array.from({ length: 120 }, (_, i) => `const v${i} = ${i};`).join('\n');
  fs.writeFileSync(file, `${filler}\nfunction one() {\n  return 1;\n}\n`, 'utf8');

  const client = new Client({ name: 'mcp-rfb-check', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(`http://localhost:${process.argv[2] || 3000}/mcp`));
  await client.connect(transport);
  try {
    const call = async (args) => (await client.callTool({ name: 'replace-function-body', arguments: { filePath: file, ...args } }))
      .content.map((c) => c.text).join('\n');
    let text = await call({ newBody: 'function one() {\n  return 2;\n}', afterLine: 100 });
    report('a position hint gets the drift hint', /Hint: afterLine is positional/.test(text), text);
    text = await call({ newBody: 'function one() {\n  if (x) {\n  return 3;\n}' });
    report('an unbalanced body is reported (file with no tab)', /brace/i.test(text), text);
  } finally {
    try { await transport.terminateSession(); } catch (_) {}
    await client.close();
  }
})().catch((e) => { console.error(e.message); process.exit(2); });

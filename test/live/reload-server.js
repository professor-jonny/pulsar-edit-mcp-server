'use strict';
// Calls reload-server on the running Pulsar, for a client whose own tool list does not show it yet. When server code has
// changed, Pulsar asks the user, who has 45 seconds to press Reload.   node test/live/reload-server.js [port]
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

(async () => {
  const client = new Client({ name: 'mcp-reload-call', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(`http://localhost:${process.argv[2] || 3000}/mcp`));
  await client.connect(transport);
  try {
    const r = await client.callTool({ name: 'reload-server', arguments: {} });
    console.log(r.content.map((c) => c.text).join('\n'));
  } finally {
    try { await transport.terminateSession(); } catch (_) {}
    await client.close();
  }
})().catch((e) => { console.log('FAILED ' + e.message); process.exitCode = 1; });

'use strict';
// XW23: the size of the tool definitions as a client receives them (tools/list through the real SDK, no Pulsar).
//   node test/live/tool-sizes.js            sizes of the tools that are on by default, largest first
//   node test/live/tool-sizes.js all        every tool group
//   node test/live/tool-sizes.js show NAME  the full definition of one tool or more
const { createHarness } = require('../harness');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { InMemoryTransport } = require('@modelcontextprotocol/sdk/inMemory.js');

async function servedTools(all) {
  const schema = require('../../package.json').configSchema.toolGroups.properties;
  const groups = {};
  for (const name of Object.keys(schema)) groups[name] = all ? true : schema[name].default;
  const h = createHarness();
  const server = new McpServer({ name: 'sizes', version: '0' });
  require('../../lib/mcp-registration').mcpRegistration(server, null, null, groups);
  const client = new Client({ name: 'sizes', version: '0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const { tools } = await client.listTools();
  await client.close();
  h.close();
  return tools;
}

if (require.main === module) {
  const [mode, ...names] = process.argv.slice(2);
  servedTools(mode !== undefined).then((tools) => {
    if (mode === 'show') {
      for (const t of tools.filter((x) => names.includes(x.name))) console.log(t.name + '\n' + t.description + '\n' + JSON.stringify(t.inputSchema) + '\n');
      return;
    }
    const rows = tools.map((t) => ({ name: t.name, d: (t.description || '').length, s: JSON.stringify(t.inputSchema).length, total: JSON.stringify(t).length }));
    rows.sort((x, y) => y.total - x.total);
    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    for (const r of rows) console.log(r.name.padEnd(32) + String(r.total).padStart(6) + '  description ' + String(r.d).padStart(5) + '  schema ' + String(r.s).padStart(5));
    console.log(rows.length + ' tools, ' + sum('total') + ' characters (descriptions ' + sum('d') + ', schemas ' + sum('s') + ')');
  }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { servedTools };

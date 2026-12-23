'use strict';
// G8 tiers 1 and 3: replay a .json script of tool calls against the RUNNING server and check the replies. No model involved.
//   node test/live/run.js <script.json | name> [port] [var=value ...]
//   A bare name is test/live/<name>.json, or else procedures/<name>.proc.json.
//   var=value overrides the script's "vars". The script format is described in lib/procedures.js.

const fs = require('fs');
const path = require('path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { runProcedure, procedurePath } = require('../../lib/procedures');

async function runScript(script, { url, log = console.log, vars = {} }) {
  const client = new Client({ name: 'mcp-live-runner', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(url));
  await client.connect(transport);
  try {
    const callTool = (name, args) => client.callTool({ name, arguments: args }, undefined, { timeout: 60000 });
    return await runProcedure(script, { callTool, log, vars });
  } finally {
    try { await transport.terminateSession(); } catch (_) {}
    await client.close();
  }
}

function parseArgs(argv) {
  const out = { file: undefined, port: '3000', vars: {} };
  for (const a of argv) {
    const eq = a.match(/^(\w+)=([\s\S]*)$/);
    if (eq) out.vars[eq[1]] = eq[2];
    else if (out.file === undefined) out.file = a;
    else out.port = a;
  }
  return out;
}

function scriptPath(name) {
  if (!/^[\w-]+$/.test(name)) return name;
  const live = path.join(__dirname, name + '.json');
  const procedure = procedurePath(path.join(__dirname, '..', '..'), name);
  return !fs.existsSync(live) && fs.existsSync(procedure) ? procedure : live;
}

module.exports = { runScript, parseArgs, scriptPath };

if (require.main === module) {
  const { file, port, vars } = parseArgs(process.argv.slice(2));
  if (!file) { console.error('usage: node test/live/run.js <script.json | name> [port] [var=value ...]'); process.exit(2); }
  runScript(JSON.parse(fs.readFileSync(scriptPath(file), 'utf8')), { url: `http://localhost:${port}/mcp`, vars })
    .then(r => { process.exitCode = r.failed ? 1 : 0; }, e => { console.error(e.message); process.exitCode = 2; });
}

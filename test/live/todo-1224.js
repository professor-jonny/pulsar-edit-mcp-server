'use strict';
// Live check (R2b, R2g, XW5, XW16, XW3). Needs the running server.
//   node test/live/todo-1224.js [port]
// Uses files of its own in a new temp folder. XW3 is skipped unless the fileAdmin group is on.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

(async () => {
  const report = (label, ok, text) => { console.log((ok ? 'ok   ' : 'FAIL ') + label); if (!ok) { console.log(text); process.exitCode = 1; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-live-todo-'));
  const file = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text, 'utf8'); return f; };

  const client = new Client({ name: 'mcp-todo-check', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(`http://localhost:${process.argv[2] || 3000}/mcp`));
  await client.connect(transport);
  try {
    const call = async (name, args) => (await client.callTool({ name, arguments: args })).content.map((c) => c.text).join('\n');
    const tools = (await client.listTools()).tools;

    const a = file('a.js', 'int total_count = 0;\nlog("a - b");\n');
    let text = await call('replace', { filePath: a, fragment: true, old_str: 'total_count = 1;', new_str: 'x' });
    report('R2b the closest line is offered', /Closest: line 1 /.test(text), text);
    text = await call('replace', { filePath: a, old_str: 'log("a \u2013 b");', new_str: 'x', occurrence: 2 });
    report('R2g the skipped rescue is named', /rescue was not tried because occurrence:2/.test(text), text);

    const run = tools.find((t) => t.name === 'run-command');
    report('XW16 the description mentions backslashes', /type single backslashes/.test(run.description), run.description);
    await call('run-command', { command: 'echo "3 passed, 0 failed"', showOutput: false });
    await call('run-command', { command: 'echo "2 passed, 1 failed"', showOutput: false });
    text = await call('get-edit-stats', { tool: 'run-command' });
    report('XW5 get-edit-stats shows the test outcomes', /"testsPassed":\s*[1-9]/.test(text) && /"testsFailed":\s*[1-9]/.test(text), text);

    if (!tools.some((t) => t.name === 'normalize-line-endings')) {
      console.log('skip XW3 normalize-line-endings is not registered (fileAdmin group off)');
    } else {
      const b = file('b.txt', 'a\r\nb\nc\n');
      text = await call('normalize-line-endings', { filePath: b, to: 'lf', dryRun: true });
      report('XW3 dry run counts', /1 line ending\(s\) would change/.test(text), text);
      await call('normalize-line-endings', { filePath: b, to: 'crlf' });
      report('XW3 CRLF is written to disk', fs.readFileSync(b, 'utf8') === 'a\r\nb\r\nc\r\n', JSON.stringify(fs.readFileSync(b, 'utf8')));
      await call('normalize-line-endings', { filePath: b, to: 'lf' });
      report('XW3 LF is written to disk', fs.readFileSync(b, 'utf8') === 'a\nb\nc\n', JSON.stringify(fs.readFileSync(b, 'utf8')));
    }
  } finally {
    try { await transport.terminateSession(); } catch (_) {}
    await client.close();
  }
})().catch((e) => { console.error(e.message); process.exit(2); });

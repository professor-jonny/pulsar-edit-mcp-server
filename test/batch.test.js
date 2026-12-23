'use strict';
// TODO XW22 step 2 (2026-12-23): `batch` runs several tool calls in order, with no interpreter.
// Run from the package root:   node test/batch.test.js

const fs = require('fs');
const path = require('path');
const { z } = require('zod');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const { runBatch } = require('../lib/batch');
  const seen = [];
  const tool = (inputSchema, reply) => ({ inputSchema, run: async (a) => { seen.push(a); return reply(a); } });
  const text = (t, extra) => Object.assign({ content: [{ type: 'text', text: t }] }, extra);
  const tools = {
    echo:    tool({ msg: z.string() }, (a) => text(a.msg)),
    loose:   tool(z.object({ a: z.number().optional() }).passthrough(), (a) => text(JSON.stringify(a))),
    nomatch: tool({}, () => text('no', { matched: false })),
    preview: tool({}, () => text('would delete', { dryRun: true, deleted: false })),
    exit1:   tool({}, () => text('{}', { exitCode: 1 })),
    refuse:  tool({}, () => text('\u274C refused')),
    boom:    tool({}, () => { throw new Error('kaboom'); }),
    batch:   tool({}, () => text('nested')),
    'enable-group': tool({}, () => text('enabled')),
  };
  const run = (calls, extra) => runBatch(Object.assign({ calls }, extra), tools);
  const all = (r) => r.content.map(c => c.text).join('\n');

  let r = await run([{ tool: 'echo', args: { msg: 'one' } }, { tool: 'echo', args: { msg: 'two' } }]);
  ok('1 runs in order and returns every result', r.ran === 2 && r.failed === 0 && all(r).indexOf('one') < all(r).indexOf('two'), all(r));

  seen.length = 0;
  r = await run([{ tool: 'echo', args: { msg: 5 } }]);
  ok('2a arguments are checked against the tool schema, the handler is not called', r.failed === 1 && seen.length === 0 && /msg/.test(all(r)), all(r));
  await run([{ tool: 'echo', args: { msg: 'm', extra: 1 } }]);
  ok('2b unknown keys are dropped, as the SDK does', seen[0] && seen[0].extra === undefined, JSON.stringify(seen[0]));
  seen.length = 0;
  await run([{ tool: 'loose', args: { scopeKey: 'x' } }]);
  ok('2c a passthrough schema keeps them', seen[0] && seen[0].scopeKey === 'x', JSON.stringify(seen[0]));

  for (const t of ['nomatch', 'exit1', 'refuse', 'boom']) {
    seen.length = 0;
    r = await run([{ tool: t }, { tool: 'echo', args: { msg: 'after' } }]);
    ok('3 stops after a failing step: ' + t, r.ran === 1 && r.failed === 1 && /1 not run/.test(all(r)), all(r));
  }
  r = await run([{ tool: 'preview' }, { tool: 'echo', args: { msg: 'after' } }]);
  ok('4 a dry run is not a failure', r.ran === 2 && r.failed === 0, all(r));
  r = await run([{ tool: 'nomatch' }, { tool: 'echo', args: { msg: 'after' } }], { stopOnError: false });
  ok('5 stopOnError:false carries on', r.ran === 2 && r.failed === 1, all(r));

  for (const t of ['batch', 'enable-group', 'missing', 'constructor']) {
    seen.length = 0;
    r = await run([{ tool: t }]);
    ok('6 refused: ' + t, r.failed === 1 && seen.length === 0, all(r));
  }

  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'mcp-registration.js'), 'utf8');
  ok('7a registration records the wrapped handler', /batchTools\[name\] = \{ inputSchema: meta\.inputSchema, run \}/.test(src));
  ok('7b batch is registered', /name:\s*'batch'/.test(src));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

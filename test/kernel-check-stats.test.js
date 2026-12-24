'use strict';
// S6, kernel check tools (2026-12-24): checkpatch, check-struct, namingcheck and check-function-docs count
// their hits and failures, in the session and lifetime stats.
// Run from the package root:   node test/kernel-check-stats.test.js
const fs = require('fs');
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}

(async () => {
  const h = createHarness({ groups: { kernelC: true } });
  try {
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false); // the harness keeps its stats in a temp folder
    const good = path.join(h.root, 'a.c');
    fs.writeFileSync(good, 'static int get_one(void)\n{\n\treturn 1;\n}\n', 'utf8');
    const missing = path.join(h.root, 'gone.c');
    const other = path.join(h.root, 'a.txt');
    fs.writeFileSync(other, 'x\n', 'utf8');
    const call = (name, filePath) => h.callTool(name, { filePath });

    for (const [tool, key, badKey] of [
      ['checkpatch', 'checkpatch', 'notKernel'],
      ['check-struct', 'check_struct', 'notSupported'],
      ['namingcheck', 'namingcheck', 'notKernel'],
      ['check-function-docs', 'check_function_docs', 'notKernel'],
    ]) {
      await call(tool, good);
      await call(tool, missing);
      await call(tool, other);
      for (const [label, store] of [['session', stats.editStats], ['lifetime', stats.lifetimeStats]]) {
        const s = store[key] || {};
        ok(`${tool} ${label}: one hit, one cannotRead, one ${badKey}`,
          s.hits === 1 && (s.fails || {}).cannotRead === 1 && (s.fails || {})[badKey] === 1, JSON.stringify(s));
      }
    }
    await h.callTool('insert-function-doc', { filePath: 'root:no-such-root/a.c', functionName: 'get_one', description: 'd' });
    for (const [label, store] of [['session', stats.editStats], ['lifetime', stats.lifetimeStats]]) {
      const s = store.insert_function_doc || {};
      ok(`insert-function-doc ${label}: an unreadable path counts cannotRead`, (s.fails || {}).cannotRead === 1, JSON.stringify(s));
    }
    ok('no counter is written under a hyphenated key', !stats.editStats['check-function-docs'] && !stats.editStats['check-struct']);
    const report = (await h.callTool('get-edit-stats', { tool: 'check-struct' })).content[0].text;
    ok('get-edit-stats shows the check-struct failures', /cannotRead/.test(report), report);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// S6, sed (2026-12-24): each way sed can fail writes one record to the fault log.
// Run from the package root:   node test/sed-fault-log.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    const log = stats.FAILURE_LOG_PATH;
    // Never write test failures into the real fault log.
    const inTemp = !!log && path.resolve(log).toLowerCase().startsWith(path.resolve(os.tmpdir()).toLowerCase());
    ok('the fault log of a test run is in the temp folder', inTemp, log);
    if (!inTemp) return;
    stats.setStatsPaused(false);

    const file = path.join(h.root, 'a.txt');
    const editor = h.openEditor(file, 'alpha\nbeta\n');
    const records = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : [])
      .filter(r => r.tool === 'sed');
    const sed = args => h.callTool('sed', { filePath: file, ...args }, editor);

    for (const [label, args, reason] of [
      ['a scope hint that is not found', { expression: 's/alpha/x/', afterString: 'no such line' }, /^anchorNotFound$/],
      ['a bad script', { expression: 's/alpha' }, /^badExpression$/],
      ['a script that changes nothing', { expression: 's/gamma/x/' }, /^noMatch$/],
    ]) {
      const before = records().length;
      await sed(args);
      const added = records().slice(before);
      ok(`${label}: one record`, added.length === 1, JSON.stringify(added));
      const rec = added[0] || {};
      ok(`${label}: reason, file and script are recorded`,
        reason.test(rec.reason || '') && path.resolve(rec.filePath || '.') === path.resolve(file) && String(rec.oldStrPreview || '').includes(args.expression),
        JSON.stringify(rec));
    }
    const n = records().length;
    await sed({ expression: 's/alpha/ALPHA/' });
    ok('a successful sed writes no record', records().length === n);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

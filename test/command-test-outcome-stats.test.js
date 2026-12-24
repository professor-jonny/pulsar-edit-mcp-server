'use strict';
// XW5 (2026-12-24): run-command counts test runs from a "N passed, M failed" line near the end of the output.
// Run from the package root:   node test/command-test-outcome-stats.test.js
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false); // the harness keeps its stats in a temp folder
    const got = () => ({ ...(stats.editStats.run_command.outcomes || {}) });
    const print = (text) => `node -e "console.log('${text}')"`;
    const run = (command, extra = {}) => h.callTool('run-command', { command, cwd: h.root, showOutput: false, ...extra });

    await run(print('12 passed, 0 failed'));
    ok('1 a clean run counts as testsPassed', got().testsPassed === 1 && got().testsFailed === 0, JSON.stringify(got()));
    await run(print('6296 checks passed, 2 failed.'));
    ok('2 a run with failures counts as testsFailed', got().testsFailed === 1, JSON.stringify(got()));
    await run(print('hello'));
    await run(print('3 passed, 1 failed') + '; ' + print('a') + '; ' + print('b') + '; ' + print('c') + '; ' + print('d') + '; ' + print('e'));
    ok('3 no summary near the end counts nothing', got().testsPassed === 1 && got().testsFailed === 1, JSON.stringify(got()));
    ok('4 the outcomes are not counted as misses', stats.editStats.run_command.misses.exitNonZero === 0);
    ok('5 lifetime counts them too', stats.lifetimeStats.run_command.outcomes.testsFailed === 1);

    const started = JSON.parse(textOf(await run(print('4 passed, 0 failed'), { background: true })));
    await h.callTool('command-status', { jobId: started.jobId, wait: 20000 });
    ok('6 a background job counts too', got().testsPassed === 2, JSON.stringify(got()));

    const report = textOf(await h.callTool('get-edit-stats', { tool: 'run-command' }));
    ok('7 get-edit-stats shows them', /testsPassed/.test(report) && /testsFailed/.test(report), report);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

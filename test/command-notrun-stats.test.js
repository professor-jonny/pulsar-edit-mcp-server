'use strict';
// A command that run-command does not run is counted (2026-12-24): declined, unanswered, noPanel, cancelled.
// Run from the package root:   node test/command-notrun-stats.test.js
const fs = require('fs');
const path = require('path');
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
    const misses = () => ({ ...stats.editStats.run_command.misses });

    // no Command Output panel in the harness, so a command that needs approval is not run (echo is harmless anyway)
    let r = await h.callTool('run-command', { command: 'echo rm', cwd: h.root, showOutput: false });
    ok('1 with no panel the command is not run and counts as noPanel', /blocked/.test(textOf(r)) && misses().noPanel === 1, JSON.stringify(misses()));
    ok('1b it is neither a hit nor a fault', stats.editStats.run_command.hits === 0 && stats.editStats.run_command.fails.spawnError === 0);
    ok('1c lifetime counts it too', stats.lifetimeStats.run_command.misses.noPanel === 1);

    const gone = new AbortController();
    gone.abort();
    await h.callTool('run-command', { command: 'echo a', cwd: h.root, showOutput: false }, null, { signal: gone.signal });
    ok('2 a command not started because of a cancel counts as cancelled', misses().cancelled === 1, JSON.stringify(misses()));

    const stop = new AbortController();
    setTimeout(() => stop.abort(), 800);
    await h.callTool('run-command', { command: 'node -e "setTimeout(() => {}, 4000)"', cwd: h.root, showOutput: false }, null, { signal: stop.signal, nested: true });
    ok('3 a command ended by a cancel counts as cancelled', misses().cancelled === 2, JSON.stringify(misses()));

    const report = textOf(await h.callTool('get-edit-stats', { tool: 'run-command' }));
    ok('4 get-edit-stats shows the new counters', /noPanel/.test(report) && /cancelled/.test(report), report);

    const { notRunKey } = require('../lib/command-confirm');
    const key = typeof notRunKey === 'function' ? notRunKey : () => null;
    ok('5 each refusal has its own counter', key('declined') === 'declined' && key('timeout') === 'unanswered' && key('closed') === 'unanswered' && key('none') === 'noPanel');
    const reg = fs.readFileSync(path.join(__dirname, '..', 'lib', 'mcp-registration.js'), 'utf8');
    ok('5b the guard counts the outcome', /bump\('run_command', 'misses\.' \+ notRunKey\(decision\.outcome\)\)/.test(reg));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });
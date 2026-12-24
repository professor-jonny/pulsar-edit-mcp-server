'use strict';
// XW24 (2026-12-24): a client cancel stops `batch`, and ends a command that `batch` or `execute` started.
// Run from the package root:   node test/cancel.test.js      Runs real commands in a temp folder.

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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const h = createHarness();
  try {
    // node later.js <marker> <delayMs>: writes <marker>.started at once and the marker after the delay, unless it is stopped first
    fs.writeFileSync(path.join(h.root, 'later.js'), "const w = (f) => require('fs').writeFileSync(f, 'x');\nw(process.argv[2] + '.started');\nsetTimeout(() => w(process.argv[2]), Number(process.argv[3]));\n");
    const cmd = (marker, ms) => ({ command: `node later.js ${marker} ${ms}`, cwd: h.root, showOutput: false });
    const made = (marker) => fs.existsSync(path.join(h.root, marker));
    // cancels once the command is really running: a fixed delay fails on a busy machine, where the shell is still starting
    let cancelledAt = 0;
    const cancelOnce = (marker) => {
      const c = new AbortController();
      const t = setInterval(() => { if (made(marker + '.started')) { clearInterval(t); cancelledAt = Date.now(); c.abort(); } }, 50);
      return c.signal;
    };

    let r = await h.callTool('run-command', cmd('m1', 4000), null, { signal: cancelOnce('m1'), nested: true });
    ok('1 a nested command is ended by a cancel', /"cancelled": true/.test(textOf(r)) && Date.now() - cancelledAt < 3500, textOf(r));
    await sleep(4000);
    ok('1b and it did not go on in the background', !made('m1'));

    const gone = new AbortController();
    gone.abort();
    r = await h.callTool('run-command', cmd('m2', 0), null, { signal: gone.signal });
    await sleep(500);
    ok('2 a command whose request is already cancelled is not started', /cancelled/.test(textOf(r)) && !made('m2'), textOf(r));

    r = await h.callTool('run-command', cmd('m3', 1500), null, { signal: cancelOnce('m3') });
    ok('3 a direct command that has started still finishes', made('m3'), textOf(r));

    const calls = [{ tool: 'run-command', args: cmd('m4', 4000) }, { tool: 'run-command', args: cmd('m5', 0) }];
    r = await h.callTool('batch', { calls, stopOnError: false }, null, { signal: cancelOnce('m4') });
    await sleep(4000);
    ok('4 batch stops on a cancel and ends its command', /cancelled/.test(textOf(r)) && /1 not run/.test(textOf(r)) && !made('m4') && !made('m5'), textOf(r));

    const code = `await call("run-command", ${JSON.stringify(cmd('m6', 4000))});`;
    r = await h.callTool('execute', { code }, null, { signal: cancelOnce('m6') });
    await sleep(4500);
    ok('5 execute ends the command it started', r.cancelled === true && !made('m6'), textOf(r));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

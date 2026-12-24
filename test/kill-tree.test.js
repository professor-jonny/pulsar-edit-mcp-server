'use strict';
// 2026-12-25: a run-command that reaches its timeout ends the program too, not only the shell; and a child that taskkill
// missed because the shell was just starting it is ended afterwards (H18, killOrphans in lib/command-jobs.js).
// Run from the package root:   node test/kill-tree.test.js      Runs real commands in a temp folder.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { createHarness } = require('./harness');
const { killOrphans } = require('../lib/command-jobs');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (_) { return false; } };

(async () => {
  if (process.platform !== 'win32') { ok('Windows only: nothing to check here', true); return; }
  const h = createHarness();
  try {
    // node child.js <pidFile> <ms>: writes its process id, then lives that long
    fs.writeFileSync(path.join(h.root, 'child.js'), "require('fs').writeFileSync(process.argv[2], String(process.pid));\nsetTimeout(() => {}, Number(process.argv[3]));\n");
    const pidOf = async (f) => {
      for (let i = 0; i < 200; i++) {
        try { const n = Number(fs.readFileSync(path.join(h.root, f), 'utf8')); if (n) return n; } catch (_) {}
        await sleep(50);
      }
      return 0;
    };

    const run = h.callTool('run-command', { command: 'node child.js p1 30000', cwd: h.root, showOutput: false, timeout: 5000 }, null).then((r) => ({ r, at: Date.now() }));
    const began = Date.now();
    const pid = await pidOf('p1');
    const { r, at } = await run;
    ok('1 the reply comes soon after the timeout', at - began < 15000, (at - began) + ' ms');
    ok('1b it says timedOut', /"timedOut": true/.test(r.content[0].text), r.content[0].text);
    ok('1c and the program has ended', pid > 0 && !alive(pid), 'pid ' + pid);
    if (pid && alive(pid)) process.kill(pid);

    // the shell alone is ended, as when taskkill misses a child that is just being started
    const orphan = async (f) => {
      const since = Date.now();
      const sh = spawn('powershell.exe', ['-Command', `node child.js ${f} 30000`], { cwd: h.root, windowsHide: true, stdio: 'ignore' });
      const child = await pidOf(f);
      const gone = new Promise((res) => sh.on('exit', res));
      sh.kill();
      await gone;
      return { shell: sh.pid, child, since };
    };
    ok('2 there is a killOrphans', typeof killOrphans === 'function');
    if (typeof killOrphans === 'function') {
      const a = await orphan('p2');
      ok('2a the child outlives its shell (control)', alive(a.child));
      await killOrphans(a.shell, Date.now() + 60000);
      ok('2b a process older than the shell is left alone', alive(a.child));
      await killOrphans(a.shell, a.since);
      await sleep(300);
      ok('2c the child left behind is ended', !alive(a.child));
      if (alive(a.child)) process.kill(a.child);
    }
  } finally {
    h.close();
  }
})().catch((e) => { fail++; console.log('FAIL test crashed: ' + (e && e.stack || e)); })
  .then(() => { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exitCode = fail ? 1 : 0; });

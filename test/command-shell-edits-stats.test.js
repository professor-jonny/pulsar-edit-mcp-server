'use strict';
// XW4: files a run-command changes are counted and listed (2026-12-24).
// Run from the package root:   node test/command-shell-edits-stats.test.js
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
    const got = () => stats.editStats.run_command.outcomes;
    const run = async (command, extra = {}) => JSON.parse(textOf(await h.callTool('run-command', { command, cwd: h.root, showOutput: false, ...extra })));
    const node = (code) => `node -e "${code}"`;
    fs.writeFileSync(path.join(h.root, 'a.c'), 'one\n');
    fs.writeFileSync(path.join(h.root, 'b.c'), 'two\n');

    let r = await run(node("process.stdout.write('hi')"));
    ok('1 a command that changes nothing counts nothing', got().commandsThatChangedFiles === 0 && r.filesChangedByCommand === undefined, JSON.stringify(got()));

    r = await run(node("const f=require('fs');f.appendFileSync('a.c','x');f.writeFileSync('c.c','new');f.unlinkSync('b.c')"));
    const c = r.filesChangedByCommand || {};
    ok('2 changed, added and removed files are counted', got().commandsThatChangedFiles === 1 && got().filesChanged === 3, JSON.stringify(got()));
    ok('3 the reply lists them', c.count === 3 && (c.files || []).slice().sort().join(',') === 'a.c,b.c,c.c', JSON.stringify(c));

    const started = await run(node("require('fs').appendFileSync('a.c','y')"), { background: true });
    await h.callTool('command-status', { jobId: started.jobId, wait: 20000 });
    for (let i = 0; i < 50 && got().filesChanged < 4; i++) await new Promise((done) => setTimeout(done, 100));
    ok('4 a background job counts too', got().commandsThatChangedFiles === 2 && got().filesChanged === 4, JSON.stringify(got()));

    const report = textOf(await h.callTool('get-edit-stats', { tool: 'run-command' }));
    ok('5 get-edit-stats shows the counts', /commandsThatChangedFiles/.test(report) && /filesChanged/.test(report), report);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

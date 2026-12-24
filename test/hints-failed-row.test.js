'use strict';
// S1 (2026-12-24): the stats report and the stats panel show the hints that FAILED, not only the hints used.
// Run from the package root:   node test/hints-failed-row.test.js
const fs = require('fs');
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false); // the harness keeps its stats in a temp folder
    const file = path.join(h.root, 'a.txt');
    const editor = h.openEditor(file, 'alpha\nbeta\n');
    await h.callTool('sed', { filePath: file, expression: 's/alpha/x/' }, editor);
    await h.callTool('replace', { filePath: file, old_str: 'beta', new_str: 'B', afterString: 'no such line' }, editor);

    const report = async tool => JSON.parse((await h.callTool('get-edit-stats', { tool })).content[0].text).session[tool] || {};
    const rep = await report('replace');
    ok('replace: get-edit-stats reports the failed hint', ((rep.hintSuccessRate || {}).afterString || {}).fail === 1, JSON.stringify(rep));
    const sed = await report('sed');
    ok('a tool with no failed hint reports none', !Object.values(sed.hintSuccessRate || {}).some(v => v.fail > 0), JSON.stringify(sed));

    const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8');
    ok('the panel draws a row for failed hints', /t\.hintSuccessRate/.test(src) && /'hints failed: '/.test(src));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

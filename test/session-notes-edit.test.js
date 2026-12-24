'use strict';
// XW20: change part of a session note, or read one note, without resending it all (2026-12-24).
// Run from the package root:   node test/session-notes-edit.test.js

const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const { createHarness } = require('./harness');
  const h = createHarness();
  const project = path.basename(h.root);
  const notes = async (args) => (await h.callTool('session-notes', args)).content.map(c => c.text).join('\n');
  const one = (index) => notes({ action: 'read', project, index });
  try {
    await notes({ action: 'write', project, note: 'First\nalpha line' });
    await notes({ action: 'write', project, note: 'Second\n## Part\nbeta line\ncost is $5\nbeta again' });

    let t = await one(1);
    ok('1 read with index returns only that note', /beta line/.test(t) && !/alpha line/.test(t) && /\[note 1\]/.test(t), t);
    t = await one(7);
    ok('2 read with a bad index is refused', /out of range/.test(t), t);

    await notes({ action: 'append', project, index: 0, note: 'gamma line' });
    t = await one(0);
    ok('3 append adds to the end and keeps the rest', /alpha line\ngamma line/.test(t), t);

    await notes({ action: 'replace-text', project, index: 1, old_str: 'cost is $5', new_str: 'cost is $& $1' });
    t = await one(1);
    ok('4 replace-text changes just that text, $ kept literally', t.includes('beta line\ncost is $& $1\nbeta again') && /## Second/.test(t) && /### Part/.test(t), t);

    t = await notes({ action: 'replace-text', project, index: 1, old_str: 'beta', new_str: 'x' });
    ok('5 replace-text refuses text found twice', /2 times/.test(t) && /beta line/.test(await one(1)), t);
    t = await notes({ action: 'replace-text', project, index: 1, old_str: 'absent', new_str: 'x' });
    ok('6 replace-text reports text that is not there', /not found/.test(t), t);
    t = await notes({ action: 'append', index: 0, note: 'no project' });
    ok('7 append needs an explicit project', /project is required/.test(t), t);

    t = await notes({ action: 'export', project });
    const file = (t.match(/to (.+\.ndjson)/) || [])[1];
    const fs = require('fs');
    const lines = file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [];
    ok('8 export writes every note to a file', lines.length === 2 && lines[1].title === 'Second', t);
    if (file) fs.rmSync(file, { force: true });
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

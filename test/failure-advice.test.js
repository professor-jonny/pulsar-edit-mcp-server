'use strict';
// 2026-12-25: F4 (what a failure advises) and S6 (a tool that throws is counted).
// Run from the package root:   node test/failure-advice.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 1200));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    const file = path.join(h.root, 'a.c');
    const body = ['int a(void)', '{', '\tstart_counter(total);', '\treturn 1;', '}', ''];
    for (let i = 0; i < 20; i++) body.push(`int filler_${i};`);
    body.push('', 'int b(void)', '{', '\tstart_counter(total);', '\tint total = compute(x); // new', '\treturn total;', '}', '');
    const ed = h.openEditor(file, body.join('\n'));
    const call = async (tool, args) => textOf(await h.callTool(tool, { filePath: file, ...args }, ed));

    // --- F4: repeated failures
    await call('replace', { old_str: 'zzz_absent', new_str: 'x' });
    let t = await call('replace', { old_str: 'zzz_absent', new_str: 'x' });
    ok('1 replace: the advice names what to do', /2 consecutive failures on replace/.test(t) && /fragment:true/.test(t) && /read/.test(t) && !/a different editing tool/.test(t), t);
    await call('delete', { matchString: 'zzz_absent' });
    t = await call('delete', { matchString: 'zzz_absent' });
    const advice = (/2 consecutive failures on delete.*$/m.exec(t) || [''])[0];
    ok('2 delete: the advice is a mode not tried yet', /not tried/.test(advice) && /startLine/.test(advice), t);
    ok('3 delete by text: not blamed on line numbers', !/line numbers shift/.test(t) && /inFunction/.test(t), t);
    t = await call('delete', { startContent: 'zzz_absent', endContent: '}' });
    ok('4 nor by start and end text', !/line numbers shift/.test(t), t);
    t = await call('delete', { startLine: 1, endLine: 2, expectedContent: 'zzz' });
    ok('5 delete by line numbers: still said', /line numbers shift/.test(t), t);

    // --- F4: the closest area for a comment difference
    t = await call('replace', { old_str: '\tstart_counter(total);\n\tint total = compute(x); // old\n\treturn total;', new_str: 'x' });
    ok('6 comment mismatch: found', /COMMENT MISMATCH/.test(t), t);
    ok('7 and the area shown holds that line', /Closest area found[^]*compute\(x\); \/\/ new/.test(t), t);

    // --- S6: thrown errors
    stats.setStatsPaused(false); // the harness keeps its stats in a temp folder
    const thrown = async (tool, args) => (await h.callTool(tool, args, ed)).isError === true; // the harness replies as batch does
    const before = { hits: stats.editStats.read.hits };
    ok('8 a read past the end throws', await thrown('read', { filePath: file, startLine: 900, endLine: 901 }));
    ok('9 it is counted, for the session and for all time', stats.editStats.read.exceptions === 1 && stats.lifetimeStats.read.exceptions >= 1 && stats.editStats.read.hits === before.hits, JSON.stringify(stats.editStats.read.exceptions));
    let rep = JSON.parse(textOf(await h.callTool('get-edit-stats', { tool: 'read' })).replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
    ok('10 get-edit-stats shows it', /"exceptions":\s*1/.test(JSON.stringify(rep)), JSON.stringify(rep));
    stats.setStatsPaused(true);
    await thrown('read', { filePath: file, startLine: 900, endLine: 901 });
    ok('11 not counted while counting is paused', stats.editStats.read.exceptions === 1);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// R3s (2026-12-25): a failed edit names the function that really holds the hit. A call or an assignment on the way up
// ("start();", "x = 1;") used to be taken for the function.
// Run from the package root:   node test/fail-function-label.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');

(async () => {
  const h = createHarness();
  try {
    const TEXT = ['int first(void)', '{', '\treturn 1;', '}', '', 'static int g = 3;', '', 'int later(void)', '{', '\tint x;', '\tx = 1;', '\tif (x)', '\t\tstart();',
      '\treturn 0;', '}', '', 'int tail;', ''].join('\n');
    const file = path.join(h.root, 'a.c');
    const ed = h.openEditor(file, TEXT);
    let t = textOf(await h.callTool('delete', { filePath: file, scope: { inFunction: 'first' }, startContent: '\t\tstart();', endContent: '}' }, ed));
    ok('1 delete: a call is not taken for the function', /L13 \(inside later\(\)\)/.test(t), t);
    t = textOf(await h.callTool('replace', { filePath: file, scope: { inFunction: 'first' }, old_str: '\t\tstart();', new_str: 'x' }, ed));
    ok('2 replace: the same', /L13 \(inside later\(\)\)/.test(t), t);
    t = textOf(await h.callTool('replace', { filePath: file, scope: { inFunction: 'first' }, old_str: 'int tail;', new_str: 'x' }, ed));
    ok('3 a line after the last function is top-level', /L17 \(top-level\)/.test(t), t);
    t = textOf(await h.callTool('replace', { filePath: file, scope: { inFunction: 'later' }, old_str: 'static int g = 3;', new_str: 'x' }, ed));
    ok('4 a line between two functions too', /L6 \(top-level\)/.test(t), t);
    const md = path.join(h.root, 'a.md');
    const ed2 = h.openEditor(md, 'one\ntwo\nword (x)\nneedle here\n');
    t = textOf(await h.callTool('replace', { filePath: md, scope: { startLine: 1, endLine: 2, betweenHint: { start: 'one', end: 'two' } }, old_str: 'needle here', new_str: 'x' }, ed2));
    ok('5 a text file: no function is made up', !/inside word/.test(t), t);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

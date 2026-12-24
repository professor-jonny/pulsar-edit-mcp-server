'use strict';
// I3 (2026-12-25): delete with startContent/endContent and inFunction, when a file holds two functions of that name
// (two #ifdef versions): occurrence picks the function, and without it the call is refused.
// Run from the package root:   node test/delete-same-name-function.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const fn = (name, tag) => ['int ' + name + '(void)', '{', '\tstart();', '\t' + tag + '();', '\tstop();', '\treturn 0;', '}'];

(async () => {
  const h = createHarness();
  try {
    const TWO = ['#ifdef A', ...fn('dup', 'one'), '#else', ...fn('dup', 'two'), '#endif', ...fn('dup2', 'three'), ''].join('\n');
    const file = path.join(h.root, 'a.c');
    const ed = h.openEditor(file, TWO);
    const del = (args) => h.callTool('delete', { filePath: file, startContent: '\tstart();', endContent: '\tstop();', ...args }, ed);

    let t = textOf(await del({ inFunction: 'dup' }));
    ok('1 two functions and no occurrence: refused, nothing deleted', ed.getText() === TWO && /occurrence/.test(t), t);
    t = textOf(await del({ inFunction: 'dup', occurrence: 3 }));
    ok('2 occurrence past the last function: refused', ed.getText() === TWO, t);
    t = textOf(await del({ inFunction: 'dup', occurrence: 2 }));
    ok('3 occurrence:2 is the second function', !/two\(\)/.test(ed.getText()) && /one\(\)/.test(ed.getText()) && /three\(\)/.test(ed.getText()), t);
    ed.getBuffer().setText(TWO);
    t = textOf(await del({ inFunction: 'dup', occurrence: 1 }));
    ok('4 occurrence:1 is the first one', !/one\(\)/.test(ed.getText()) && /two\(\)/.test(ed.getText()), t);

    const ONE = [...fn('solo', 'one').slice(0, 5), '\tstart();', '\tsecond();', '\tstop();', '}', ''].join('\n');
    ed.getBuffer().setText(ONE);
    t = textOf(await del({ inFunction: 'solo', occurrence: 2 }));
    ok('5 one function: occurrence still picks the start text, as before', !/second\(\)/.test(ed.getText()) && /one\(\)/.test(ed.getText()), t);

    // the function named by inFunction is the limit, also with no name twice
    const PAIR = [...fn('first', 'one').filter((l) => !/start/.test(l)), ...fn('later', 'two'), ''].join('\n');
    ed.getBuffer().setText(PAIR);
    t = textOf(await del({ inFunction: 'first' }));
    ok('6 a start text that is only in a later function is not used', ed.getText() === PAIR && /not found/.test(t), t.slice(0, 300));
    const OPEN = [...fn('first', 'one').filter((l) => !/stop/.test(l)), ...fn('later', 'two'), ''].join('\n');
    ed.getBuffer().setText(OPEN);
    t = textOf(await del({ inFunction: 'first' }));
    ok('7 nor an end text', ed.getText() === OPEN && /not found/.test(t), t.slice(0, 300));
    t = textOf(await del({ inFunction: 'first', startContent: '\tstart(', endContent: '\tstop(' }));
    ok('8 and no line numbers outside the function are offered', ed.getText() === OPEN && !/startLine:/.test(t), t.slice(-300));
    t = textOf(await del({ inFunction: 'later' }));
    ok('9 the same call in the right function works', !/two\(\)/.test(ed.getText()) && /one\(\)/.test(ed.getText()), t);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

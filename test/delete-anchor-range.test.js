'use strict';
// I1 (2026-12-25): a range delete whose anchors are only part of a line is refused with a short reply that holds the
// call that works, when each anchor is found in one line only.
// Run from the package root:   node test/delete-anchor-range.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');

(async () => {
  const h = createHarness();
  try {
    const long = ' x'.repeat(2000);
    const TEXT = ['# list', '- **A1** first' + long, '- **A2** second' + long, '- **A3** third', 'end', ''].join('\n');
    const file = path.join(h.root, 'a.md');
    let ed = h.openEditor(file, TEXT);
    const del = (args) => h.callTool('delete', { filePath: file, ...args }, ed);

    let t = textOf(await del({ startContent: '- **A1**', endContent: '- **A2**' }));
    ok('1 it is still refused and nothing is deleted', /startContent not found/.test(t) && ed.getText() === TEXT, t);
    ok('2 the reply gives the call that works', /startLine:2, endLine:3, expectedContent:/.test(t), t.slice(-600));
    ok('3 the reply is short although the lines are long', t.length < 3500, t.length);
    const m = /expectedContent:("(?:[^"\\]|\\.)*")/.exec(t);
    if (m) await del({ startLine: 2, endLine: 3, expectedContent: JSON.parse(m[1]) });
    ok('4 that call deletes those lines', ed.getText() === ['# list', '- **A3** third', 'end', ''].join('\n'), ed.getText().slice(0, 200));

    ed.getBuffer().setText(TEXT);
    t = textOf(await del({ startContent: '- **A', endContent: '- **A2**' }));
    ok('5 no such call when the start text is in several lines', !/startLine:/.test(t), t.slice(-400));
    t = textOf(await del({ startContent: '- **A1**', endContent: '- **A' }));
    ok('6 nor when the end text is', !/startLine:/.test(t), t.slice(-400));
    t = textOf(await del({ startContent: '- **A2**', endContent: '# list' }));
    ok('7 nor when the end is before the start', !/startLine:/.test(t), t.slice(-400));
    t = textOf(await del({ startContent: '- **A1**', endContent: '- **A3**', inclusive: false }));
    ok('8 inclusive:false leaves the anchor lines out', /startLine:3, endLine:3/.test(t), t.slice(-400));
    t = textOf(await del({ startContent: '- **A3** third', endContent: 'en' }));
    ok('9 also when only the end anchor is part of a line', /endContent not found/.test(t) && /startLine:4, endLine:5/.test(t), t.slice(-500));
    t = textOf(await h.callTool('replace', { filePath: file, old_str: '- **A1** first', new_str: 'x' }, ed));
    ok('10 long lines are cut in the replace reply too', t.length < 3500 && /more characters/.test(t), t.length);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

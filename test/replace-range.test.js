'use strict';
// R2f (2026-12-25): replace with startContent + endContent instead of old_str replaces the block between two lines without
// quoting it. Same rules as delete with the same pair. Run from the package root:   node test/replace-range.test.js
const fs = require('fs');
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
    const TEXT = ['int a(void)', '{', '\tstart();', '\tone();', '\tstop();', '}', '', 'int b(void)', '{', '\tstart();', '\ttwo();', '\tstop();', '\tlast();', '}', ''].join('\n');
    const file = path.join(h.root, 'a.c');
    const ed = h.openEditor(file, TEXT);
    const call = async (args) => { ed.getBuffer().setText(TEXT); return h.callTool('replace', { filePath: file, ...args }, ed); };
    const pair = { startContent: '\tstart();', endContent: '\tstop();' };
    const untouched = () => ed.getText() === TEXT;

    let r = await call({ ...pair, new_str: '\tnew();', scope: { inFunction: 'b' } });
    ok('1 the block is replaced, both lines included', ed.getText() === TEXT.replace('\tstart();\n\ttwo();\n\tstop();', '\tnew();'), ed.getText());
    ok('2 the reply says which lines went', /lines 10-12/.test(textOf(r)) && r.dryRun === false, textOf(r));
    await call({ ...pair, new_str: '\tx();\n\ty();', inclusive: false, occurrence: 2 });
    ok('3 inclusive:false keeps the two lines; occurrence picks the start', ed.getText() === TEXT.replace('\ttwo();', '\tx();\n\ty();'), ed.getText());
    r = await call({ ...pair, new_str: '\tnew();', scope: { inFunction: 'b' }, dryRun: true });
    ok('4 a dry run shows the block and writes nothing', untouched() && /two\(\);/.test(textOf(r)) && r.dryRun === true, textOf(r));
    await call({ ...pair, new_str: '', scope: { inFunction: 'a' } });
    ok('5 an empty new_str takes the block out', ed.getText() === TEXT.replace('\tstart();\n\tone();\n\tstop();\n', ''), ed.getText());

    r = await call({ ...pair, new_str: 'x' });
    ok('6 two places and no occurrence: refused', untouched() && r.ambiguous === true && /3, 10/.test(textOf(r)), textOf(r));
    const again = await h.callTool('replace', { filePath: file, occurrence: 2 }, ed);
    ok('7 the short retry with occurrence works', /two/.test(TEXT) && !/two\(\)/.test(ed.getText()) && /one\(\)/.test(ed.getText()), textOf(again));
    r = await call({ ...pair, new_str: 'x', occurrence: 5 });
    ok('8 occurrence past the last: refused', untouched() && /occurrence/.test(textOf(r)), textOf(r));
    r = await call({ startContent: '\tstart();', endContent: '\tlast();', new_str: 'x', scope: { inFunction: 'a' } });
    ok('9 an end line that is only in a later function: refused', untouched() && /endContent/.test(textOf(r)), textOf(r));
    r = await call({ startContent: 'nope();', endContent: '}', new_str: 'x' });
    ok('10 no start line: refused, and no old_str retry is offered', untouched() && /startContent/.test(textOf(r)) && !/Retry cheaply|old_str: '/.test(textOf(r)) && r.retryStash === false, textOf(r));
    r = await call({ startContent: 'one(', endContent: '}', new_str: 'x' });
    ok('11 part of a line: refused, with the whole line to use', untouched() && /whole line/.test(textOf(r)) && textOf(r).includes(JSON.stringify('\tone();')), textOf(r));
    r = await call({ startContent: '\tone();', endContent: 'stop(', new_str: 'x' });
    ok('12 the same for the end', untouched() && textOf(r).includes(JSON.stringify('\tstop();')), textOf(r));
    r = await call({ startContent: '\tone();', endContent: '\tstop();', inclusive: false, new_str: 'x' });
    ok('13 nothing between the two lines: refused', untouched() && /insert/.test(textOf(r)), textOf(r));

    for (const [label, extra] of [['old_str', { old_str: 'x' }], ['edits', { edits: [{ old_str: 'a', new_str: 'b' }], new_str: undefined }], ['fragment', { fragment: true }], ['fuzzyWhitespace', { fuzzyWhitespace: true }], ['no endContent', { endContent: undefined }]]) {
      r = await call({ ...pair, new_str: 'y', scope: { inFunction: 'b' }, ...extra });
      ok('14 with ' + label + ': refused', untouched() && /refused/.test(textOf(r)), textOf(r));
    }
    r = await call({ ...pair, scope: { inFunction: 'b' } });
    ok('15 no new_str: refused, not taken as empty', untouched() && /new_str is required/.test(textOf(r)), textOf(r));

    const CR = TEXT.replace(/\n/g, '\r\n');
    const crlf = path.join(h.root, 'b.c');
    const ed2 = h.openEditor(crlf, CR);
    await h.callTool('replace', { filePath: crlf, ...pair, new_str: '\tx();\n\ty();', scope: { inFunction: 'b' } }, ed2);
    ok('16 CRLF line ends are kept', ed2.getText() === CR.replace('\tstart();\r\n\ttwo();\r\n\tstop();', '\tx();\r\n\ty();'), JSON.stringify(ed2.getText()));

    const md = path.join(h.root, 'a.md');
    const ed3 = h.openEditor(md, '# One\ntext\n\n# Two\nmore\n');
    await h.callTool('replace', { filePath: md, startContent: '# One\ntext', endContent: '# Two', inclusive: false, new_str: 'between' }, ed3);
    ok('17 a start of two lines, in a text file', ed3.getText() === '# One\ntext\nbetween\n# Two\nmore\n', JSON.stringify(ed3.getText()));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

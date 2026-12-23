'use strict';
// TODO G8 Tier 2 (2026-12-23): test/harness.js calls a registered tool in process, with a mock editor, no HTTP.
// Run from the package root:   node test/harness.test.js

const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const sessionDir = path.join(__dirname, '..', 'session');
  const snapshot = () => fs.existsSync(sessionDir)
    ? fs.readdirSync(sessionDir).sort().map(f => f + ':' + fs.statSync(path.join(sessionDir, f)).size).join(',')
    : '';
  const before = snapshot();

  const { createHarness } = require('./harness');
  const h = createHarness();
  const text = (r) => r.content.map(c => c.text).join('\n');
  try {
    const file = path.join(h.root, 'a.txt');
    const ed = h.openEditor(file, 'one\ntwo\nthree\n');

    let r = await h.callTool('replace', { filePath: file, old_str: 'two', new_str: 'TWO' }, ed);
    ok('1 replace edits the mock buffer', ed.getText() === 'one\nTWO\nthree\n', text(r));
    ok('2 the commit saves to disk', fs.readFileSync(file, 'utf8') === 'one\nTWO\nthree\n');

    r = await h.callTool('replace', { filePath: file, old_str: 'absent line', new_str: 'x' });
    ok('3 a failed match returns the tool result', r.matched === false && ed.getText() === 'one\nTWO\nthree\n', text(r));

    r = await h.callTool('insert', { filePath: file, endOfFile: true, new_str: 'four' });
    ok('4 insert at end of file', /three\nfour/.test(ed.getText()), JSON.stringify(ed.getText()) + ' ' + text(r));

    await h.callTool('delete', { filePath: file, startLine: 1, endLine: 1, expectedContent: 'one' });
    ok('5 delete by line', ed.getText().startsWith('TWO\n'), JSON.stringify(ed.getText()));

    r = await h.callTool('grep-file', { filePath: file, query: 'three' });
    ok('6 a read-only tool sees the unsaved buffer', /"matchCount":1/.test(text(r)), text(r));

    const closed = path.join(h.root, 'closed.txt');
    fs.writeFileSync(closed, 'alpha\r\nbeta\r\n');
    r = await h.callTool('replace', { filePath: closed, old_str: 'beta', new_str: 'BETA' });
    ok('7 a file with no tab is edited and keeps CRLF', fs.readFileSync(closed, 'utf8') === 'alpha\r\nBETA\r\n', text(r));

    const active = h.openEditor(path.join(h.root, 'b.txt'), 'active\n');
    active.setSelectedBufferRanges([[[0, 0], [0, 6]]]);
    r = await h.callTool('get-selection', {}, active);
    ok('8 a tool with no filePath uses the editor passed in', /active/.test(text(r)), text(r));

    r = await h.callTool('replace', { filePath: file, old_str: 5, new_str: 'x' });
    ok('9 arguments are checked against the tool schema', r.isError === true && /old_str/.test(text(r)), text(r));
    r = await h.callTool('no-such-tool', {});
    ok('10 an unknown tool is reported', r.isError === true && /no-such-tool/.test(text(r)), text(r));
  } finally {
    h.close();
  }
  ok('11 nothing is written to session/', snapshot() === before, snapshot());

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
  // No process.exit here: close() must leave no timer behind, or this test hangs and run-all reports it.
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

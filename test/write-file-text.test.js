'use strict';
// write-file must not treat a missing `text` as an empty file (2026-12-24).
// Run from the package root:   node test/write-file-text.test.js

const fs = require('fs');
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
  const text = (r) => r.content.map(c => c.text).join('\n');
  try {
    const fresh = path.join(h.root, 'fresh.txt');
    let r = await h.callTool('write-file', { filePath: fresh });
    ok('1 no text: refused, naming `text`', /needs `text`/.test(text(r)), text(r));
    ok('2 no text: no file is created', !fs.existsSync(fresh));
    ok('2b no text: does not blame the path (R3r)', !/does not exist/.test(text(r)), text(r));

    const old = path.join(h.root, 'old.txt');
    h.openEditor(old, 'keep me\n');
    r = await h.callTool('write-file', { filePath: old, content: 'new', overwrite: true });
    ok('3 wrong parameter name: refused', /needs `text`/.test(text(r)), text(r));
    ok('4 wrong parameter name: the file is unchanged', fs.readFileSync(old, 'utf8') === 'keep me\n');

    const empty = path.join(h.root, 'empty.txt');
    r = await h.callTool('write-file', { filePath: empty, text: '' });
    ok('5 text:"" still creates an empty file', fs.existsSync(empty) && fs.readFileSync(empty, 'utf8') === '', text(r));

    r = await h.callTool('write-file', { filePath: old, text: 'new\n', overwrite: true });
    ok('6 a normal overwrite still works', fs.readFileSync(old, 'utf8') === 'new\n', text(r));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

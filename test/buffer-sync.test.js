'use strict';
// 2027-01-01: a tool never works on text that is behind the file, with or without a tab, and never saves over newer text.
// Run from the package root:   node test/buffer-sync.test.js
const fs = require('fs');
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
    const file = (name) => path.join(h.root, name);
    const disk = (name) => fs.readFileSync(file(name), 'utf8');
    let clock = 0;
    const outside = (name, text) => { fs.writeFileSync(file(name), text); const d = new Date(Date.now() + ++clock * 5000); fs.utimesSync(file(name), d, d); };
    const call = async (tool, args) => textOf(await h.callTool(tool, args));

    // no tab: an edit leaves a buffer behind; then something else changes the file
    fs.writeFileSync(file('a.txt'), 'line A\nline B\n');
    await call('replace', { filePath: file('a.txt'), old_str: 'line B', new_str: 'line B2' });
    outside('a.txt', 'line A\nline B2\nadded outside\n');
    let t = await call('read', { filePath: file('a.txt') });
    ok('1 read gives the text on disk', /added outside/.test(t) && !/STALE/.test(t), t);
    outside('a.txt', 'line A\nline B2\nadded again\n');
    t = await call('grep-file', { filePath: file('a.txt'), query: 'added' });
    ok('2 so does a search', /added again/.test(t), t);
    outside('a.txt', 'line A\nline B2\nnewest\n');
    t = await call('replace', { filePath: file('a.txt'), old_str: 'line A', new_str: 'line A2' });
    ok('3 an edit keeps text that was written outside', disk('a.txt') === 'line A2\nline B2\nnewest\n', disk('a.txt'));
    ok('4 without a STALE warning, because it worked on the newest text', !/STALE/.test(t), t);
    outside('a.txt', 'other\n');
    t = await call('insert', { filePath: file('a.txt'), new_str: 'end', endOfFile: true });
    ok('5 insert too', /^other\nend/.test(disk('a.txt')), JSON.stringify(disk('a.txt')));

    // a tab without unsaved text
    const b = h.openEditor(file('b.txt'), 'one\ntwo\n');
    outside('b.txt', 'one\ntwo\nthree\n');
    t = await call('replace', { filePath: file('b.txt'), old_str: 'one', new_str: 'ONE' });
    ok('6 the same with a tab', disk('b.txt') === 'ONE\ntwo\nthree\n' && !b.isModified(), disk('b.txt'));

    // a tab with unsaved text, and a newer file
    b.getBuffer().setText('typed by the user\none\n');
    outside('b.txt', 'newer\n');
    t = await call('replace', { filePath: file('b.txt'), old_str: 'one', new_str: 'ONE' });
    ok('7 an edit is refused when both have changes', disk('b.txt') === 'newer\n' && b.getText() === 'typed by the user\none\n' && /\u274C/.test(t) && /unsaved/.test(t), t);
    t = await call('write-file', { filePath: file('b.txt'), text: 'x', overwrite: true });
    ok('8 write-file as well', disk('b.txt') === 'newer\n' && b.getText() === 'typed by the user\none\n', t);
    t = await call('read', { filePath: file('b.txt') });
    ok('9 a read still shows the tab, with a warning', /typed by the user/.test(t) && /STALE/.test(t), t);

    // unsaved text, file unchanged: as always
    const c = h.openEditor(file('c.txt'), 'one\ntwo\n');
    c.getBuffer().setText('one\ntwo\ntyped\n');
    await call('replace', { filePath: file('c.txt'), old_str: 'one', new_str: 'ONE' });
    ok('10 unsaved text alone is no reason to refuse', disk('c.txt') === 'ONE\ntwo\ntyped\n', disk('c.txt'));

    // the file changes between the edit and the save
    const d = h.openEditor(file('d.txt'), 'one\n');
    const buffer = d.getBuffer();
    const change = buffer._change;
    buffer._change = function (text) { change.call(this, text); outside('d.txt', 'in between\n'); };
    t = await call('write-file', { filePath: file('d.txt'), text: 'mine\n', overwrite: true });
    buffer._change = change;
    ok('11 a last look at the disk before the save', disk('d.txt') === 'in between\n' && /SAVE FAILED/.test(t) && /changed on disk/.test(t), t);

    // new and deleted files
    t = await call('write-file', { filePath: file('sub/new.txt'), text: '' });
    ok('12 an empty new file is created', fs.existsSync(file('sub/new.txt')), t);
    fs.writeFileSync(file('e.txt'), 'x\n');
    await call('replace', { filePath: file('e.txt'), old_str: 'x', new_str: 'y' });
    fs.unlinkSync(file('e.txt'));
    await call('write-file', { filePath: file('e.txt'), text: 'again\n' });
    ok('13 a deleted file can be written again', fs.existsSync(file('e.txt')) && disk('e.txt') === 'again\n');

    // replace-across-files
    fs.writeFileSync(file('f.txt'), 'needle 1\n');
    await call('replace', { filePath: file('f.txt'), old_str: 'needle 1', new_str: 'needle 2' });
    outside('f.txt', 'needle 2\nkeep me\n');
    const raf = { query: 'needle', replacement: 'pin', glob: '**/f.txt' };
    await call('replace-across-files', raf);
    t = await call('replace-across-files', { ...raf, confirm: true });
    ok('14 replace-across-files keeps outside text', disk('f.txt') === 'pin 2\nkeep me\n', disk('f.txt') + t);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

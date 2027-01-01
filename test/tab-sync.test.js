'use strict';
// 2026-12-26: a tab and its file stay in step. undo, redo and restore-checkpoint save; a tab that a command refreshed
// is not left marked as unsaved; a tab is never saved over a file that is newer or gone.
// Run from the package root:   node test/tab-sync.test.js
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
const json = (r) => { try { return JSON.parse(textOf(r)); } catch (e) { return {}; } };

(async () => {
  const h = createHarness();
  try {
    const file = (name) => path.join(h.root, name);
    const disk = (name) => fs.readFileSync(file(name), 'utf8');
    const write = (name, text) => `node -e "require('fs').writeFileSync('${name}','${text}')"`;
    const run = (command, extra = {}) => h.callTool('run-command', { command, cwd: h.root, ...extra });

    // undo, redo
    const a = h.openEditor(file('a.txt'), 'one\n');
    await h.callTool('write-file', { filePath: file('a.txt'), text: 'two\n', overwrite: true }, a);
    let t = textOf(await h.callTool('undo', {}, a));
    ok('1 undo is saved', disk('a.txt') === 'one\n' && !a.isModified() && /Undo completed/.test(t) && !/NOT SAVED/.test(t), t);
    t = textOf(await h.callTool('redo', {}, a));
    ok('2 redo is saved', disk('a.txt') === 'two\n' && !a.isModified() && /Redo completed/.test(t), t);
    const realSave = a.getBuffer().save;
    a.getBuffer().save = () => Promise.reject(new Error('EACCES, open a.txt'));
    t = textOf(await h.callTool('undo', {}, a));
    ok('3 a save that fails is said', /NOT SAVED/.test(t) && /EACCES/.test(t), t);
    a.getBuffer().save = realSave;
    await h.callTool('redo', {}, a);
    fs.writeFileSync(file('a.txt'), 'from outside\n');
    t = textOf(await h.callTool('undo', {}, a));
    ok('4 undo does not write over a newer file', disk('a.txt') === 'from outside\n' && /NOT SAVED/.test(t) && /newer|changed on disk/.test(t), t);

    // restore-checkpoint
    const b = h.openEditor(file('b.txt'), 'first\n');
    await h.callTool('checkpoint', { name: 'cp' }, b);
    await h.callTool('write-file', { filePath: file('b.txt'), text: 'second\n', overwrite: true }, b);
    t = textOf(await h.callTool('restore-checkpoint', { name: 'cp' }, b));
    ok('5 restore-checkpoint is saved', disk('b.txt') === 'first\n' && !b.isModified() && !/NOT SAVED/.test(t), t);
    fs.unlinkSync(file('b.txt'));
    t = textOf(await h.callTool('restore-checkpoint', { name: 'cp' }, b));
    ok('6 and brings back a file that is gone', fs.existsSync(file('b.txt')) && disk('b.txt') === 'first\n', t);

    // a command changes an open file
    const c = h.openEditor(file('c.txt'), 'version 1');
    await h.callTool('read', { filePath: file('c.txt') }, c); // the server now knows the file time
    let r = json(await run(write('c.txt', 'version 2')));
    ok('7 the tab is refreshed and not marked unsaved', c.getText() === 'version 2' && !c.isModified() && (r.reloadedAfterRun || []).includes(c.getPath()), JSON.stringify(r));
    t = textOf(await h.callTool('read', { filePath: file('c.txt') }, c));
    ok('8 the next read has no STALE warning', /version 2/.test(t) && !/STALE/.test(t), t);
    r = json(await run(write('c.txt', 'version 3'), { background: true }));
    await h.callTool('command-status', { jobId: r.jobId, wait: 20000 });
    for (let i = 0; i < 50 && c.getText() !== 'version 3'; i++) await new Promise((res) => setTimeout(res, 20));
    ok('9 the same after a background job', c.getText() === 'version 3' && !c.isModified(), c.getText());

    // the live case of 2026-12-26: old tab text over a newer file
    c.getBuffer().setText('typed in the tab');
    fs.writeFileSync(file('c.txt'), 'newer on disk');
    r = json(await run('echo hi'));
    ok('10 run-command does not save over a newer file', disk('c.txt') === 'newer on disk' && c.getText() === 'typed in the tab', disk('c.txt'));
    ok('11 and says so', (r.notSavedBeforeRun || []).some((f) => f.filePath === c.getPath() && /changed on disk/.test(f.reason)), JSON.stringify(r));
    r = json(await h.callTool('save-all', {}));
    ok('12 nor does save-all', disk('c.txt') === 'newer on disk' && (r.notSaved || []).some((f) => f.filePath === c.getPath()) && !r.saved.includes(c.getPath()), JSON.stringify(r));
    c.getBuffer().setText('newer on disk');
    r = json(await run('echo hi'));
    ok('13 a tab with the same text as the file is only refreshed', !c.isModified() && !(r.notSavedBeforeRun || []).some((f) => f.filePath === c.getPath()), JSON.stringify(r));

    // a file that is gone
    const d = h.openEditor(file('d.txt'), 'x');
    d.getBuffer().setText('edited');
    fs.unlinkSync(file('d.txt'));
    r = json(await run('echo hi'));
    ok('14 run-command does not bring back a deleted file', !fs.existsSync(file('d.txt')) && (r.notSavedBeforeRun || []).some((f) => f.filePath === d.getPath() && /no longer/.test(f.reason)), JSON.stringify(r));
    r = json(await h.callTool('save-all', {}));
    ok('15 nor does save-all', !fs.existsSync(file('d.txt')) && (r.notSaved || []).some((f) => f.filePath === d.getPath()), JSON.stringify(r));

    // still works
    const e = h.openEditor(file('e.txt'), 'x');
    e.getBuffer().setText('edited');
    r = json(await h.callTool('save-all', {}));
    ok('16 save-all saves a normal edit, also after a tab that it cannot save', disk('e.txt') === 'edited' && r.saved.includes(e.getPath()), JSON.stringify(r));
    e.getBuffer().setText('edited again');
    r = json(await run('echo hi'));
    ok('17 so does run-command', disk('e.txt') === 'edited again' && (r.savedBeforeRun || []).includes(e.getPath()), JSON.stringify(r));
    const f = h.openEditor(file('new.txt'));
    f.getBuffer().setText('never saved');
    await h.callTool('save-all', {});
    ok('18 a new file that was never on disk is saved', fs.existsSync(file('new.txt')) && disk('new.txt') === 'never saved');

    // the STALE warning is for text that is not what is on disk
    const s = h.openEditor(file('s.txt'), 'old');
    await h.callTool('read', { filePath: file('s.txt') }, s);
    const later = (n) => { const d = new Date(Date.now() + n * 5000); fs.utimesSync(file('s.txt'), d, d); };
    fs.writeFileSync(file('s.txt'), 'new'); later(1);
    t = textOf(await h.callTool('read', { filePath: file('s.txt') }, s));
    ok('20 a tab that is behind its file is refreshed first', /new/.test(t) && !/STALE/.test(t) && s.getText() === 'new', t);
    fs.writeFileSync(file('s.txt'), 'newest'); later(2);
    await s.getBuffer().reload(); // Pulsar refreshes a tab itself
    t = textOf(await h.callTool('read', { filePath: file('s.txt') }, s));
    ok('21 a tab that is up to date does not', /newest/.test(t) && !/STALE/.test(t), t);
    fs.writeFileSync(file('closed.txt'), 'one');
    await h.callTool('grep-file', { filePath: file('closed.txt'), query: 'o' });
    fs.writeFileSync(file('closed.txt'), 'two');
    { const d = new Date(Date.now() + 5000); fs.utimesSync(file('closed.txt'), d, d); }
    t = textOf(await h.callTool('grep-file', { filePath: file('closed.txt'), query: 'two' }));
    ok('22 nor a closed file, which is read from disk', /two/.test(t) && !/STALE/.test(t), t);

    // typed while the command ran
    const g = h.openEditor(file('g.txt'), 'before');
    const running = run(`node -e "setTimeout(()=>require('fs').writeFileSync('g.txt','by command'),1500)"`);
    await new Promise((res) => setTimeout(res, 900));
    g.getBuffer().setText('typed meanwhile');
    r = json(await running);
    ok('19 text typed while a command ran is kept, and named', g.getText() === 'typed meanwhile' && (r.notReloaded || []).includes(g.getPath()), JSON.stringify(r));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

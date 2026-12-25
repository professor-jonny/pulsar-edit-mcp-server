'use strict';
// XW26 (2026-12-25): list-checkpoints stays short, automatic checkpoints share unchanged text, and restore-checkpoint
// does not write into another file. Run from the package root:   node test/checkpoint-list.test.js
const path = require('path');
const v8 = require('v8');
const vm = require('vm');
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
    const { checkpoints } = require('../lib/mcp-registration');
    const files = [];
    for (let i = 0; i < 30; i++) files.push(h.openEditor(path.join(h.root, `file-${i}.txt`), `text ${i}\nx\n`));
    const list = async (args = {}) => textOf(await h.callTool('list-checkpoints', args));
    const json = (t) => { try { return JSON.parse(t); } catch (e) { return {}; } };

    let t = await list();
    ok('1 none', /"named": ?\[\]/.test(t) && !/automatic/.test(t), t);
    await h.callTool('checkpoint', { name: 'before' }, files[3]);
    const r = await h.callTool('run-command', { command: 'echo hi', cwd: h.root });
    const cp = (textOf(r).match(/_run-command-\d+/) || [])[0];
    ok('2 a command still saves every open file', !!cp && files.every((e) => checkpoints.has(`${cp}:${e.getPath()}`)), cp);
    t = await list();
    let j = json(t);
    ok('3 a named one in full', j.named && j.named.length === 1 && j.named[0].name === 'before' && j.named[0].filePath === files[3].getPath() && j.named[0].lineCount === 3, t);
    ok('4 a command as one entry', j.automatic && j.automatic.length === 1 && j.automatic[0].name === cp && j.automatic[0].files === 30, t);
    ok('5 short', t.length < 900, t.length);
    for (let i = 0; i < 40; i++) for (const e of files) checkpoints.set(`_run-command-${1000 + i}:${e.getPath()}`, { text: 'x', filePath: e.getPath(), savedAt: new Date(i).toISOString() });
    t = await list();
    j = json(t);
    ok('6 the newest ten, and how many more there are', t.length < 2600 && j.automatic.length === 10 && j.olderAutomatic === 31, t.length + ' ' + t.slice(-300));
    t = await list({ name: cp });
    j = json(t);
    ok('7 one command in full, with the names to restore', j.checkpoints && j.checkpoints.length === 30 && j.checkpoints[3].name === `${cp}:${files[3].getPath()}`, t);
    t = await list({ name: 'nope' });
    ok('8 an unknown name says so', /nope/.test(t) && /\u274C/.test(t), t);

    // restore
    files[3].getBuffer().setText('changed\n');
    files[4].getBuffer().setText('other\n');
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false);
    await h.callTool('list-checkpoints', { name: 'nope' });
    t = textOf(await h.callTool('restore-checkpoint', { name: 'before' }, files[4]));
    stats.setStatsPaused(true);
    ok('9a a refusal counts once', stats.editStats.restore_checkpoint.fails.refused === 1 && stats.editStats.list_checkpoints.fails.refused === 1, JSON.stringify([stats.editStats.restore_checkpoint, stats.editStats.list_checkpoints]));
    ok('9 not into another file', files[4].getText() === 'other\n' && /\u274C/.test(t) && t.includes(files[3].getPath()), t);
    t = textOf(await h.callTool('restore-checkpoint', { name: 'before' }, files[3]));
    ok('10 into its own file', files[3].getText() === 'text 3\nx\n', t);
    files[3].getBuffer().setText('changed\n');
    await h.callTool('restore-checkpoint', { name: `${cp}:${files[3].getPath()}` }, files[3]);
    ok('11 an automatic one too', files[3].getText() === 'text 3\nx\n');
    let missing;
    try { missing = textOf(await h.callTool('restore-checkpoint', { name: 'nope' }, files[3])); } catch (e) { missing = e.message; }
    ok('12 the list in the refusal is short', /nope/.test(missing) && /before/.test(missing) && missing.length < 500, missing.length);

    // memory: the text of a file that did not change is kept once
    v8.setFlagsFromString('--expose_gc');
    const collect = vm.runInNewContext('gc');
    const gc = async () => { for (let i = 0; i < 3; i++) { collect(); await new Promise((r) => setTimeout(r, 30)); } }; // buffers go a turn later
    const { addAutomatic } = require('../lib/checkpoint-list');
    const store = new Map();
    const fresh = () => Buffer.alloc(2 * 1024 * 1024, 'a').toString('latin1');
    await gc();
    const before = process.memoryUsage().heapUsed + process.memoryUsage().external;
    for (let i = 0; i < 40; i++) addAutomatic(store, `_run-command-${i}`, 'big.txt', fresh());
    await gc();
    const grown = (process.memoryUsage().heapUsed + process.memoryUsage().external - before) / 1048576;
    ok('13 40 commands with an unchanged 2 MB file take the room of one', store.size === 40 && grown < 12, Math.round(grown) + ' MB');
    addAutomatic(store, '_run-command-99', 'big.txt', 'short');
    const plain = new Map();
    for (let i = 0; i < 10; i++) plain.set(i, fresh());
    await gc();
    ok('13b the measurement sees ten separate copies', (process.memoryUsage().heapUsed + process.memoryUsage().external - before) / 1048576 - grown > 15 && plain.size === 10);
    ok('14 a changed text is its own', store.get('_run-command-99:big.txt').text === 'short' && store.get('_run-command-39:big.txt').text.length === 2 * 1024 * 1024);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

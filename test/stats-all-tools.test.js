'use strict';
// S4, S6 (2026-12-25): every tool shows in the statistics, in the report and in the panel. The tools that never count
// themselves are counted where all calls pass. Run from the package root:   node test/stats-all-tools.test.js
const path = require('path');
const fs = require('fs');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    const { editStats } = stats;
    const { OTHER_TOOLS = [] } = stats;
    const name = (t) => { const k = t.replace(/-/g, '_'); return editStats[k] ? k : 'ghidra_' + k; };
    const tools = h.toolNames();
    const one = (key) => ({ [key]: { hits: 1, fails: {} } });
    const noBlock = tools.filter((t) => !editStats[name(t)]);
    ok('1 every tool has counters', noBlock.length === 0, noBlock.join(' '));
    const unseen = tools.filter((t) => editStats[name(t)] && !stats.buildReport(one(name(t)), 'x')[name(t)]);
    ok('2 and is in the report', unseen.length === 0, unseen.join(' '));
    const panel = fs.readFileSync(path.join(__dirname, '../lib/pulsar-edit-mcp-server.js'), 'utf8');
    const notShown = tools.filter((t) => !panel.includes(`'${name(t)}'`) && !(OTHER_TOOLS.includes(name(t)) && /_otherGroup[\s\S]{0,200}OTHER_TOOLS/.test(panel)));
    ok('3 and in the panel', notShown.length === 0, notShown.join(' '));
    const orphans = Object.keys(editStats).filter((k) => !tools.some((t) => name(t) === k));
    ok('4 no counters without a tool', orphans.length === 0, orphans.join(' '));

    stats.setStatsPaused(false);
    const c = (k) => { const b = editStats[k] || {}; return [b.hits, Object.values(b.fails || {}).reduce((x, y) => x + y, 0), b.exceptions || 0].join('/'); };
    const a = path.join(h.root, 'a.txt');
    fs.writeFileSync(a, 'x\n');
    await h.callTool('list-tools', {});
    ok('5 a call is counted', c('list_tools') === '1/0/0', c('list_tools'));
    await h.callTool('copy-file', { filePath: a, destination: path.join(h.root, 'b.txt'), from: a, to: path.join(h.root, 'b.txt') });
    await h.callTool('batch', { calls: [{ tool: 'list-tools', args: {} }] });
    ok('6 also inside batch', c('list_tools') === '2/0/0', c('list_tools'));
    await h.callTool('restore-checkpoint', { name: 'no such checkpoint' });
    ok('7 a refused call is a fault, not a hit', /^0\/(1\/0|0\/1)$/.test(c('restore_checkpoint')), c('restore_checkpoint'));
    const before = c('read');
    await h.callTool('read', { filePath: a });
    ok('8 a tool that counts itself is counted once', c('read') === `${Number(before.split('/')[0]) + 1}/0/0`, c('read'));
    stats.setStatsPaused(true);
    await h.callTool('list-tools', {});
    ok('9 nothing is counted while the statistics are paused', c('list_tools') === '2/0/0', c('list_tools'));
    stats.setStatsPaused(false);
    ok('10 the group has a total', (stats.buildReport(editStats, 'x')._otherGroup || {}).hits >= 2, JSON.stringify(stats.buildReport(editStats, 'x')._otherGroup));

    // replace-function-body: a wrong scope hint and an ambiguous one have the names that replace uses
    const f = path.join(h.root, 'a.c');
    const ed = h.openEditor(f, 'int a(void)\n{\n\tgo();\n\tgo();\n}\n');
    const r = editStats.replace_function_body.fails;
    const body = 'int a(void)\n{\n}';
    await h.callTool('replace-function-body', { filePath: f, newBody: body, afterString: 'nope' }, ed);
    ok('11 a hint that is not found', r.anchorNotFound === 1 && !('ambiguousHint' in r), JSON.stringify(r));
    await h.callTool('replace-function-body', { filePath: f, newBody: body, afterString: 'go();' }, ed);
    ok('12 a hint that is ambiguous', r.ambiguous === 1 && r.anchorNotFound === 1, JSON.stringify(r));

    // saved totals move to the new names
    const disk = { replace_function_body: { hits: 7, fails: { ambiguousHint: 2, anchorNotFound: 1 } }, get_linter_messages: { hits: 40 }, read: { hits: 5 } };
    if (stats.migrateRenamedKeys) stats.migrateRenamedKeys(disk);
    ok('13 old totals are kept', JSON.stringify(disk) === JSON.stringify({ replace_function_body: { hits: 7, fails: { anchorNotFound: 3 } }, read: { hits: 5 }, get_diagnostics: { hits: 40 } }), JSON.stringify(disk));
    if (stats.migrateRenamedKeys) stats.migrateRenamedKeys(disk);
    ok('14 once', disk.replace_function_body.fails.anchorNotFound === 3 && !!disk.get_diagnostics && disk.get_diagnostics.hits === 40);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

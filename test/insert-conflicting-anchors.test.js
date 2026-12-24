'use strict';
// XW14 (2026-12-24): insert refuses an "after" anchor together with its "before" twin. It used one and
// ignored the other, which once put a block between a function signature and its opening brace.
// Run from the package root:   node test/insert-conflicting-anchors.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const SOURCE = 'int f(void)\n{\n    return 1;\n}\n';

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false); // the harness keeps its stats in a temp folder
    const file = path.join(h.root, 'a.c');
    const ed = h.openEditor(file, SOURCE);
    const run = (args) => h.callTool('insert', { filePath: file, new_str: '/* x */', ...args }, ed);

    const pairs = [
      ['afterString', 'beforeString', 'int f(void)'],
      ['afterContent', 'beforeContent', 'int f(void)'],
      ['afterFunction', 'beforeFunction', 'f'],
      ['afterSymbol', 'beforeSymbol', 'f'],
    ];
    for (const [a, b, value] of pairs) {
      const r = await run({ [a]: value, [b]: value });
      ok(`${a} with ${b} is refused and nothing changes`, r.inserted === false && textOf(r).includes(a) && textOf(r).includes(b) && ed.getText() === SOURCE, textOf(r));
    }
    let r = await run({ scope: { afterString: 'int f(void)', beforeString: '{' } });
    ok('the pair inside scope is refused too', r.inserted === false && ed.getText() === SOURCE, textOf(r));
    r = await run({ afterString: 'int f(void)', beforeString: '{', dryRun: true });
    ok('a dry run is refused as well', r.inserted === false, textOf(r));
    ok('each refusal is counted', stats.editStats.insert.fails.conflictingAnchors === 6, JSON.stringify(stats.editStats.insert.fails));

    r = await run({ beforeString: 'int f(void)' });
    ok('one anchor still inserts', ed.getText() === '/* x */\n' + SOURCE, textOf(r));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// R4g: grep-project has excludeGlob (--exclude) and filesWithoutMatch (-L) (2026-12-24).
// Run from the package root:   node test/grep-project-exclude.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');

(async () => {
  const h = createHarness();
  try {
    h.openEditor(path.join(h.root, 'a.c'), 'needle\n');
    h.openEditor(path.join(h.root, 'b.c'), 'hay\n');
    h.openEditor(path.join(h.root, 'gen', 'c.c'), 'needle\n');
    const grep = async (args) => textOf(await h.callTool('grep-project', { query: 'needle', ...args }));
    const names = (text) => ['a.c', 'b.c', 'c.c'].filter((n) => text.includes(n)).join(',');

    let t = await grep({ filesWithMatches: true });
    ok('1 without the new options nothing changes', names(t) === 'a.c,c.c', t);
    t = await grep({ filesWithMatches: true, excludeGlob: 'gen/**' });
    ok('2 excludeGlob leaves those files out', names(t) === 'a.c', t);
    t = await grep({ excludeGlob: '{gen/**,a.c}' });
    ok('3 excluding every match gives no match', /"matchCount": 0/.test(t), t);
    t = await grep({ filesWithoutMatch: true });
    ok('4 filesWithoutMatch lists the files with no match', names(t) === 'b.c' && /"matchCount": 1/.test(t), t);
    t = await grep({ filesWithoutMatch: true, query: 'absent' });
    ok('5 no file has it: all are listed', names(t) === 'a.c,b.c,c.c', t);
    t = await grep({ filesWithoutMatch: true, filesWithMatches: true });
    ok('6 asking for both lists is refused', /not both/.test(t), t);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// R4g: -m, -c and -B/-A against -C behave like GNU grep (2026-12-24; checked with grep-oracle/grep-diff.js options).
// Run from the package root:   node test/search-options.test.js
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
    const { compilePattern, scanLines } = require('../lib/search-engine');
    const L = ['x', 'a', 'y', 'a', 'z', 'a'];
    const a = compilePattern({ query: 'a' });

    let r = scanLines(L, a, { maxMatches: 0 });
    ok('1 a limit of 0 returns nothing', r.matches.length === 0 && r.matchCount === 0, JSON.stringify(r));
    r = scanLines(L, a, { countOnly: true, maxMatches: 2 });
    ok('2 countOnly stops at a given limit', r.matchCount === 2, JSON.stringify(r));
    r = scanLines(L, a, { countOnly: true });
    ok('3 countOnly without a limit counts all', r.matchCount === 3, JSON.stringify(r));
    r = scanLines(L, a, { contextLines: 1, before: 0, maxMatches: 1 }).matches[0];
    ok('4 before:0 overrides contextLines', r.before.length === 0 && r.after.length === 1, JSON.stringify(r));
    r = scanLines(L, a, { contextLines: 1, after: 0, maxMatches: 1 }).matches[0];
    ok('5 after:0 overrides contextLines', r.after.length === 0 && r.before.length === 1, JSON.stringify(r));

    const file = path.join(h.root, 'a.txt');
    h.openEditor(file, L.join('\n') + '\n');
    const many = path.join(h.root, 'many.txt');
    h.openEditor(many, 'a\n'.repeat(300));
    const grep = async (tool, args) => textOf(await h.callTool(tool, { query: 'a', ...args }));

    let t = await grep('grep-file', { filePath: file, countOnly: true, maxMatches: 2 });
    ok('6 grep-file countOnly honours maxMatches', /"matchCount":\s*2\b/.test(t), t);
    t = await grep('grep-file', { filePath: many, countOnly: true });
    ok('7 grep-file countOnly is not capped at the default 200', /"matchCount":\s*300\b/.test(t), t);
    t = await grep('grep-project', { glob: '**/many.txt', countOnly: true });
    ok('8 grep-project countOnly is not capped either', /"matchCount":\s*300\b/.test(t), t);
    t = await grep('grep-file', { filePath: file, contextLines: 1, before: 0, maxMatches: 1 });
    ok('9 grep-file before:0 with contextLines', /"before":\s*\[\]/.test(t), t);
    t = await grep('grep-file', { filePath: file, maxMatches: 0 });
    ok('10 a limit of 0 does not claim that nothing matched', !/nothing matched/.test(t), t);
    t = await grep('grep-project', { glob: '**/many.txt', maxMatches: 0 });
    ok('11 the same in grep-project', !/nothing matched/.test(t) && /"matches":\s*\[\]/.test(t), t);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// S5 (2026-12-24): insert, replace and sed count the hint modifiers they accept in hintsUsed.
// Run from the package root:   node test/hint-modifier-stats.test.js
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
    const used = (tool) => stats.editStats[tool].hintsUsed;
    const seen = (tool, keys) => keys.every((k) => used(tool)[k] === 1);

    let r = await h.callTool('insert', { filePath: file, new_str: '/* x */', afterString: 'int f(void)', hintRadius: 5, fuzzyWhitespace: true, fuzzyContent: true, ifdefEdge: 'open', dryRun: true }, ed);
    ok('1 insert counts hintRadius, fuzzyWhitespace, fuzzyContent, ifdefEdge', seen('insert', ['hintRadius', 'fuzzyWhitespace', 'fuzzyContent', 'ifdefEdge']), textOf(r) + JSON.stringify(used('insert')));

    r = await h.callTool('replace', { filePath: file, old_str: '    return 1;', new_str: '    return 2;', afterString: '{', hintRadius: 5, fuzzyContent: true, fuzzyWhitespace: true, ifdefEdge: 'open', dryRun: true }, ed);
    ok('2 replace counts them, each once', seen('replace', ['hintRadius', 'fuzzyWhitespace', 'fuzzyContent', 'ifdefEdge']), textOf(r) + JSON.stringify(used('replace')));

    r = await h.callTool('sed', { filePath: file, expression: 's/1/3/', afterString: '{', hintRadius: 5, fuzzyWhitespace: true, ifdefEdge: 'open', dryRun: true }, ed);
    ok('3 sed counts them', seen('sed', ['hintRadius', 'fuzzyWhitespace', 'ifdefEdge']), textOf(r) + JSON.stringify(used('sed')));

    r = await h.callTool('insert', { filePath: file, new_str: '/* y */', endOfFile: true }, ed);
    ok('4 a modifier that was not given is not counted', used('insert').hintRadius === 1 && used('insert').fuzzyWhitespace === 1, JSON.stringify(used('insert')));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

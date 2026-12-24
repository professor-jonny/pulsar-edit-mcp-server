'use strict';
// 2026-12-25, found live: verify-file said "linter: ok" for a C file that no linter had checked (linter-gcc only looks at
// the active tab). The linters that cover the language are now looked up, and a file without one is NOT CHECKED.
// Run from the package root:   node test/lint-coverage.test.js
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
  const saved = { get: atom.packages.getActivePackage, hub: atom.packages.serviceHub };
  try {
    let messages = [], ran = true;
    atom.packages.getActivePackage = (name) => (name === 'linter-bundle' ? { mainModule: {
      provideMcpTools: () => [{ name: 'GetLinterMessages', execute: () => ({ messages }) }], lintEditor: async () => ran, lintBuffer: async () => ran,
    } } : null);
    const eslint = { name: 'ESLint', grammarScopes: ['source.js'] };
    const hub = (list) => { atom.packages.serviceHub = { consume: (key, range, cb) => { if (key === 'linter') list.forEach((p) => cb(p)); return { dispose() {} }; } }; };
    const file = (name, scopeName) => {
      const ed = h.openEditor(path.join(h.root, name), 'int a;\n');
      ed.getGrammar = () => ({ scopeName });
      return ed;
    };
    const c = file('a.c', 'source.c'), js = file('a.js', 'source.js');
    const verify = async (ed) => { const t = textOf(await h.callTool('verify-file', { filePath: ed.getPath(), since: 'none' }, ed)); return (/^  linter.*$/m.exec(t) || [t])[0]; };

    hub([eslint]);
    let t = await verify(c);
    ok('1 no linter for the language: not checked', /linter: NOT CHECKED \(no linter covers this language/.test(t), t);
    t = await verify(js);
    ok('2 a linter that covers it is named', /linter \(ESLint\): ok/.test(t), t);
    hub([[eslint, { name: 'Any', grammarScopes: ['*'] }]]);
    t = await verify(c);
    ok('3 a linter for every language counts, also from a list', /linter \(Any\): ok/.test(t), t);
    hub([eslint]);
    messages = [{ severity: 'warning', excerpt: 'from the open tab', range: { start: { row: 0, column: 0 } } }];
    t = await verify(c);
    ok('4 messages are shown whoever made them', /1 warning/.test(t), t);
    messages = []; ran = false;
    t = await verify(js);
    ok('5 a pass that linter-bundle skipped is not ok', /NOT CHECKED \(linter-bundle skipped it/.test(t), t);
    ran = true;
    atom.packages.serviceHub = undefined;
    t = await verify(js);
    ok('6 the linters cannot be listed: says so', /linter \(linters not known\): ok/.test(t), t);
  } finally {
    atom.packages.getActivePackage = saved.get;
    atom.packages.serviceHub = saved.hub;
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

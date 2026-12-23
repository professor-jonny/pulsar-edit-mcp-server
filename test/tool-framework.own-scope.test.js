'use strict';
// Bug (2026-12-24): tools with their own string `scope` were refused by the position-hint check of the XW23 `scope` object.
// Run from the package root:   node test/tool-framework.own-scope.test.js

const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

(async () => {
  const h = createHarness();
  const text = (r) => r.content.map(c => c.text).join('\n');
  const refused = (r) => /scope must be an object/.test(text(r));
  try {
    const file = path.join(h.root, 'a.js');
    h.openEditor(file, 'function f() {\n  return 1;\n}\n');

    let r = await h.callTool('get-diagnostics', { scope: 'project' });
    ok('1 get-diagnostics takes scope:project', !refused(r), text(r));
    r = await h.callTool('get-edit-stats', { scope: 'lifetime' });
    ok('2 get-edit-stats takes scope:lifetime', !refused(r) && /lifetime/.test(text(r)), text(r).slice(0, 200));
    r = await h.callTool('get-compiler-diagnostics', { filePath: file, scope: 'file' });
    ok('3 get-compiler-diagnostics takes scope:file', !refused(r), text(r));

    // the tools that declare the scope object still check it
    r = await h.callTool('replace', { filePath: file, old_str: '  return 1;', new_str: '  return 2;', scope: { nonsense: 'x' } });
    ok('4 replace still refuses an unknown scope key', /unknown key/.test(text(r)), text(r));
    r = await h.callTool('replace', { filePath: file, old_str: '  return 1;', new_str: '  return 2;', scope: { afterString: 'function f' } });
    ok('5 replace still takes a scope object', /return 2/.test(h.openEditor(file).getText()), text(r));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

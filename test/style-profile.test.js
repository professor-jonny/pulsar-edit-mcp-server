'use strict';
// XW6 (2026-12-26): no kernel style warnings after an edit in a project whose C files are indented with spaces.
// Run from the package root:   node test/style-profile.test.js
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
const code = (indent, name) => `int ${name}(void)\n{\n` + Array.from({ length: 30 }, (_, i) => `${indent}call(${i});\n`).join('') + '}\n';

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    const checked = () => stats.styleStats._totalCHEdits;
    const put = (name, text) => { const p = path.join(h.root, name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); return p; };
    const edit = async (p, old_str, new_str) => textOf(await h.callTool('replace', { filePath: p, old_str, new_str }, h.openEditor(p)));

    // a project indented with spaces
    const s = put('spaces/a.c', code('    ', 'a'));
    put('spaces/b.c', code('    ', 'b'));
    let before = checked();
    let t = await edit(s, '    call(3);', '    call(33);');
    ok('1 the edit is made', /call\(33\)/.test(fs.readFileSync(s, 'utf8')), t);
    ok('2 no style warnings', !/style/i.test(t), t);
    ok('3 and it is not counted as a checked edit', checked() === before, checked() - before);
    const fresh = path.join(h.root, 'spaces', 'new.c');
    t = textOf(await h.callTool('write-file', { filePath: fresh, text: code('    ', 'n') }));
    ok('4 nor for a new file there', fs.existsSync(fresh) && !/indentation/i.test(t), t);

    // a project indented with tabs
    const k = put('tabs/a.c', code('\t', 'a'));
    put('tabs/b.c', code('\t', 'b'));
    before = checked();
    t = await edit(k, '\tcall(3);', '    call(33);');
    ok('5 spaces in a tab project are still reported', /indentation/i.test(t), t);
    ok('6 and counted', checked() === before + 1);
    const bad = path.join(h.root, 'tabs', 'new.c');
    t = textOf(await h.callTool('write-file', { filePath: bad, text: code('    ', 'n') }));
    ok('7 also a whole new file with spaces', /indentation/i.test(t), t);

    // no evidence either way: as before
    const lone = path.join(h.root, 'lone', 'x.c');
    t = textOf(await h.callTool('write-file', { filePath: lone, text: code('    ', 'n') }));
    ok('8 the first C file of a folder is checked', /indentation/i.test(t), t);

    // comments continued with a star are not evidence
    const doc = Array.from({ length: 60 }, () => ' * text').join('\n');
    const c = put('docs/a.c', `/*\n${doc}\n */\n` + code('\t', 'a').replace(/(\tcall\(\d+\);\n){20}/, ''));
    t = await edit(c, '\tcall(25);', '    call(33);');
    ok('9 block comments do not make it a project with spaces', /indentation/i.test(t), t);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

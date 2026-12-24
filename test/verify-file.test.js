'use strict';
// G7 tier 3 (2026-12-25): the verify-file tool, lib/verify-file.js and lib/compiler-check.js.
// Run from the package root:   node test/verify-file.test.js      The parts that need git or gcc are skipped without them.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');

(async () => {
  const h = createHarness();
  const { parseLine, findCompiler } = require('../lib/compiler-check');
  const { buildReport } = require('../lib/verify-file');
  try {
    // --- the compiler's messages
    let m = parseLine('a.c:1:10: fatal error: nope.h: No such file or directory', 'gcc');
    ok('1 gcc: a fatal error is an error', m && m.severity === 'error' && m.line === 1 && /nope\.h/.test(m.message), JSON.stringify(m));
    m = parseLine("a.c(1): fatal error C1083: Cannot open include file: 'nope.h'", 'cl');
    ok('2 cl: the same', m && m.severity === 'error' && m.line === 1, JSON.stringify(m));
    m = parseLine('C:\\x\\a.c:3:5: warning: unused variable', 'gcc');
    ok('3 a Windows path and a warning', m && m.severity === 'warning' && m.line === 3 && m.file === 'C:\\x\\a.c', JSON.stringify(m));

    // --- the report
    const it = (severity, line, message) => ({ severity, line, col: 1, message });
    const B = 'int a;\nint b;\nint c;\nint d;\nint e;\nint f;\n';
    const report = (over) => buildReport({ filePath: 'a.c', text: B, base: { label: 'git HEAD', text: B }, rows: [1], compiler: { by: 'gcc', items: [] }, lint: { items: [] }, style: null, ...over });
    let r = report({});
    ok('4 all clean', r.problems === 0 && /no problems found \(compared with git HEAD: 1 line changed\)/.test(r.text), r.text);
    r = report({ compiler: { by: 'gcc', items: [it('warning', 2, 'near'), it('warning', 6, 'far'), it('error', 6, 'broken')] } });
    ok('5 an old warning is only counted, an error anywhere is shown', r.problems === 2 && /near/.test(r.text) && !/far/.test(r.text) && /broken/.test(r.text) && /1 older not shown/.test(r.text), r.text);
    r = report({ compiler: { why: 'no C compiler found' }, lint: { why: 'linter-bundle is not active' } });
    ok('6 a check that did not run is named, not called ok', r.problems === 0 && /not checked: compiler, linter/.test(r.text) && /compiler: NOT CHECKED \(no C compiler found\)/.test(r.text), r.text);
    r = report({ filePath: 'a.txt', compiler: { why: 'x' }, lint: { why: 'y' } });
    ok('7 nothing ran: not verified', /NOT VERIFIED/.test(r.text) && !/no problems/.test(r.text), r.text);
    r = report({ text: B + 'void g(void) {\n' });
    ok('8 a brace lost by the edit is a problem', r.problems === 1 && /structure: braces \+1/.test(r.text), r.text);
    r = report({ text: B + '{\n', base: { label: 'git HEAD', text: B + '{\n' } });
    ok('9 one that was there before is not', r.problems === 0 && /was there before/.test(r.text), r.text);
    r = report({ base: { why: 'no git' }, rows: null, compiler: { by: 'gcc', items: [it('warning', 6, 'far')] } });
    ok('10 without a base everything counts, and the reply says so', r.problems === 1 && /the whole file: no git/.test(r.text), r.text);
    r = report({ compiler: { by: 'gcc', items: [it('warning', 2, 'same')] }, lint: { items: [it('warning', 2, 'same')] } });
    ok('11 a message from both the compiler and the linter counts once', r.problems === 1, r.text);
    r = report({ style: { items: [{ line: 2, message: 'tabs' }, { line: 6, message: 'old style' }] } });
    ok('12 style remarks are shown but not counted', r.problems === 0 && /1 remark on changed lines, not counted/.test(r.text) && /tabs/.test(r.text) && !/old style/.test(r.text), r.text);
    r = report({ compiler: { by: 'gcc', items: Array.from({ length: 30 }, (_, i) => it('error', i + 1, 'e'.repeat(500))) } });
    ok('13 a long list is cut', r.problems === 30 && /and 20 more/.test(r.text) && r.text.length < 2600, r.text.length);

    // --- the tool
    const file = path.join(h.root, 'a.c');
    const GOOD = 'int one(void)\n{\n\treturn 1;\n}\n';
    fs.writeFileSync(file, GOOD);
    let t = textOf(await h.callTool('verify-file', { filePath: file, since: 'no-such-checkpoint' }));
    ok('14 an unknown checkpoint is refused', /no-such-checkpoint/.test(t) && !/no problems/.test(t), t);
    t = textOf(await h.callTool('verify-file', { filePath: path.join(h.root, 'gone.c') }));
    ok('15 a missing file is refused', /cannot read|could not load/i.test(t), t);
    t = textOf(await h.callTool('verify-file', { filePath: file, since: 'none' }));
    ok('16 since none: the whole file, linter named as not checked', /the whole file/.test(t) && /linter: NOT CHECKED/.test(t), t);

    const gcc = await findCompiler();
    if (gcc) {
      fs.writeFileSync(path.join(h.root, 'miss.c'), '#include "nope.h"\nint x;\n');
      const d = JSON.parse(textOf(await h.callTool('get-compiler-diagnostics', { filePath: path.join(h.root, 'miss.c') })));
      ok('17 get-compiler-diagnostics reports a missing header', d.total >= 1 && /nope\.h/.test(JSON.stringify(d.diagnostics)), JSON.stringify(d));
      t = textOf(await h.callTool('verify-file', { filePath: path.join(h.root, 'miss.c'), since: 'none' }));
      ok('18 and so does verify-file', /1 problem/.test(t) && /nope\.h/.test(t), t);
      t = textOf(await h.callTool('verify-file', { filePath: file, since: 'none', compilerOptions: '--no-such-option' }));
      ok('19 a compiler that fails for another reason is not clean', !/no problems/.test(t) && /no-such-option/.test(t), t);
    } else console.log('SKIP 17-19: no compiler');

    let git = null;
    try { git = require('../lib/git-checkpoint').findGit(); } catch (_) {}
    if (git) {
      const repo = path.join(h.root, 'repo');
      fs.mkdirSync(repo);
      const g = (...a) => execFileSync(git, ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { stdio: 'pipe', windowsHide: true });
      g('init', '-q');
      const f = path.join(repo, 'b.c');
      fs.writeFileSync(f, GOOD.replace(/\n/g, '\r\n'));
      g('add', '.'); g('commit', '-q', '-m', 'x');
      t = textOf(await h.callTool('verify-file', { filePath: f }));
      ok('20 git HEAD is the default base', /compared with git HEAD: nothing changed/.test(t), t);
      fs.writeFileSync(f, GOOD + 'int two(void)\n{\n\tif (1) {\n\treturn 2;\n}\n');
      t = textOf(await h.callTool('verify-file', { filePath: f }));
      ok('21 line ends alone are no change; the lost brace is found', /compared with git HEAD: 5 lines changed/.test(t) && /structure: braces \+1/.test(t), t);
      fs.writeFileSync(path.join(repo, 'new.c'), GOOD);
      t = textOf(await h.callTool('verify-file', { filePath: path.join(repo, 'new.c') }));
      ok('22 a file that is not committed yet counts as all new', /not in git HEAD yet/.test(t), t);
    } else console.log('SKIP 20-22: no git');
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

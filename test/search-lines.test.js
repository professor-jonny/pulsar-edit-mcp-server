'use strict';
// R4g: the newline that ends a file does not start another line, as GNU grep (2026-12-24).
// Run from the package root:   node test/search-lines.test.js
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
    const open = (name, text) => { const f = path.join(h.root, name); h.openEditor(f, text); return f; };
    const grep = async (tool, args) => textOf(await h.callTool(tool, args));
    const lf = open('lf.txt', 'a\nb\n');
    const crlf = open('crlf.txt', 'a\r\nb\r\n');
    const blank = open('blank.txt', 'a\n\n');
    const empty = open('empty.txt', '');

    let t = await grep('grep-file', { filePath: lf, query: '^$', regex: true });
    ok('1 ^$ finds nothing after the last newline', /"matchCount":\s*0\b/.test(t), t);
    t = await grep('grep-file', { filePath: crlf, query: '^$', regex: true });
    ok('2 the same with CRLF', /"matchCount":\s*0\b/.test(t), t);
    t = await grep('grep-file', { filePath: lf, query: 'a', invertMatch: true, countOnly: true });
    ok('3 -c -v counts only real lines', /"matchCount":\s*1\b/.test(t), t);
    t = await grep('grep-file', { filePath: lf, query: 'b', contextLines: 2 });
    ok('4 no empty context line after the last line', /"after":\s*\[\]/.test(t), t);
    t = await grep('grep-file', { filePath: blank, query: '^$', regex: true });
    ok('5 a real empty last line is still found', /"matchCount":\s*1\b/.test(t) && /"line":\s*2\b/.test(t), t);
    t = await grep('grep-file', { filePath: empty, query: 'a', invertMatch: true, countOnly: true });
    ok('6 an empty file has no lines', /"matchCount":\s*0\b/.test(t), t);
    t = await grep('grep-project', { glob: '**/lf.txt', query: '^$', regex: true, countOnly: true });
    ok('7 grep-project counts no phantom line', /"matchCount":\s*0\b/.test(t), t);
    t = await grep('grep-project', { glob: '**/lf.txt', query: '^$', regex: true, filesWithMatches: true });
    ok('8 grep-project -l does not list a file for the phantom line', !/lf\.txt/.test(t), t);
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// XW2 (2026-12-24): get-file-summary and the repo map's health line report the line-ending mix with counts.
// Run from the package root:   node test/line-endings-report.test.js
const fs = require('fs');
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
    const { describeLineEndings } = require('../lib/repo-map');
    const say = typeof describeLineEndings === 'function' ? describeLineEndings : () => null;
    ok('1 LF only', say('a\nb\n') === 'LF 2', say('a\nb\n'));
    ok('2 CRLF only', say('a\r\nb\r\n') === 'CRLF 2', say('a\r\nb\r\n'));
    ok('3 mixed names both and the majority', say('a\nb\nc\r\n') === 'LF 2, CRLF 1 (mostly LF)', say('a\nb\nc\r\n'));
    ok('4 mostly CRLF', say('a\r\nb\r\nc\n') === 'LF 1, CRLF 2 (mostly CRLF)', say('a\r\nb\r\nc\n'));
    ok('5 a tie has no majority', say('a\nb\r\n') === 'LF 1, CRLF 1 (even)', say('a\nb\r\n'));
    ok('6 a lone CR is counted', say('a\rb\n') === 'LF 1, CR 1 (even)', say('a\rb\n'));
    ok('7 no line break', say('abc') === 'none' && say('') === 'none');

    const file = path.join(h.root, 'mix.c');
    fs.writeFileSync(file, 'int a(void)\n{\n}\r\n', 'utf8');
    const summary = textOf(await h.callTool('get-file-summary', { filePath: file }));
    ok('8 get-file-summary reports the mix', summary.includes('"lineEndings": "LF 2, CRLF 1 (mostly LF)"'), summary);

    const reg = fs.readFileSync(path.join(__dirname, '..', 'lib', 'mcp-registration.js'), 'utf8');
    ok('9 the repo map health line uses the same wording', reg.includes("flags.push('[endings: ' + describeLineEndings(txt) + ']')") && !reg.includes("'[crlf x'"));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// H11: run-command and non-ASCII text (2026-12-25). PowerShell 5.1 prints in the console code page and writes files as
// ANSI or UTF-16: the output is fixed, a damaged file is reported.
// Run from the package root:   node test/shell-encoding.test.js
const fs = require('fs');
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const WIN = process.platform === 'win32';

(async () => {
  const h = createHarness();
  try {
    let enc = {};
    try { enc = require('../lib/shell-encoding'); } catch (_) { /* red before it exists */ }
    const damage = (b) => (enc.damage ? enc.damage(Buffer.from(b)) : 'missing');
    const writes = (c) => enc.writesFiles && enc.writesFiles(c);

    ok('1 good UTF-8 and plain ASCII are not reported', damage('a \u2014 \u00e9') === null && damage('abc') === null && damage('') === null);
    ok('2 ANSI bytes', /not valid UTF-8/.test(damage([0x61, 0x97, 0xe9])));
    ok('3 UTF-16', /UTF-16/.test(damage([0xff, 0xfe, 0x14, 0x20])));
    ok('4 text decoded wrongly and saved again', /garbled/.test(damage('\u00e2\u20ac\u201d')) && /garbled/.test(damage('caf\u00c3\u00a9')) && /garbled/.test(damage('x\ufffd')));
    ok('5 a BOM', /BOM/.test(damage([0xef, 0xbb, 0xbf, 0x61])));
    ok('6 binary content is left alone', damage([0x4d, 0x5a, 0x00, 0x97]) === null);
    ok('7 commands that write files', ['a | Set-Content b', 'x > y.txt', 'x >> y', 'Out-File z', '[IO.File]::WriteAllText($a,$b)'].every(writes));
    ok('8 commands that do not', ['node a.js 2>&1', 'git log 2>$null', "node -e 'x=>1'", 'gcc a.c'].every((c) => !writes(c)));

    if (WIN) {
      const run = async (command, extra = {}) => JSON.parse(textOf(await h.callTool('run-command', { command, cwd: h.root, showOutput: false, ...extra })));
      const chars = '$s=[string][char]0x2014+[char]0xE9;';
      let r = await run(chars + '$s');
      ok('9 PowerShell output keeps non-ASCII characters', r.stdout === '\u2014\u00e9', JSON.stringify(r.stdout));
      ok('10 the reply shows the command as it was given', r.command === chars + '$s', r.command);
      const job = await run(chars + '$s', { background: true });
      const st = JSON.parse(textOf(await h.callTool('command-status', { jobId: job.jobId, wait: 20000 })));
      ok('11 the same for a background job', st.stdout.trim() === '\u2014\u00e9' && st.command === chars + '$s', JSON.stringify(st));
      r = await run('node -e "process.stdout.write(Buffer.from([0xe2]));setTimeout(()=>process.stdout.write(Buffer.from([0x80,0x94])),300)"');
      ok('12 a character split over two chunks stays whole', r.stdout === '\u2014', JSON.stringify(r.stdout));
      r = await run('exit 7');
      ok('13 the exit code is kept', r.exitCode === 7, r.exitCode);
      r = await run('using namespace System.Text\n[Encoding]::UTF8.CodePage');
      ok('14 a script that must start with using still runs', r.stdout === '65001', JSON.stringify(r));

      r = await run(chars + '$s | Set-Content bad.txt; "plain" | Set-Content good.txt');
      const w = r.encodingWarning || {};
      ok('15 a damaged file is named, a good one is not', JSON.stringify(w).includes('bad.txt') && !JSON.stringify(w).includes('good.txt'), JSON.stringify(r));
      ok('16 the reply says what to use instead', /replace|write-file/.test(w.fix || ''), JSON.stringify(w));
      fs.writeFileSync(path.join(h.root, 'latin.txt'), Buffer.from([0xe9]));
      r = await run('(Get-Item latin.txt).LastWriteTime = Get-Date');
      ok('17 no warning for a command that writes no text', r.encodingWarning === undefined, JSON.stringify(r));
    }
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

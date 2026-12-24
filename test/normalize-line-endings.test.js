'use strict';
// XW3 (2026-12-24): normalize-line-endings rewrites a file to LF or CRLF; dryRun only counts.
// Run from the package root:   node test/normalize-line-endings.test.js
const fs = require('fs');
const path = require('path');
const { createHarness } = require('./harness');
const { planLineEndings } = require('../lib/line-endings');
const { TOOL_CATALOGUE } = require('../lib/tool-catalogue');
const { WRITE_TOOLS } = require('../lib/utf8-guard');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const mixed = 'a\r\nb\nc\rd\n';

let p = planLineEndings(mixed, 'lf');
ok('1 to LF: two endings change, the counts are reported', p.text === 'a\nb\nc\nd\n' && p.changed === 2 && p.before.crlf === 1 && p.before.lf === 2 && p.before.cr === 1, JSON.stringify(p));
p = planLineEndings(mixed, 'crlf');
ok('2 to CRLF: three endings change', p.text === 'a\r\nb\r\nc\r\nd\r\n' && p.changed === 3, JSON.stringify(p));
ok('3 a NUL byte is refused', planLineEndings('a\0\r\n', 'lf').binary === true);

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false); // the harness keeps its stats in a temp folder
    const file = (name, text) => { const f = path.join(h.root, name); fs.writeFileSync(f, text); return f; };
    const call = (filePath, extra) => h.callTool('normalize-line-endings', { filePath, ...extra });

    let f = file('a.txt', mixed);
    let r = textOf(await call(f, { to: 'lf', dryRun: true }));
    ok('4 dryRun counts and writes nothing', /2 line ending\(s\) would change/.test(r) && fs.readFileSync(f, 'utf8') === mixed, r);
    r = textOf(await call(f, { to: 'lf' }));
    ok('5 the file is rewritten and saved', fs.readFileSync(f, 'utf8') === 'a\nb\nc\nd\n', r);
    ok('6 it counts as a hit', stats.editStats.normalize_line_endings.hits === 1);
    r = textOf(await call(f, { to: 'lf' }));
    ok('7 nothing to do says so', /already LF/.test(r), r);
    f = file('b.bin', 'x\0y\r\n');
    r = textOf(await call(f, { to: 'lf' }));
    ok('8 binary content is refused and left alone', /binary/.test(r) && fs.readFileSync(f, 'utf8') === 'x\0y\r\n' && stats.editStats.normalize_line_endings.fails.binary === 1, r);

    const entry = TOOL_CATALOGUE.find((t) => t.name === 'normalize-line-endings');
    ok('9 it is in the off-by-default fileAdmin group', !!entry && entry.group === 'fileAdmin');
    ok('10 it gets the UTF-8 refusal of write tools', WRITE_TOOLS.has('normalize-line-endings'));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

'use strict';
// R4g: grep-project names a binary file (one with a NUL) that matches, as GNU grep, and lists no lines of it (2026-12-24).
// Run from the package root:   node test/grep-project-binary.test.js
const fs = require('fs');
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 500));
}

(async () => {
  const h = createHarness();
  try {
    fs.writeFileSync(path.join(h.root, 'data.xyz'), Buffer.from('needle\0junk\nneedle\n'));
    fs.writeFileSync(path.join(h.root, 'other.xyz'), Buffer.from('none\0here\n'));
    fs.writeFileSync(path.join(h.root, 'plain.txt'), 'a needle\n');
    const raw = async (args) => (await h.callTool('grep-project', args)).content.map((c) => c.text).join('\n');
    const grep = async (args) => { const t = await raw(args); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); };
    const names = (list) => (list || []).map((f) => path.basename(f)).join();

    let r = await grep({ query: 'needle' });
    ok('1 only the text file gives lines', r.matchCount === 1 && names(r.matches.map((m) => m.filePath)) === 'plain.txt', JSON.stringify(r));
    ok('2 the matching binary file is named, the other is not', names(r.binaryFilesMatched) === 'data.xyz', JSON.stringify(r));
    r = await grep({ query: 'needle', glob: '**/*.xyz' });
    ok('3 a match in binary files only is not reported as no match', names(r.binaryFilesMatched) === 'data.xyz' && r.matches.length === 0 && !r.hint, JSON.stringify(r));
    r = await grep({ query: 'needle', countOnly: true });
    ok('4 countOnly still counts them, as grep -c', r.matchCount === 3, JSON.stringify(r));
    r = await grep({ query: 'needle', filesWithMatches: true });
    ok('5 filesWithMatches still lists them, as grep -l', /data\.xyz/.test(names(r.files)) && /plain\.txt/.test(names(r.files)), JSON.stringify(r));
    r = await grep({ query: 'a needle' });
    ok('6 no extra field when no binary file matches', r.matchCount === 1 && !('binaryFilesMatched' in r), JSON.stringify(r));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

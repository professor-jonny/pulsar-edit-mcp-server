'use strict';
// XW4: the server's own session folder (stats, fault log, notes) is not a file the command changed (2026-12-24).
// Run from the package root:   node test/shell-edits-skip.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}

(async () => {
  require('./atom-shim').install();
  const { snapshot, changedSince } = require('../lib/shell-edits');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-shell-edits-'));
  try {
    const own = path.join(root, 'session');
    fs.mkdirSync(path.join(own, 'notes'), { recursive: true });
    fs.mkdirSync(path.join(root, 'session-data'));
    const before = await snapshot(root, [own]);
    fs.writeFileSync(path.join(own, 'session-stats.json'), '{}');
    fs.writeFileSync(path.join(own, 'notes', 'n.ndjson'), 'x');
    fs.writeFileSync(path.join(root, 'session-data', 'd.txt'), 'x');
    const changes = await changedSince(before);
    ok('1 files in the skipped folder are not counted', changes && !changes.files.some(f => f.startsWith('session/')), JSON.stringify(changes));
    ok('2 a folder that only starts with the same name still counts', changes && changes.count === 1 && changes.files[0] === 'session-data/d.txt', JSON.stringify(changes));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

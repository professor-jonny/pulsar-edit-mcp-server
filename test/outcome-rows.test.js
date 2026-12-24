'use strict';
// XW4: the run-command row of the stats panel shows files changed by shell commands, and test runs (2026-12-25).
// Run from the package root:   node test/outcome-rows.test.js
const fs = require('fs');
const path = require('path');
require('./atom-shim').install();
const stats = require('../lib/edit-stats');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}
const rows = (o) => (stats.outcomeRows ? stats.outcomeRows(o) : ['missing']).join('|');

ok('1 files changed through the shell', rows({ testsPassed: 0, testsFailed: 0, commandsThatChangedFiles: 3, filesChanged: 12 }) === 'files changed by shell commands: 12 (3 commands)', rows({ commandsThatChangedFiles: 3, filesChanged: 12 }));
ok('2 one command is not plural', rows({ commandsThatChangedFiles: 1, filesChanged: 1 }) === 'files changed by shell commands: 1 (1 command)');
ok('3 test runs', rows({ testsPassed: 5, testsFailed: 2, commandsThatChangedFiles: 0, filesChanged: 0 }) === 'test runs: 5 passed, 2 failed');
ok('4 nothing to show, no row', rows({ testsPassed: 0, testsFailed: 0, commandsThatChangedFiles: 0, filesChanged: 0 }) === '' && rows(undefined) === '');
const panel = fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8');
ok('5 the panel uses them', /rows\.push\(\.\.\.outcomeRows\(t\.outcomes\)\)/.test(panel) && /\{ initStats, outcomeRows \} = require\('\.\/edit-stats'\)/.test(panel));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

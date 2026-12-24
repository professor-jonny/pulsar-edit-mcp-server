'use strict';
// S7 (2026-12-24): the server reloads only some of its modules when a new client connects. If any other
// module has changed on disk, reloading would mix new and old code, so the reload is skipped.
// Run from the package root:   node test/reload-guard.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

const { snapshot, staleModules } = require('../lib/reload-guard');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-reload-'));
const put = (name, when) => {
  const f = path.join(dir, name);
  fs.writeFileSync(f, '//\n');
  fs.utimesSync(f, when, when);
};
const t0 = new Date('2026-01-01T00:00:00Z'), t1 = new Date('2026-01-02T00:00:00Z');
for (const n of ['mcp-registration.js', 'tool-framework.js', 'edit-stats.js', 'pulsar-edit-mcp-server.js', 'notes.txt']) put(n, t0);
const snap = snapshot(dir);
const stale = () => staleModules(dir, snap, ['mcp-registration.js', 'tool-framework.js'], ['pulsar-edit-mcp-server.js']).join(',');

ok('nothing changed', stale() === '', stale());
put('mcp-registration.js', t1);
put('tool-framework.js', t1);
ok('a reloaded module may change', stale() === '', stale());
put('pulsar-edit-mcp-server.js', t1);
put('notes.txt', t1);
ok('an ignored file and a non-js file may change', stale() === '', stale());
put('edit-stats.js', t1);
ok('a new time with the same content is not a change', stale() === '', stale());
fs.writeFileSync(path.join(dir, 'edit-stats.js'), '// changed\n');
fs.utimesSync(path.join(dir, 'edit-stats.js'), t0, t0);
ok('a kept module that changed is reported', stale() === 'edit-stats.js', stale());
put('new-one.js', t1);
ok('a new module alone does not block a reload (nothing old is cached for it)', stale() === 'edit-stats.js', stale());

const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8');
const load = src.slice(src.indexOf('function loadMcpModules'), src.indexOf("bust('./lint-helpers.js')"));
ok('loadMcpModules asks the guard before it runs the old deactivate',
  load.indexOf('staleModules(') > 0 && load.indexOf('staleModules(') < load.indexOf('try { mcpDeactivate(); }'));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

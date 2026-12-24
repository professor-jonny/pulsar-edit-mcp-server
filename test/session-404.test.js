'use strict';
// R3f (2026-12-24): an unknown mcp-session-id gets 404 (so the client re-initializes) and a console line;
// a missing one gets 400. Source checks: the routes need Express and Pulsar to run.
// Run from the package root:   node test/session-404.test.js
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
}

const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8').replace(/\r\n/g, '\n');
const between = (s, from, to) => {
  const a = s.indexOf(from);
  if (a < 0) return '';
  const b = s.indexOf(to, a + from.length);
  return s.slice(a, b < 0 ? undefined : b);
};

function checks(s) {
  const post = between(s, "app.post('/mcp'", 'const handleSessionRequest');
  const other = between(s, 'const handleSessionRequest', '\n};');
  return {
    'POST: an unknown session ID gets 404': /\} else if \(sessionId\) \{[\s\S]*?stale session ID rejected \(POST\)[\s\S]*?res\.status\(404\)/.test(post),
    'POST: no session ID gets 400': /\} else \{\s*res\.status\(400\)/.test(post),
    'GET/DELETE: no session ID gets 400': /if \(!sessionId\) \{\s*res\.status\(400\)/.test(other),
    'GET/DELETE: an unknown session ID gets 404': /if \(!transports\[sessionId\]\) \{[\s\S]*?res\.status\(404\)/.test(other),
    'GET/DELETE: the stale ID is logged': /if \(!transports\[sessionId\]\) \{[\s\S]*?console\.log\([^\n]*stale session ID/.test(other),
  };
}

for (const [label, passed] of Object.entries(checks(src))) ok(label, passed);

// Negative control: the behaviour before 2026-11-06 (400 for an unknown ID, no log) must fail.
const old = checks(src.replace(/status\(404\)/g, 'status(400)').replace(/console\.log\([^\n]*stale session ID[^\n]*\n/g, ''));
ok('control: the old code would fail the 404 and log checks',
  !old['POST: an unknown session ID gets 404'] && !old['GET/DELETE: an unknown session ID gets 404'] && !old['GET/DELETE: the stale ID is logged']);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

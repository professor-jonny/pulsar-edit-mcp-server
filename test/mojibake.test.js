'use strict';
// Source files must not hold UTF-8 text that was mis-decoded as Windows-1252 (it shows in tool replies and panels).
// Run from the package root:   node test/mojibake.test.js

const fs = require('fs');
const path = require('path');
const { repair, leftovers } = require('./fix-mojibake');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

// the repair itself: a padlock and a dash damaged, real non-ASCII text untouched
const padlock = '\u00F0\u0178\u201D\u2019';
const dash = '\u00E2\u20AC\u201D';
ok('1 repairs damaged sequences', repair(padlock + ' a ' + dash).text === '\uD83D\uDD12 a \u2014');
ok('2 leaves good text alone', repair('caf\u00E9 \u2014 \u2192 \u274C \u00B5s').count === 0);

const lib = path.join(__dirname, '..', 'lib');
for (const name of fs.readdirSync(lib).filter((f) => f.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(lib, name), 'utf8');
  const n = repair(src).count;
  const left = leftovers(repair(src).text);
  if (n || left.length) ok('lib/' + name + ' has no damaged text', false, n + ' repairable, ' + left.length + ' other line(s)');
  else pass++;
}

const panel = fs.readFileSync(path.join(lib, 'chat-panel.js'), 'utf8');
ok('3 the chat panel tip mentions procedures', /tip\.textContent = '[^\n]*procedures/.test(panel));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

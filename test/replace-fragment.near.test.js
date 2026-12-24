'use strict';
// R2b (2026-12-24): a "fragment not found" refusal says where the nearest text is.
// Run from the package root:   node test/replace-fragment.near.test.js
const { planFragmentReplace } = require('../lib/replace-fragment');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

const lines = ['int total_count = 0;', '    result = Add(total_count,  step);', 'return result;', 'log("done");'];
const msg = (oldStr, extra = {}) => planFragmentReplace({ lines, oldStr, newStr: 'x', ...extra }).message;

let m = msg('log("done")', { startRow: 0, endRow: 1 });
ok('text outside the scope is located', /line 4, outside the scope/.test(m), m);
m = msg('add(total_count, step)');
ok('a case or spacing difference names the line and shows it', /line 2 differs only in case or spacing/.test(m) && m.includes('Add(total_count,  step)'), m);
m = msg('total_count = 1;');
ok('the closest line is offered', /Closest: line 1 /.test(m) && m.includes('int total_count = 0;'), m);
m = msg('zzzz_nothing_like_it');
ok('nothing similar: the plain message only', m === 'replace: fragment not found in scope. Nothing was written.', m);
m = msg('add(total_count, step)');
ok('the refusal still says nothing was written, at the end', m.endsWith('Nothing was written.'), m);
const long = planFragmentReplace({ lines: ['abcdefgh ' + 'q'.repeat(500)], oldStr: 'abcdefgX', newStr: 'x' }).message;
ok('a long line is shortened', long.length < 300, long.length);

m = msg('int total_count = 0;\n    wrong second line');
ok('a multi-line text says only its first line matched', /first line matches line 1; the lines after it differ/.test(m), m);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

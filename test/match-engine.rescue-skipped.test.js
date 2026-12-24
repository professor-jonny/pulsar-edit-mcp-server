'use strict';
// R2g (2026-12-24): with occurrence above 1 the whitespace/unicode rescue is skipped; the refusal says so.
// Run from the package root:   node test/match-engine.rescue-skipped.test.js
const eng = require('../lib/match-engine');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

const lines = ['log("a - b");', 'bar();'];
const ctx = { consec: { count: 1 }, allLines: lines, text: lines.join('\n') };
const scope = { searchStart: 0, searchEnd: 1, scopeLabel: '', _hasScope: false, via: 'none', hints: {} };
const run = (needle, opts) => {
  const match = eng.matchContent(needle, ctx, scope, opts);
  return { match, text: match.matched ? '' : eng.buildFailResponse({ tool: 'replace', ctx, scope, match, needle }).content[0].text };
};
const NOTE = /rescue was not tried because occurrence:2/;

ok('without occurrence the rescue still matches', run('log("a \u2013 b");', {}).match.matched === true);
let r = run('log("a \u2013 b");', { occurrence: 2 });
ok('with occurrence:2 it is refused', r.match.matched === false);
ok('and the refusal says the rescue was not tried', NOTE.test(r.text), r.text);
r = run('zzz_absent();', { occurrence: 2 });
ok('no note when the rescue would have found nothing', !NOTE.test(r.text), r.text);
r = run('log("a \u2013 b");', { occurrence: 2, autoRescue: false });
ok('no note for a caller that never rescues', !NOTE.test(r.text), r.text);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

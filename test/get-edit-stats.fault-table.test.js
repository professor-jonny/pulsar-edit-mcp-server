'use strict';
// S8: get-edit-stats has a table of why edits failed, per reason and per edit tool (2026-12-24).
// Run from the package root:   node test/get-edit-stats.fault-table.test.js

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}
const es = require('../lib/edit-stats');

const stats = {
  replace: { hits: 5, fails: { whitespace: 3, noMatch: 1, comment: 0 } },
  delete:  { hits: 1, fails: { whitespace: 2, anchorNotFound: 4 } },
  replace_all: { hits: 1, fails: { noMatch: 9 } },        // a miss, not a failed edit
  grep_file:   { hits: 1, fails: { noMatch: 7 } },        // a search
};
const r = es.buildReport(stats, 'session');
const t = r._faultTable || {};
const j = JSON.stringify(r._faultTable);

ok('1 one row per reason with a total', t.whitespace && t.whitespace.total === 5, j);
ok('2 each row says which tools', t.whitespace && t.whitespace.replace === 3 && t.whitespace.delete === 2, j);
ok('3 zero counts make no row or column', !('comment' in t) && t.noMatch && !('delete' in t.noMatch), j);
ok('4 search misses and non-edit tools are left out', t.noMatch && t.noMatch.total === 1, j);
ok('5 rows are ordered, biggest first', Object.keys(t).join(',') === 'whitespace,anchorNotFound,noMatch', Object.keys(t).join(','));

const clean = es.buildReport({ replace: { hits: 2, fails: { noMatch: 0 } } }, 'session');
ok('6 no failures: no table', !('_faultTable' in clean), JSON.stringify(clean._faultTable));

const shaped = es.shapeStatsReport({ session: r, lifetime: {} }, {});
ok('7 the compact report keeps the table', JSON.stringify(shaped.session._faultTable) === j, JSON.stringify(shaped.session._faultTable));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

'use strict';
// R2e (2026-12-25): replace counts its position hints with one helper, for whole-line and fragment edits, hit or miss.
// Run from the package root:   node test/replace.hint-counters.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false); // the harness keeps its stats in a temp folder
    const TEXT = ['int a(void)', '{', '\tone();', '\tone();', '}', 'int b(void)', '{', '\ttwo();', '}', ''].join('\n');
    const file = path.join(h.root, 'a.c');
    const ed = h.openEditor(file, TEXT);
    const flat = () => {
      const o = {};
      for (const b of ['hintsSucceeded', 'hintsFailed']) for (const [k, v] of Object.entries(stats.editStats.replace[b])) o[b + '.' + k] = v;
      return o;
    };
    // the counters that a call changed, as "bucket.hint=+n"
    const counted = async (args) => {
      ed.getBuffer().setText(TEXT);
      const before = flat();
      await h.callTool('replace', { filePath: file, new_str: '\tnew();', ...args }, ed);
      const after = flat();
      return Object.keys(after).filter((k) => after[k] !== (before[k] || 0)).map((k) => k + '=+' + (after[k] - (before[k] || 0))).sort().join(' ');
    };
    for (const fragment of [false, true]) {
      const kind = fragment ? 'fragment' : 'whole line';
      const go = (args) => counted(fragment ? { fragment, ...args } : args);
      const is = (label, got, want) => ok(kind + ': ' + label, got === want, got);
      is('a hit in inFunction', await go({ old_str: '\ttwo();', scope: { inFunction: 'b' } }), 'hintsSucceeded.inFunction=+1');
      is('a miss in inFunction', await go({ old_str: '\tzzz();', scope: { inFunction: 'b' } }), 'hintsFailed.inFunction=+1');
      is('occurrence and inFunction, hit', await go({ old_str: '\tone();', occurrence: 2, scope: { inFunction: 'a' } }), 'hintsSucceeded.inFunction=+1 hintsSucceeded.occurrence=+1');
      is('afterString, hit', await go({ old_str: '\ttwo();', scope: { afterString: 'int b(void)' } }), 'hintsSucceeded.afterString=+1');
      is('beforeLine, miss', await go({ old_str: '\tzzz();', scope: { beforeLine: 6 } }), 'hintsFailed.beforeLine=+1');
      is('no hint, nothing counted', await go({ old_str: '\ttwo();' }), '');
    }
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

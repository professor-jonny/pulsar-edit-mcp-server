'use strict';
// S6 (2026-12-25): bump() drops a key that the statistics do not have, without a word. This reads every counter named in
// lib/*.js and checks that it exists. Run from the package root:   node test/stats-keys.test.js
const path = require('path');
const fs = require('fs');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 900));
}
const LIB = path.join(__dirname, '../lib');
const at = (o, p) => p.split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), o);

(async () => {
  const h = createHarness();
  try {
    const stats = require('../lib/edit-stats');
    const { editStats } = stats;
    const block = (t) => editStats[t] || editStats['ghidra_' + t];
    const missing = [];
    let seen = 0;
    for (const f of fs.readdirSync(LIB).filter((x) => x.endsWith('.js'))) {
      let tool = null, named = null;
      fs.readFileSync(path.join(LIB, f), 'utf8').split(/\r?\n/).forEach((l, i) => {
        if (/^\s*(\/\/|\*)/.test(l)) return;
        const n = l.match(/^\s*name:\s+['"]([a-z-]+)['"]/);
        if (n) { tool = n[1].replace(/-/g, '_'); named = null; }
        const s = l.match(/const (?:statsKey|curTool)\s*=\s*['"]([\w-]+)['"]/);
        if (s) named = s[1].replace(/-/g, '_');
        const check = (t, key) => { seen++; if (typeof at(block(t), key) !== 'number') missing.push(`${t} ${key} (${f}:${i + 1})`); };
        for (const m of l.matchAll(/\bbump\(\s*(?:['"]([\w-]+)['"]|(?:statsKey|curTool))\s*,\s*(.*)$/g)) {
          const t = m[1] ? m[1].replace(/-/g, '_') : named;
          if (!t) continue; // the framework's own calls: the tool is not known here
          for (const k of m[2].matchAll(/['"]((?:hits|dryRuns|(?:fails|hints\w+)\.\w+|\w+(?:Commits|Fails)))['"]/g)) check(t, k[1]);
        }
        for (const m of l.matchAll(/ctx\.fail\(\s*['"](\w+)['"]/g)) check(tool, 'fails.' + m[1]);
        if (/ctx\.noMatch\(/.test(l)) check(tool, 'fails.noMatch');
      });
    }
    ok('1 every counter used in the code exists', missing.length === 0, missing.join('\n      '));
    ok('2 the check reads the code', seen > 200, seen);

    const uncounted = [...fs.readFileSync(path.join(LIB, 'edit-stats.js'), 'utf8').matchAll(/key: '(\w+)',[^\n]*countAs: 'none'/g)].map((m) => m[1]);
    const hidden = uncounted.filter((k) => Object.keys((editStats[k] || {}).fails || {}).length);
    ok('3 a tool with failure counters shows them', uncounted.length > 5 && hidden.length === 0, hidden.join(', '));

    stats.setStatsPaused(false);
    const file = path.join(h.root, 'a.c');
    const ed = h.openEditor(file, 'int a(void)\n{\n\treturn 1;\n}\n\nint b(void)\n{\n\treturn 1;\n}\n');
    await h.callTool('search-functions', { query: '(', regex: true, extended: true }, ed);
    ok('4 a bad pattern in search-functions is counted', editStats.ghidra_search_functions.fails.invalidRegex === 1);
    const total = (b) => Object.values(b.fails || {}).reduce((x, y) => x + y, 0) + (b.exceptions || 0);
    for (const t of ['read', 'grep-file', 'get-file-info', 'get-file-summary', 'get-includes-and-defines', 'get-structural-anchors', 'file-line-count', 'verify-file', 'check-struct', 'namingcheck', 'check-function-docs', 'checkpatch']) {
      const b = block(t.replace(/-/g, '_'));
      const before = total(b);
      await h.callTool(t, { filePath: path.join(h.root, t + '-gone.c'), query: 'x' });
      ok('5 a missing file is counted: ' + t, total(b) > before, JSON.stringify(b.fails));
    }

    const log = path.join(stats.SESSION_DIR, 'session-faults.ndjson');
    const records = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
    await h.callTool('delete', { filePath: file, startContent: '\treturn 1;', endContent: '}', occurrence: 5 }, ed);
    const last = records().filter((r) => r.tool === 'delete').pop();
    ok('6 delete with an occurrence past the last match is in the fault log', !!last && last.reason === 'occurrenceOutOfRange', JSON.stringify(last));
  } finally {
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

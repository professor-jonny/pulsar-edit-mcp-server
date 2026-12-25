'use strict';
// R4k step 3 (2026-12-25): grep-file without query or filePath repeats the last search of this connection, with the
// options that are sent laid on top. Run from the package root:   node test/repeat-search.test.js
const path = require('path');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const ECHO = /^Repeated search: (\{.*\})$/m;

(async () => {
  const h = createHarness();
  const realNow = Date.now;
  try {
    const a = path.join(h.root, 'a.txt');
    const b = path.join(h.root, 'b.txt');
    const edA = h.openEditor(a, 'Alpha\nbeta\nalpha.x\n');
    h.openEditor(b, 'one alpha\ntwo\n');
    const grep = async (args) => textOf(await h.callTool('grep-file', args));
    const count = (t) => Number((t.match(/"matchCount":(\d+)/) || [])[1]);
    const echo = (t) => { const m = t.match(ECHO); return m ? JSON.parse(m[1]) : null; };
    const stats = require('../lib/edit-stats');
    stats.setStatsPaused(false);
    const s = stats.editStats.grep_file;

    let t = await grep({ caseSensitive: false });
    ok('1 nothing to repeat: refused, and it says what is missing', /\u274C/.test(t) && /query/.test(t) && /filePath/.test(t) && !/matchCount/.test(t), t);
    ok('2 that is counted', s.repeatEmpty === 1 && s.repeats === 0, JSON.stringify(s));

    t = await grep({ filePath: a, query: 'ALPHA' });
    ok('3 no match: the hint gives the short repeat', count(t) === 0 && t.includes('grep-file({ caseSensitive:false })') && !ECHO.test(t), t);
    t = await grep({ caseSensitive: false });
    ok('4 and it works', count(t) === 2, t);
    ok('5 the reply says what was searched', JSON.stringify(echo(t)) === JSON.stringify({ query: 'ALPHA', filePath: a, caseSensitive: false }), t);
    ok('6 counted', s.repeats === 1, JSON.stringify(s));
    t = await grep({ filePath: b });
    ok('7 the same search in another file, options kept', count(t) === 1 && echo(t).filePath === b && echo(t).caseSensitive === false, t);
    t = await grep({ query: 'two' });
    ok('8 another text in the same file', count(t) === 1 && echo(t).filePath === b && echo(t).query === 'two', t);
    t = await grep({ filePath: a, query: 'ALPHA' });
    ok('9 a full call takes nothing from the last one', count(t) === 0 && !ECHO.test(t), t);
    t = await grep({ filePath: a, query: 'alpha.', regex: true, countOnly: true });
    t = await grep({ countOnly: false });
    ok('10 false switches an option off', /"line":3|alpha\.x/.test(t) && echo(t).regex === true, t);
    edA.getBuffer().setText('alpha1\nalpha2\n');
    t = await grep({});
    ok('11 the file is read again', count(t) === 2, t);
    t = await grep({ query: '' , filePath: a });
    ok('12 an empty query is a query, not a missing one', !ECHO.test(t), t);

    await grep({ filePath: a, query: '(', regex: true, extended: true });
    t = await grep({ query: 'alpha1' });
    ok('13 a search that failed can be corrected too', count(t) === 1, t);

    const batch = textOf(await h.callTool('batch', { calls: [{ tool: 'grep-file', args: { filePath: a, query: 'ALPHA1' } }, { tool: 'grep-file', args: { caseSensitive: false } }] }));
    ok('14 inside batch', /"matchCount":1/.test(batch) && ECHO.test(batch), batch);

    await grep({ filePath: a, query: 'alpha1' });
    Date.now = () => realNow() + 29 * 60000;
    t = await grep({ countOnly: true });
    ok('15 still there after 29 minutes, and each use starts the time again', count(t) === 1, t);
    Date.now = () => realNow() + (29 + 31) * 60000;
    t = await grep({ countOnly: true });
    ok('16 gone after 30 minutes without use', /\u274C/.test(t) && /30 minutes/.test(t) && s.repeatExpired === 1, t);
    Date.now = realNow;

    // each connection registers its own tools, so it has its own last search
    await grep({ filePath: a, query: 'alpha1' });
    const server = { _registeredTools: {}, registerTool(name, meta) { return (this._registeredTools[name] = meta); } };
    require('../lib/mcp-registration').mcpRegistration(server, null, null, {});
    t = textOf(await require('../lib/batch').callOne(server.__batchTools, 'grep-file', {}, null));
    ok('17 not the search of another connection', /\u274C/.test(t) && !/alpha1/.test(t), t);

    const shown = JSON.stringify(stats.TOOL_REGISTRY ? stats.TOOL_REGISTRY.find((x) => x.key === 'grep_file') : require('fs').readFileSync(path.join(__dirname, '../lib/edit-stats.js'), 'utf8').match(/key: 'grep_file'.*/)[0]);
    ok('18 the counters are in the report', /repeats/.test(shown) && /repeatEmpty/.test(shown) && /repeatExpired/.test(shown), shown);
    const panel = require('fs').readFileSync(path.join(__dirname, '../lib/pulsar-edit-mcp-server.js'), 'utf8');
    ok('19 and in the panel', /t\.repeats/.test(panel));

    // --- grep-project
    const project = async (args) => textOf(await h.callTool('grep-project', args));
    const p = stats.editStats.grep_project;
    const files = (x) => [...new Set([...x.matchAll(/([ab])\.txt/g)].map((m) => m[1]))].sort().join('');
    t = await project({ glob: '**/a.txt' });
    ok('20 grep-project: nothing to repeat', /\u274C/.test(t) && /query/.test(t) && !/filePath/.test(t) && p.repeatEmpty === 1, t);
    t = await project({ query: 'ONE', project: 'all' });
    ok('21 the case hint gives the short repeat', t.includes('grep-project({ caseSensitive:false })'), t);
    t = await project({ caseSensitive: false });
    ok('22 and it works', files(t.split('\n').slice(1).join('\n')) === 'b' && echo(t).query === 'ONE' && echo(t).project === 'all' && p.repeats === 1, t);
    t = await project({ query: 'a', project: 'all', glob: '**/a.txt' });
    t = await project({ glob: '**/b.txt' });
    ok('23 the same search in other files', files(t.split('\n').slice(1).join('\n')) === 'b' && echo(t).query === 'a', t);
    t = await project({ query: 'zzz' });
    ok('24 a call with a query is a full call', !ECHO.test(t), t);
    ok('25 a timeout and a clash of options have a counter', p.fails.timedOut === 0 && p.fails.conflictingOptions === 0, JSON.stringify(p.fails));
    await project({ query: 'a', filesWithMatches: true, filesWithoutMatch: true });
    ok('26 which counts', p.fails.conflictingOptions === 1, JSON.stringify(p.fails));

    // --- search-functions (its counters have another name than the tool)
    const c = h.openEditor(path.join(h.root, 'c.c'), 'int Crypto_init(void)\n{\n\treturn 0;\n}\n\nint net_up(void)\n{\n\treturn 1;\n}\n');
    const fns = async (args) => textOf(await h.callTool('search-functions', args, c));
    const f = stats.editStats.ghidra_search_functions;
    t = await fns({});
    ok('27 search-functions: nothing to repeat', /\u274C/.test(t) && f.repeatEmpty === 1, t);
    t = await fns({ query: 'crypto' });
    ok('28 the case hint gives the short repeat', t.includes('search-functions({ caseSensitive:false })'), t);
    t = await fns({ caseSensitive: false });
    ok('29 and it works, and is counted', /Crypto_init/.test(t) && echo(t).query === 'crypto' && f.repeats === 1, t);
    ok('30 each tool has its own last search', echo(await grep({})).query === 'alpha1');
  } finally {
    Date.now = realNow;
    h.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

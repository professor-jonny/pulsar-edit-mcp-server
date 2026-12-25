'use strict';
// 2026-12-25: XW23 (a project compile check stays in one project and stops in time; group labels as in the catalogue),
// S2 (the stats panel shows the counters that exist), U2 (models that cannot use tools).
// Run from the package root:   node test/todo-batch.test.js
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const textOf = (r) => r.content.map((c) => c.text).join('\n');
const lib = (f) => fs.readFileSync(path.join(__dirname, '../lib', f), 'utf8');

(async () => {
  const h = createHarness();
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-other-'));
  try {
    // -- XW23: compile many files with a time limit
    const { compileMany, findCompiler } = require('../lib/compiler-check');
    if (compileMany) {
      let now = 0;
      const one = async (f) => { now += 10; return [{ file: f }]; };
      let r = await compileMany(['a', 'b', 'c', 'd'], one, { deadline: 25, now: () => now });
      ok('1 stops at the limit and says how far it got', r.checked === 3 && r.results.length === 3 && r.stopped === true, JSON.stringify(r));
      r = await compileMany(['a', 'b'], one, { deadline: 1000, now: () => now });
      ok('2 all of them', r.checked === 2 && !r.stopped, JSON.stringify(r));
      const ac = new AbortController();
      r = await compileMany(['a', 'b', 'c'], async (f) => { ac.abort(); return []; }, { deadline: 1e9, now: () => now, signal: ac.signal });
      ok('3 stops when the client cancels', r.checked === 1 && r.stopped === true, JSON.stringify(r));
    } else ok('1 compileMany exists', false);
    const mine = path.join(h.root, 'mine.c');
    fs.writeFileSync(mine, 'int f(void) { return x; }\n');
    fs.writeFileSync(path.join(other, 'other.c'), 'int g(void) { return y; }\n');
    const ed = h.openEditor(mine);
    global.atom.project.getPaths = () => [other, h.root];
    if (await findCompiler()) {
      let d = JSON.parse(textOf(await h.callTool('get-compiler-diagnostics', { scope: 'project' }, ed)));
      ok('4 only the project of the active file', d.diagnostics.some((x) => /mine\.c/.test(x.file)) && !d.diagnostics.some((x) => /other\.c/.test(x.file)) && d.filesChecked === 1, JSON.stringify(d));
      d = JSON.parse(textOf(await h.callTool('get-compiler-diagnostics', { scope: 'project', project: path.basename(other) }, ed)));
      ok('5 or the one that is named', d.diagnostics.some((x) => /other\.c/.test(x.file)) && d.filesChecked === 1, JSON.stringify(d));
      const t = textOf(await h.callTool('get-compiler-diagnostics', { scope: 'project', project: 'no-such-project' }, ed));
      ok('6 an unknown project is refused', /no-such-project/.test(t) && !/diagnostics/.test(t), t);
    }

    // -- XW23: the group labels are those of the catalogue
    const { TOOL_CATALOGUE } = require('../lib/tool-catalogue');
    const group = Object.fromEntries(TOOL_CATALOGUE.map((t) => [t.name, t.group]));
    const wrong = [];
    for (const m of lib('mcp-registration.js').matchAll(/registerMcpTool\(\{\s*name:\s*['"]([\w-]+)['"],\s*group:\s*['"](\w+)['"]/g)) if ((group[m[1]] || 'core') !== m[2]) wrong.push(`${m[1]}: ${m[2]} is ${group[m[1]]}`);
    ok('7 group labels', wrong.length === 0, wrong.join(', '));

    // -- S2: every row of the panel is a counter that exists, and the commits of replace all have a row
    const panel = lib('pulsar-edit-mcp-server.js');
    const { editStats } = require('../lib/edit-stats');
    const known = new Set(Object.values(editStats).flatMap((b) => Object.keys(b)));
    const rows = [...panel.matchAll(/if \(t\.(\w+(?:Commits|Fails|Merges|Warnings|Lines|Runs))\b/g)].map((m) => m[1]);
    const dead = rows.filter((r) => !known.has(r));
    ok('8 no row for a counter that does not exist', rows.length > 4 && dead.length === 0, dead.join(' '));
    const missing = Object.keys(editStats.replace).filter((k) => /Commits$|Fails$/.test(k) && !/^retry/.test(k) && !rows.includes(k));
    ok('9 a row for each kind of replace commit', missing.length === 0, missing.join(' '));
    ok('10 the retired regex counter is gone', !('regexCommits' in editStats.replace));
    const s = require('../lib/edit-stats');
    s.setStatsPaused(false);
    const f = h.openEditor(path.join(h.root, 'd.txt'), 'one\ntwo\n');
    const n = editStats.replace.dryRuns;
    await h.callTool('replace', { filePath: f.getPath(), old_str: 'one', new_str: '1', dryRun: true }, f);
    await h.callTool('replace', { filePath: f.getPath(), old_str: 'one', new_str: '1', dryRun: true, fragment: true }, f);
    await h.callTool('replace', { filePath: f.getPath(), edits: [{ old_str: 'on', new_str: '1' }], dryRun: true }, f);
    await h.callTool('replace', { filePath: f.getPath(), startContent: 'one', endContent: 'two', new_str: '1', dryRun: true }, f);
    ok('11 each kind of dry run counts once', editStats.replace.dryRuns === n + 4, editStats.replace.dryRuns - n);

    // -- U2
    let tools = null;
    try { tools = require('../lib/model-tools'); } catch (e) { /* not built yet */ }
    const can = (m) => (tools ? tools.canUseTools(m) : 'missing');
    ok('12 OpenRouter', can({ id: 'a', supported_parameters: ['temperature', 'tools'] }) === true && can({ id: 'b', supported_parameters: ['temperature'] }) === false);
    ok('13 Mistral, and servers with a list of capabilities', can({ capabilities: { function_calling: false } }) === false && can({ capabilities: { function_calling: true } }) === true && can({ capabilities: ['completion', 'tools'] }) === true);
    ok('14 not told: unknown, never "no"', can({ id: 'a' }) === null && can({ capabilities: ['completion'] }) === null && can({ supported_parameters: [] }) === null && can(null) === null);
    ok('15 the panel marks them', /modelToolSupport\(/.test(lib('chat-panel.js')));
    ok('16 a change of that file waits for a restart, like the panel', require('../lib/reload-guard').WINDOW.includes('model-tools.js'));
  } finally {
    h.close();
    fs.rmSync(other, { recursive: true, force: true });
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

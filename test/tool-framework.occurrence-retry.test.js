'use strict';
// TODO F2 (2026-12-23): occurrence retry. After an ambiguous anchor, { filePath, occurrence:N } re-runs the failed call
// with that occurrence. Decision C: one-shot, only right after an ambiguity failure on the same file.
// Run from the package root:   node test/tool-framework.occurrence-retry.test.js
// Plain node, no Pulsar, no files written. Drives lib/tool-framework.js with a stubbed `atom` and a scripted handler.

const fs   = require('fs');
const os   = require('os');
const path = require('path');
const { makeRegisterMcpTool } = require('../lib/tool-framework');

const filePath  = path.join(os.tmpdir(), 'fw_occurrence_probe.txt');
const otherPath = path.join(os.tmpdir(), 'fw_occurrence_other.txt');
const fakeBuf = { getLines: () => ['x'], getText: () => 'x', getPath: () => filePath };
global.atom = {
  workspace: { getTextEditors: () => [], getActiveTextEditor: () => null },
  project:   { bufferForPath: async () => fakeBuf, getBuffers: () => [], getPaths: () => [] },
  config:    { get: () => undefined },
};

const tools = {};
const bumps = [];
const server = { registerTool: (name, meta, fn) => { tools[name] = fn; } };
const noop = () => '';
const register = makeRegisterMcpTool(server, {
  bump: (t, k) => bumps.push(t + ':' + k), bumpHint: noop, buildEditResponse: async () => ({ content: [] }),
  decorateEditedLines: noop, applyStyleCheck: noop, maybeLintSuffix: async () => '', smartSuggestion: noop,
});

const seen = [];
const scripted = async (args) => {
  seen.push(Object.assign({}, args));
  const text = (t) => [{ type: 'text', text: t }];
  if (args.anchor === 'dup' && !args.occurrence) return { content: text('ambiguous'), matched: false, ambiguous: true, inserted: false };
  if (args.anchor === 'dup' && args.occurrence > 3) return { content: text('only 3'), matched: false, ambiguous: true };
  if (args.anchor === 'gone') return { content: text('not found'), matched: false, ambiguous: false };
  if (args.anchor === undefined) return { content: text('anchor required') };
  return { content: text('done'), dryRun: !!args.dryRun };
};
register({ name: 'insert', group: 'edit', category: 'edit', features: { retryOccurrence: true }, inputSchema: {}, handler: scripted });
register({ name: 'writer', group: 'edit', category: 'edit', features: {}, inputSchema: {}, handler: async () => ({ content: [], dryRun: false }) });
register({ name: 'plain',  group: 'edit', category: 'edit', features: {}, inputSchema: {}, handler: scripted });

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}
const last = () => seen[seen.length - 1];
const J = JSON.stringify;
const ambiguous = (extra) => tools.insert(Object.assign({ filePath, anchor: 'dup', new_str: 'N' }, extra));
const merged = () => last().anchor === 'dup' && last().new_str === 'N';

(async () => {
  const first = await ambiguous();
  ok('1a the ambiguity failure says how to retry cheaply', /\{ filePath, occurrence:N \}/.test(first.content[0].text), J(first.content));
  ok('1b the response keeps its flags', first.matched === false && first.ambiguous === true && first.inserted === false, J(first));
  await tools.insert({ filePath, occurrence: 2 });
  ok('2a { filePath, occurrence:2 } re-runs the failed call at match 2', merged() && last().occurrence === 2, J(last()));
  ok('2b it is counted as a merged retry and a hit', bumps.includes('insert:retryMerges') && bumps.includes('insert:retryMergeHits'), J(bumps));
  await tools.insert({ filePath, occurrence: 2 });
  ok('2c one-shot: a second bare occurrence is not merged', last().anchor === undefined, J(last()));

  await ambiguous({ dryRun: true });
  await tools.insert({ filePath, occurrence: 3 });
  ok('3 a dry run stays a dry run when retried', merged() && last().dryRun === true, J(last()));

  await ambiguous();
  await tools.insert({ filePath, occurrence: 9 });
  await tools.insert({ filePath, occurrence: 1 });
  ok('4 after an out-of-range occurrence the call can still be corrected', merged() && last().occurrence === 1, J(last()));

  await ambiguous();
  await tools.insert({ filePath: otherPath, occurrence: 2 });
  ok('5 a different file is not merged', last().anchor === undefined, J(last()));

  await ambiguous();
  await tools.insert({ filePath, anchor: 'gone', new_str: 'M' });
  await tools.insert({ filePath, occurrence: 2 });
  ok('6 any later non-ambiguity result clears the stash', last().anchor === undefined, J(last()));

  await ambiguous();
  await tools.writer({ filePath });
  await tools.insert({ filePath, occurrence: 2 });
  ok('7 a commit to the same file by another tool clears the stash', last().anchor === undefined, J(last()));

  await ambiguous();
  await tools.insert({ filePath, occurrence: 2, new_str: 'other' });
  ok('8 extra fields make it a fresh call', last().anchor === undefined && last().new_str === 'other', J(last()));

  const p = await tools.plain({ filePath, anchor: 'dup', new_str: 'N' });
  await tools.plain({ filePath, occurrence: 2 });
  ok('9 a tool without retryOccurrence is unchanged', last().anchor === undefined && p.content[0].text === 'ambiguous', J([p.content, last()]));

  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'mcp-registration.js'), 'utf8');
  ok('10a insert is registered with retryOccurrence', /name:\s*'insert',[\s\S]{0,400}?retryOccurrence:\s*true/.test(src));
  const stats = fs.readFileSync(path.join(__dirname, '..', 'lib', 'edit-stats.js'), 'utf8');
  const block = stats.slice(stats.indexOf('\n  insert: {'), stats.indexOf('\n  apply_patch: {'));
  const insertBlock = block.slice(0, block.indexOf('\n  },'));
  ok('10b insert counts merged retries', /retryMerges:/.test(insertBlock) && /retryMergeHits:/.test(insertBlock) && /retryMergeFails:/.test(insertBlock));
  ok('10c the report shows them', /key:\s*'insert',[^\n]*retryMerges/.test(stats));

  for (const t of ['delete', 'replace', 'replace-function-body']) {
    ok('11 ' + t + ' is registered with retryOccurrence', new RegExp("name:\\s*'" + t + "',[\\s\\S]{0,500}?retryOccurrence:\\s*true").test(src));
  }
  ok('12 newBody may be omitted so the bare retry reaches the handler', /newBody: z\.string\(\)\.optional\(\)/.test(src) && /if \(newBody === undefined\)/.test(src));
  ok('13 delete flags an ambiguous startContent', /matched: false, ambiguous: true, deleted: false/.test(src));
  ok('14 replace-function-body flags an ambiguous name', /matched: false, found: false, ambiguous: true, matchAtLines: dupes/.test(src));
  ok('15 replace flags an ambiguous fragment', /ambiguous: reason === 'ambiguous'/.test(src));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exit(1); });

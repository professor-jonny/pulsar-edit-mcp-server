'use strict';
// XW23: the tool definitions are sent to the client on every turn, so they stay inside a size limit (2026-12-25).
// Over a limit: shorten the text, or raise the number here on purpose. Sizes: node test/live/tool-sizes.js
// Run from the package root:   node test/tool-sizes.test.js
const { servedTools } = require('./live/tool-sizes');

const MAX_TOTAL = 38500;      // characters, the tools that are on by default (40000 until 2026-12-25)
const MAX_DESCRIPTION = 1500; // characters, any tool

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 400));
}

(async () => {
  const tools = await servedTools(false);
  const total = tools.reduce((n, t) => n + JSON.stringify(t).length, 0);
  ok('1 the default tools fit in ' + MAX_TOTAL + ' characters', total <= MAX_TOTAL, total);
  const long = tools.filter((t) => (t.description || '').length > MAX_DESCRIPTION).map((t) => t.name + ' ' + t.description.length);
  ok('2 no description is over ' + MAX_DESCRIPTION + ' characters', long.length === 0, long.join(', '));
  const text = (name) => (tools.find((t) => t.name === name) || { description: '' }).description;
  ok('3 the search tools say that extended needs regex:true', ['grep-file', 'grep-project'].every((n) => /regex:true with extended:true/.test(text(n))));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('FAIL test crashed: ' + (e && e.stack || e)); process.exitCode = 1; });

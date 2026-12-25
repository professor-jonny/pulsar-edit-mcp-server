'use strict';
// 2026-12-25: README.md against the code, so that a new tool or source file cannot be left out of it, and the numbers in
// its status table stay right. Run from the package root:   node test/readme.test.js
const path = require('path');
const fs = require('fs');
const { createHarness } = require('./harness');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + String(detail).slice(0, 700));
}
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const readme = read('README.md');
const todo = read('TODO.md');
const h = createHarness();
try {
  const { TOOL_CATALOGUE } = require('../lib/tool-catalogue');
  const named = (w) => readme.includes('`' + w + '`') || readme.includes('`' + w + '(');
  const tools = h.toolNames().filter((t) => !named(t));
  ok('1 every tool is named', tools.length === 0, tools.join(' '));
  const files = fs.readdirSync(path.join(root, 'lib')).filter((f) => f.endsWith('.js'));
  const unlisted = files.filter((f) => f !== 'mcp-registration.js' && !named(f));
  ok('2 every source file is in the layout table', unlisted.length === 0, unlisted.join(' '));
  const gone = [...readme.slice(readme.indexOf('## Source layout'), readme.indexOf('## Tests')).matchAll(/`([\w-]+\.js)`/g)].map((m) => m[1]).filter((f) => !files.includes(f));
  ok('3 and no file that is gone', gone.length === 0, gone.join(' '));
  ok('4 the number of modules', readme.includes('`lib/` has ' + files.length + ' modules'), files.length);
  const off = (/\| Off by default \| ([^(]*)/.exec(readme) || ['', ''])[1].match(/\w+/g) || [];
  const offCount = TOOL_CATALOGUE.filter((t) => off.includes(t.group)).length;
  const want = `${TOOL_CATALOGUE.length} in the tool catalogue (${TOOL_CATALOGUE.length - offCount} on by default, ${offCount} in groups that are off by default)`;
  ok('5 the number of tools', off.length > 0 && readme.includes(want), want);
  const version = JSON.parse(read('package.json')).version;
  ok('6 the version', readme.includes('(version ' + version + ')') && todo.includes('- Version: ' + version) && read('CHANGELOG.md').includes('Package version: **' + version + '**'), version);
  const inStatus = /(\d+) test files, ([\d,]+) checks/.exec(readme) || [];
  const inTests = /Current: (\d+) files, ([\d,]+) checks/.exec(readme) || [];
  const inTodo = /(\d+) test files, (\d+) checks/.exec(todo) || [];
  const count = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).length;
  ok('7 the test counts agree, and the number of test files is right', inStatus[1] === String(count) && inTests[1] === inStatus[1] && inTests[2] === inStatus[2] && inTodo[1] === inStatus[1] && inTodo[2] === (inStatus[2] || '').replace(/,/g, ''), JSON.stringify([count, inStatus.slice(1), inTests.slice(1), inTodo.slice(1)]));
} finally { h.close(); }
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

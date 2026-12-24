'use strict';
// G10 (2026-12-24): the disable-group prompt shows the group names under labelled sections.
// Run from the package root:   node test/tool-catalogue.group-sections.test.js
const fs = require('fs');
const path = require('path');
const { TOGGLEABLE_GROUPS, groupSections } = require('../lib/tool-catalogue');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

const all = groupSections(TOGGLEABLE_GROUPS);
const flat = all.flatMap((s) => s.groups);
ok('every toggleable group is listed exactly once',
  flat.length === TOGGLEABLE_GROUPS.length && TOGGLEABLE_GROUPS.every((g) => flat.includes(g)), flat.join());
ok('the sections carry the stats panel labels, in its order',
  all.map((s) => s.label).join('|') === 'Edit|Search|Nav / file|RE / Ghidra|Kernel|Other', all.map((s) => s.label).join('|'));
const some = groupSections(['ghidra', 'edit']);
ok('a section with nothing enabled is left out', some.map((s) => s.label).join('|') === 'Edit|RE / Ghidra', JSON.stringify(some));
ok('a group with no section goes under Other', groupSections(['newThing'])[0].label === 'Other');
const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'pulsar-edit-mcp-server.js'), 'utf8');
ok('the prompt uses the sections', /promptDisableGroup\(\) \{[\s\S]*?groupSections\(enabledGroups\)/.test(src));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

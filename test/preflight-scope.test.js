'use strict';
// XW10: run-command saves only the modified buffers of the project it runs in (2026-12-24).
// Run from the package root:   node test/preflight-scope.test.js

const path = require('path');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

const base = path.resolve('xw10');
const a = path.join(base, 'alpha');
const b = path.join(base, 'alpha-two');
const ed = (file, modified = true) => ({ getPath: () => file, isModified: () => modified });
const inA = ed(path.join(a, 'src', 'one.c'));
const inB = ed(path.join(b, 'two.c'));
const cleanB = ed(path.join(b, 'clean.c'), false);
const all = [inA, inB, cleanB];
const paths = (list) => list.map(e => e.getPath()).join(',');

const { splitByProject } = require('../lib/preflight-save');
if (typeof splitByProject !== 'function') {
  console.log('FAIL 0 splitByProject is exported\n\n0 passed, 1 failed');
  process.exit(1);
}

let r = splitByProject(all, a, [a, b]);
ok('1 only the buffers of the command\'s project are saved', paths(r.inScope) === paths([inA]), paths(r.inScope));
ok('2 modified buffers elsewhere are listed', r.leftUnsaved.join(',') === inB.getPath(), r.leftUnsaved.join(','));

r = splitByProject(all, path.join(a, 'src'), [a, b]);
ok('3 a subfolder cwd still means the whole project', paths(r.inScope) === paths([inA]), paths(r.inScope));

r = splitByProject(all, b, [a, b]);
ok('4 a root that shares a name prefix is a different project', r.leftUnsaved.join(',') === inA.getPath(), r.leftUnsaved.join(','));

r = splitByProject(all, path.join(base, 'elsewhere'), [a, b]);
ok('5 cwd outside every project: nothing is saved', r.inScope.length === 0 && r.leftUnsaved.length === 2, paths(r.inScope));

r = splitByProject(all, base, [a, b]);
ok('6 cwd above the projects: everything under it is in scope', r.inScope.length === 3 && r.leftUnsaved.length === 0, paths(r.inScope));

if (process.platform === 'win32') {
  r = splitByProject(all, a.toUpperCase(), [a, b]);
  ok('7 Windows paths compare without case', paths(r.inScope) === paths([inA]), paths(r.inScope));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

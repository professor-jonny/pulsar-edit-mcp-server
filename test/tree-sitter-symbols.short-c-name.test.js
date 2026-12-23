'use strict';
// 2026-12-23: the regex fallback dropped one-letter C function names ("int f(void)").
// Run from the package root:   node test/tree-sitter-symbols.short-c-name.test.js

const { getSymbolsFromText } = require('../lib/tree-sitter-symbols');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}
const names = (src) => getSymbolsFromText(src, 'x.c').map(s => s.name);

const two = getSymbolsFromText('int f(void)\n{\n  return 1;\n}\n\nint f(void)\n{\n  return 2;\n}\n', 'x.c');
ok('1 both definitions of f are found, with their rows', two.length === 2 && two[0].name === 'f' && two[0].endRow === 3 && two[1].startRow === 5, JSON.stringify(two));
ok('2 K&R brace on the same line', names('static void g(int a) {\n}\n').join() === 'g');
const body = 'int main(void)\n{\n  if (a)\n  {\n    b(1);\n  }\n  while (c) {\n  }\n  x = y(2);\n  return 0;\n}\n';
ok('3 statements and calls are not reported', names(body).join() === 'main', names(body).join());

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
